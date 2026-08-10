import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("DATABASE_URL is required for running migrations.");
  process.exit(1);
}

const MIGRATION_LOCK_ID = 84920491;

function calculateChecksum(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

async function runMigrations() {
  const mode = process.argv[2] || "up";
  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    console.log("Acquiring PostgreSQL migration advisory lock...");
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const migrationsDir = path.join(process.cwd(), "database", "migrations");
    if (!fs.existsSync(migrationsDir)) {
      fs.mkdirSync(migrationsDir, { recursive: true });
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort((a, b) => a.localeCompare(b));

    const { rows: appliedMigrations } = await client.query<{
      name: string;
      checksum: string;
      applied_at: Date;
    }>("SELECT name, checksum, applied_at FROM schema_migrations ORDER BY name ASC");

    const appliedMap = new Map(appliedMigrations.map((m) => [m.name, m]));

    if (mode === "status") {
      console.log("\nMigration Status:");
      console.log("---------------------------------------------------------");
      for (const file of files) {
        const filePath = path.join(migrationsDir, file);
        const content = fs.readFileSync(filePath, "utf8");
        const checksum = calculateChecksum(content);
        const applied = appliedMap.get(file);

        if (applied) {
          const statusStr =
            applied.checksum === checksum ? "APPLIED" : "CHECKSUM MISMATCH!";
          console.log(`  [${statusStr}] ${file} (applied: ${applied.applied_at.toISOString()})`);
        } else {
          console.log(`  [PENDING] ${file}`);
        }
      }
      console.log("---------------------------------------------------------\n");
      return;
    }

    // Up mode
    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, "utf8");
      const currentChecksum = calculateChecksum(sql);
      const existing = appliedMap.get(file);

      if (existing) {
        if (existing.checksum !== currentChecksum) {
          throw new Error(
            `Checksum mismatch for applied migration ${file}! Historical migration files must not be altered.`
          );
        }
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      console.log(`Executing migration: ${file}...`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)",
          [file, currentChecksum]
        );
        await client.query("COMMIT");
        console.log(`Applied: ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`Migration failed on file ${file}:`, err);
        throw err;
      }
    }

    console.log("All migrations executed successfully.");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  } finally {
    try {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]);
    } catch {
      // Ignore unlock error on exit
    }
    client.release();
    await pool.end();
  }
}

runMigrations();

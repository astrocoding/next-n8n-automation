import crypto from "node:crypto";
import { Pool } from "pg";
import argon2 from "argon2";
import dotenv from "dotenv";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("DATABASE_URL is required for seeding.");
  process.exit(1);
}

async function seedSuperadmin() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    console.log("Seeding superadmin user...");

    const name = "Zaenal Alfian";
    const email = "zaenalalfian@kodetopia.com";
    const password = "AdminPassword123";

    // Hash password with Argon2id
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 2 ** 16,
      timeCost: 3,
      parallelism: 1,
    });

    // Check if user already exists
    const { rows: existingRows } = await client.query<{ id: string }>(
      "SELECT id FROM users WHERE lower(email) = lower($1)",
      [email]
    );

    if (existingRows.length > 0 && existingRows[0]) {
      const userId = existingRows[0].id;
      await client.query(
        `UPDATE users
         SET name = $1,
             password_hash = $2,
             role = 'superadmin',
             status = 'active',
             updated_at = NOW(),
             deleted_at = NULL
         WHERE id = $3`,
        [name, passwordHash, userId]
      );
      console.log(`Updated existing user ${email} to superadmin with active status.`);
    } else {
      const userId = crypto.randomUUID();
      await client.query(
        `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'superadmin', 'active', NOW(), NOW())`,
        [userId, name, email, passwordHash]
      );
      console.log(`Created superadmin user ${email} (${userId}).`);
    }

    console.log("Seeding completed successfully.");
  } catch (error) {
    console.error("Seeding failed:", error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seedSuperadmin();

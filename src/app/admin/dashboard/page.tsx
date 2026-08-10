import { requireSuperadmin } from "@/lib/auth/guards";
import { pool } from "@/lib/db/pool";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, H2, P } from "@/components/ui/Typography";
import Link from "next/link";

export default async function AdminDashboardPage() {
  const admin = await requireSuperadmin();

  // Metrics queries
  const usersRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM users WHERE deleted_at IS NULL`
  );
  const activeUsersRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM users WHERE status = 'active' AND deleted_at IS NULL`
  );
  const activeSessionsRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM sessions WHERE revoked_at IS NULL AND refresh_expires_at > NOW()`
  );
  const transactionsRes = await pool.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM transactions WHERE deleted_at IS NULL`
  );

  const totalUsers = parseInt(usersRes.rows[0]?.count || "0", 10);
  const activeUsers = parseInt(activeUsersRes.rows[0]?.count || "0", 10);
  const activeSessions = parseInt(activeSessionsRes.rows[0]?.count || "0", 10);
  const totalTransactions = parseInt(transactionsRes.rows[0]?.count || "0", 10);

  // Recent logs
  const logsRes = await pool.query<{
    id: string;
    action: string;
    module: string;
    created_at: Date;
    user_email: string | null;
  }>(
    `SELECT l.id, l.action, l.module, l.created_at, u.email as user_email
     FROM audit_logs l
     LEFT JOIN users u ON l.user_id = u.id
     ORDER BY l.created_at DESC
     LIMIT 5`
  );

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="border-b border-[var(--color-border)] pb-4">
          <H1>Admin Command Center</H1>
          <P className="text-sm text-[var(--color-muted)]">
            System overview and security monitoring for Superadmin ({admin.name})
          </P>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Total Users
            </span>
            <p className="text-2xl font-bold text-[var(--color-ink)]">{totalUsers}</p>
            <p className="text-xs text-[var(--color-success)] font-medium">
              {activeUsers} active users
            </p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Active Sessions
            </span>
            <p className="text-2xl font-bold text-[var(--color-secondary)]">{activeSessions}</p>
            <p className="text-xs text-[var(--color-muted)]">Live persistent connections</p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Total Transactions
            </span>
            <p className="text-2xl font-bold text-[var(--color-primary)]">{totalTransactions}</p>
            <p className="text-xs text-[var(--color-muted)]">Recorded financial logs</p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Security Engine
            </span>
            <div className="flex items-center gap-2 pt-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-success)]" />
              <span className="text-sm font-semibold text-[var(--color-ink)]">Protected</span>
            </div>
            <p className="text-xs text-[var(--color-muted)]">Zero ORM / Token Rotation</p>
          </div>
        </div>

        {/* Recent Audit Activity */}
        <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <H2 className="text-lg">Recent Security & System Logs</H2>
            <Link href="/admin/logs" className="text-xs font-medium text-[var(--color-primary)] hover:underline">
              View All Logs →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[var(--color-ink)]">
              <thead className="bg-[var(--color-bg)] text-xs uppercase font-semibold text-[var(--color-secondary)] border-b border-[var(--color-border)]">
                <tr>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Module</th>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {logsRes.rows.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--color-bg)]/50">
                    <td className="px-4 py-2.5 font-semibold text-xs font-mono">{log.action}</td>
                    <td className="px-4 py-2.5 text-xs text-[var(--color-muted)]">{log.module}</td>
                    <td className="px-4 py-2.5">{log.user_email || "System"}</td>
                    <td className="px-4 py-2.5 text-xs text-[var(--color-muted)]">
                      {new Date(log.created_at).toLocaleString("id-ID")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

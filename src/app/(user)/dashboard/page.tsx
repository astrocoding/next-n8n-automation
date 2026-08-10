import { requireUser } from "@/lib/auth/guards";
import { getTransactions } from "@/features/transactions/queries";
import { PageContainer } from "@/components/layout/PageContainer";
import { H1, H2, P } from "@/components/ui/Typography";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { RetrieveButton } from "@/components/ui/RetrieveButton";

export default async function UserDashboardPage() {
  const user = await requireUser();
  const { data: recentTransactions, totalItems } = await getTransactions(user.userId, {
    page: 1,
    limit: 5,
    offset: 0,
    order: "desc",
    sort: "createdAt",
  });

  const totalSpent = recentTransactions.reduce((acc, curr) => acc + (curr.totalPayment || 0), 0);

  return (
    <PageContainer>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-4">
          <div>
            <H1>Welcome back, {user.name}!</H1>
            <P className="text-sm text-[var(--color-muted)]">
              Overview of your recent transaction activities and stats
            </P>
          </div>
          <div className="flex items-center gap-3">
            <RetrieveButton variant="outline" size="md" />
            <Link href="/transactions">
              <Button variant="primary">Manage Transactions</Button>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Total Transactions
            </span>
            <p className="text-2xl font-bold text-[var(--color-ink)]">{totalItems}</p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Recent Spending Sample
            </span>
            <p className="text-2xl font-bold text-[var(--color-primary)]">
              Rp {totalSpent.toLocaleString("id-ID")}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-muted)] uppercase tracking-wider">
              Account Status
            </span>
            <div className="flex items-center gap-2 pt-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-success)]" />
              <span className="text-sm font-semibold text-[var(--color-ink)]">Active</span>
            </div>
          </div>
        </div>

        {/* Recent Activity Table Preview */}
        <div className="rounded-lg border border-[var(--color-border)] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <H2 className="text-lg">Recent Transactions</H2>
            <Link href="/transactions" className="text-xs font-medium text-[var(--color-primary)] hover:underline">
              View All →
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)] py-4 text-center">No transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-[var(--color-ink)]">
                <thead className="bg-[var(--color-bg)] text-xs uppercase font-semibold text-[var(--color-secondary)] border-b border-[var(--color-border)]">
                  <tr>
                    <th className="px-4 py-2.5">Product Name</th>
                    <th className="px-4 py-2.5">Marketplace</th>
                    <th className="px-4 py-2.5">Recipient</th>
                    <th className="px-4 py-2.5">Total Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[var(--color-bg)]/50">
                      <td className="px-4 py-2.5 font-medium">{tx.productName}</td>
                      <td className="px-4 py-2.5 text-[var(--color-muted)]">{tx.marketplace || "-"}</td>
                      <td className="px-4 py-2.5">{tx.recipientName || "-"}</td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                        {tx.totalPayment ? `Rp ${tx.totalPayment.toLocaleString("id-ID")}` : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}

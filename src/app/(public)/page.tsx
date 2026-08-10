import Link from "next/link";
import { H1, P } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";

export default function LandingPage() {
  return (
    <div className="flex min-h-[calc(100vh-65px)] flex-col items-center justify-center bg-[var(--color-bg)] px-4 text-center">
      <div className="max-w-2xl space-y-6">
        <H1 className="text-4xl font-extrabold sm:text-5xl">
          Secure, Modern <span className="text-[var(--color-primary)]">Email & Transaction</span> Platform
        </H1>

        <P className="text-lg text-[var(--color-muted)]">
          Manage financial transaction data with high-grade security, automated sessions,
          and robust audit trailing built on Next.js and PostgreSQL.
        </P>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link href="/register">
            <Button size="lg" variant="primary">
              Get Started Now
            </Button>
          </Link>

          <Link href="/login">
            <Button size="lg" variant="outline">
              Sign In to Account
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { H2, P } from "@/components/ui/Typography";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-[calc(100vh-65px)] items-center justify-center bg-[var(--color-bg)] px-4 py-8">
      <div className="w-full max-w-md space-y-6 rounded-lg border border-[var(--color-border)] bg-white p-6 sm:p-8">
        <div className="space-y-2 text-center">
          <H2 className="text-2xl font-bold">Account Recovery</H2>
          <P className="text-sm text-[var(--color-muted)]">
            Instructions for resetting your password
          </P>
        </div>

        <div className="rounded-md border border-[var(--color-info)]/30 bg-[var(--color-bg)] p-4 space-y-3">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            Self-service email password resets are managed securely via system administrators.
          </p>
          <p className="text-xs text-[var(--color-muted)] leading-relaxed">
            If you have forgotten your password or are locked out, please contact your application administrator or sign in using your linked Google account if enabled.
          </p>
        </div>

        <div className="text-center pt-2">
          <Link
            href="/login"
            className="text-sm font-semibold text-[var(--color-primary)] hover:underline"
          >
            ← Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

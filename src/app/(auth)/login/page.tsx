"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { H2, P } from "@/components/ui/Typography";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/http/api-client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/dashboard";
  const reason = searchParams.get("reason");
  const authError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [globalError, setGlobalError] = useState<string | null>(
    authError === "Configuration"
      ? "Google Authentication configuration error. Please verify client ID and secret."
      : reason === "session_expired"
      ? "Your session expired. Please sign in again."
      : null
  );
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setGlobalError(null);
    setIsLoading(true);

    try {
      const res = await apiClient<{ user: { role: string } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, rememberMe }),
      });

      const role = res.data?.user?.role;
      const target = role === "superadmin" ? "/admin/dashboard" : redirectUrl;
      router.push(target);
      router.refresh();
    } catch (err: unknown) {
      const errorObj = err as { message?: string; fieldErrors?: Record<string, string[]> };
      setGlobalError(errorObj.message || "Invalid email or password.");
      if (errorObj.fieldErrors) {
        setFieldErrors(errorObj.fieldErrors);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    signIn("google", { callbackUrl: redirectUrl });
  };

  return (
    <div className="w-full max-w-md space-y-6 rounded-lg border border-[var(--color-border)] bg-white p-6 sm:p-8">
      <div className="space-y-2 text-center">
        <H2 className="text-2xl font-bold">Sign In</H2>
        <P className="text-sm text-[var(--color-muted)]">
          Enter your credentials to access your account
        </P>
      </div>

      {globalError && (
        <div className="rounded-md border border-[var(--color-danger)] bg-[var(--color-danger)]/10 p-3 text-xs font-medium text-[var(--color-danger)]">
          {globalError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email Address"
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email?.[0]}
          required
        />

        <PasswordInput
          label="Password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password?.[0]}
          required
        />

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-focus)]"
            />
            <span className="text-xs text-[var(--color-ink)]">Remember me</span>
          </label>

          <Link
            href="/forgot-password"
            className="text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="primary" className="w-full" isLoading={isLoading}>
          Sign In
        </Button>
      </form>

      <div className="relative my-6 text-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[var(--color-border)]" />
        </div>
        <span className="relative bg-white px-2 text-xs uppercase text-[var(--color-muted)]">
          Or continue with
        </span>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full flex items-center justify-center gap-2 cursor-pointer"
        onClick={handleGoogleLogin}
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        Sign in with Google
      </Button>

      <div className="flex items-center justify-between pt-2 text-xs text-[var(--color-muted)]">
        <Link href="/" className="hover:underline">
          ← Back to home
        </Link>
        <p>
          Need an account?{" "}
          <Link href="/register" className="font-semibold text-[var(--color-primary)] hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-[calc(100vh-65px)] items-center justify-center bg-[var(--color-bg)] px-4 py-8">
      <Suspense fallback={<div className="text-sm text-[var(--color-muted)]">Loading sign in...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}

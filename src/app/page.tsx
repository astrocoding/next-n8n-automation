import React from "react";
import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-full flex-col bg-white">
      {/* HERO SECTION */}
      <section className="bg-[#1E2430] text-white py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 transition-colors">
        <div className="mx-auto max-w-7xl flex flex-col-reverse lg:flex-row items-center justify-between gap-12 lg:gap-16">
          {/* Left Column: Text & Buttons */}
          <div className="flex-1 space-y-8 text-center lg:text-left">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.15]">
              Automate{" "}
              <span className="text-[var(--color-primary)]">email transactions</span>
              <br />
              <span className="text-[var(--color-primary)]">quickly</span>, focus on your{" "}
              <span className="text-[var(--color-primary)]">business</span>
            </h1>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
              <Link
                href="/dashboard"
                className="rounded-md bg-[var(--color-primary)] px-7 py-3.5 text-base font-bold text-white shadow-sm transition-all hover:bg-[var(--color-primary-hover)] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2 focus:ring-offset-[#1E2430]"
              >
                Get Started
              </Link>

              <Link
                href="/transactions"
                className="rounded-md bg-[var(--color-secondary)] px-7 py-3.5 text-base font-bold text-white shadow-sm transition-all hover:bg-[var(--color-secondary-hover)] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:ring-offset-2 focus:ring-offset-[#1E2430]"
              >
                Try a Demo
              </Link>
            </div>
          </div>

          {/* Right Column: Gmail SVG Illustration */}
          <div className="flex-1 flex justify-center lg:justify-end">
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 lg:w-96 lg:h-96 flex items-center justify-center">
              {/* Outer Decorative Ring */}
              <div className="absolute inset-0 rounded-full border-2 border-dashed border-[var(--color-primary)]/40 animate-spin-slow" />
              
              {/* Gmail Hero Emblem Graphic */}
              <div className="relative z-10 flex flex-col items-center justify-center p-8 bg-slate-800/90 rounded-3xl border border-slate-700 shadow-2xl backdrop-blur-sm">
                <svg
                  className="w-28 h-28 sm:w-36 sm:h-36 drop-shadow-lg"
                  viewBox="0 0 48 48"
                  fill="none"
                >
                  <path
                    fill="#4285F4"
                    d="M45,16.2v20.8c0,2.2-1.8,4-4,4H35V24.5L45,16.2z"
                  />
                  <path
                    fill="#34A853"
                    d="M3,16.2v20.8c0,2.2,1.8,4,4,4h8V24.5L3,16.2z"
                  />
                  <path
                    fill="#EA4335"
                    d="M35,11l-11,8.3L13,11h-0.2L3,16.2v3.3l21,15.8l21-15.8v-3.3L35.2,11H35z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M41,7H7C4.8,7,3,8.8,3,11v5.2l21,15.8l21-15.8V11C45,8.8,43.2,7,41,7z"
                  />
                </svg>

                <div className="mt-4 flex items-center gap-2 rounded-full bg-[var(--color-primary)]/20 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--color-primary)] animate-ping" />
                  N8N Email Automation
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THREE FEATURE COLUMNS SECTION */}
      <section className="bg-white py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-16 text-center">
            {/* Column 1 */}
            <div className="flex flex-col items-center space-y-4">
              <div className="h-40 w-40 flex items-center justify-center rounded-2xl bg-red-50 p-4 border border-red-100">
                <svg
                  className="w-24 h-24 text-[var(--color-primary)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-[var(--color-ink)]">
                Powered by N8N
              </h3>

              <p className="text-sm text-[var(--color-muted)] leading-relaxed max-w-sm">
                Automate email fetching, parsing, and data extraction from marketplace order notifications into structured database records seamlessly.
              </p>
            </div>

            {/* Column 2 */}
            <div className="flex flex-col items-center space-y-4">
              <div className="h-40 w-40 flex items-center justify-center rounded-2xl bg-slate-50 p-4 border border-slate-200">
                <svg
                  className="w-24 h-24 text-[var(--color-secondary)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 21a9 9 0 100-18 9 9 0 000 18z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 8v4l3 3"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-[var(--color-ink)]">
                Built Using Next.js
              </h3>

              <p className="text-sm text-[var(--color-muted)] leading-relaxed max-w-sm">
                Lightning fast, type-safe fullstack architecture powered by PostgreSQL, strict schema validation, and instant real-time UI updates.
              </p>
            </div>

            {/* Column 3 */}
            <div className="flex flex-col items-center space-y-4">
              <div className="h-40 w-40 flex items-center justify-center rounded-2xl bg-red-50 p-4 border border-red-100">
                <svg
                  className="w-24 h-24 text-[var(--color-primary)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
                  />
                </svg>
              </div>

              <h3 className="text-xl font-bold text-[var(--color-ink)]">
                Ready for Real-Time
              </h3>

              <p className="text-sm text-[var(--color-muted)] leading-relaxed max-w-sm">
                Receive instant hardware OS desktop notifications and WebSocket event broadcasts for every bulk marketplace transaction processed.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

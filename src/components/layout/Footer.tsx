import React from "react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-[var(--color-border)] bg-white py-4 text-xs text-[var(--color-muted)]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6 lg:px-8">
        {/* Left copyright with Japanese character accent */}
        <div className="flex items-center gap-1.5 font-sans">
          <span>&copy; {currentYear} -</span>
          <span className="font-bold text-[var(--color-primary)]">Zaenal Alfian</span>
          <span>. All rights reserved.</span>
          <span className="mx-1 text-gray-300">•</span>
          <span className="font-medium text-[var(--color-primary)] opacity-90">煮のるだ</span>
        </div>

        {/* Right side passion tagline */}
        <div className="flex items-center gap-1.5 font-mono text-[11px] tracking-wide">
          <svg
            className="h-3.5 w-3.5 text-[var(--color-primary)]"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 23c-4.97 0-9-3.58-9-8 0-4.19 3.43-8.8 7.5-12.8.39-.38 1.03-.38 1.42 0C16.07 6.2 19.5 10.81 19.5 15c0 4.42-4.03 8-9 8zm0-18.78C8.56 7.82 5 11.95 5 15c0 3.31 3.13 6 7 6s7-2.69 7-6c0-3.05-3.56-7.18-7-10.78z" />
          </svg>
          <span>Crafted with Passion by Zaenal Alfian</span>
        </div>
      </div>
    </footer>
  );
}

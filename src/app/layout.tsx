import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ACCESS_COOKIE_NAME } from "@/lib/auth/cookies";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { pool } from "@/lib/db/pool";
import { auth } from "@/auth";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rekapsi - Transaction & Email Automation",
  description: "Production full-stack application built with Next.js and PostgreSQL",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

async function getNavbarUser() {
  try {
    // 1. Check custom access_token cookie
    const cookieStore = await cookies();
    const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
    if (token) {
      const payload = await verifyAccessToken(token);
      if (payload?.sub) {
        const { rows } = await pool.query<{
          name: string;
          email: string;
          role: "user" | "superadmin";
          address: string | null;
        }>("SELECT name, email, role, address FROM users WHERE id = $1 AND status = 'active' AND deleted_at IS NULL", [
          payload.sub,
        ]);
        if (rows[0]) return rows[0];
      }
    }

    // 2. Fallback to NextAuth session for Google Auth users
    const nextAuthSession = await auth();
    if (nextAuthSession?.user?.id) {
      const { rows } = await pool.query<{
        name: string;
        email: string;
        role: "user" | "superadmin";
        address: string | null;
      }>("SELECT name, email, role, address FROM users WHERE id = $1 AND status = 'active' AND deleted_at IS NULL", [
        nextAuthSession.user.id,
      ]);
      if (rows[0]) return rows[0];
    }

    return null;
  } catch {
    return null;
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getNavbarUser();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-ink)]">
        <Navbar user={user} />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}

import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { pool } from "@/lib/db/pool";
import { signAccessToken } from "@/lib/auth/jwt";
import { createSession } from "@/lib/auth/session";
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "@/lib/auth/cookies";
import { createAuditLog } from "@/features/audit/service";

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID || "",
      clientSecret: process.env.AUTH_GOOGLE_SECRET || "",
      authorization: {
        params: {
          scope: "openid email profile",
          prompt: "select_account",
        },
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        const email = user.email ? user.email.toLowerCase().trim() : null;
        const providerAccountId = account.providerAccountId;
        const userName = user.name || email?.split("@")[0] || "User";

        if (!email) {
          return false;
        }

        // 1. Resolve existing auth_account mapping
        const { rows: accountRows } = await pool.query<{ user_id: string }>(
          `SELECT user_id FROM auth_accounts WHERE provider = 'google' AND provider_account_id = $1`,
          [providerAccountId]
        );

        let userId: string;

        if (accountRows.length > 0) {
          userId = accountRows[0].user_id;

          // Verify user is active and not deleted
          const { rows: uRows } = await pool.query<{ status: string; deleted_at: Date | null }>(
            `SELECT status, deleted_at FROM users WHERE id = $1`,
            [userId]
          );

          if (
            uRows.length === 0 ||
            uRows[0].status !== "active" ||
            uRows[0].deleted_at !== null
          ) {
            return false;
          }
        } else {
          // 2. Check if user with matching email already exists
          const { rows: existingUserRows } = await pool.query<{ id: string; status: string; deleted_at: Date | null }>(
            `SELECT id, status, deleted_at FROM users WHERE lower(email) = $1`,
            [email]
          );

          if (existingUserRows.length > 0) {
            const existingUser = existingUserRows[0];
            if (existingUser.status !== "active" || existingUser.deleted_at !== null) {
              return false;
            }
            userId = existingUser.id;
          } else {
            // Register new Google-authenticated user
            userId = crypto.randomUUID();
            await pool.query(
              `INSERT INTO users (id, name, email, role, status, created_at, updated_at)
               VALUES ($1, $2, $3, 'user', 'active', NOW(), NOW())`,
              [userId, userName, email]
            );

            await createAuditLog({
              userId,
              action: "AUTH_GOOGLE_REGISTER",
              module: "auth",
              newData: { email, providerAccountId },
            });
          }

          // Link auth_account
          const authAccountId = crypto.randomUUID();
          await pool.query(
            `INSERT INTO auth_accounts (id, user_id, provider, provider_account_id, created_at, updated_at)
             VALUES ($1, $2, 'google', $3, NOW(), NOW())
             ON CONFLICT (provider, provider_account_id) DO NOTHING`,
            [authAccountId, userId, providerAccountId]
          );
        }

        user.id = userId;

        // Fetch user role
        const { rows: uRows } = await pool.query<{ role: "user" | "superadmin" }>(
          `SELECT role FROM users WHERE id = $1`,
          [userId]
        );
        const userRole = uRows[0]?.role || "user";

        // 3. Create session registry entry in PostgreSQL
        const sessionResult = await createSession(userId, "google", true);

        // 4. Sign short-lived JWT access token
        const { token: accessToken } = await signAccessToken({
          sub: userId,
          sid: sessionResult.sessionId,
          role: userRole,
        });

        // 5. Set secure HttpOnly cookies
        try {
          const cookieStore = await cookies();
          cookieStore.set(ACCESS_COOKIE_NAME, accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 900,
          });
          cookieStore.set(REFRESH_COOKIE_NAME, sessionResult.rawRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 7776000,
          });
        } catch (cErr) {
          console.error("Failed setting cookies in signIn callback:", cErr);
        }

        // 6. Audit Google Sign-In event
        await createAuditLog({
          userId,
          action: "AUTH_GOOGLE_SIGN_IN",
          module: "auth",
          newData: { email, providerAccountId, sessionId: sessionResult.sessionId },
        });
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as unknown as { role?: string }).role || "user";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        session.user.id = token.id as string;
        (session.user as unknown as { role?: string }).role = token.role as string;
      }
      return session;
    },
  },
});

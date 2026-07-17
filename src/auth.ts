import type { Provider } from "next-auth/providers";
import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Apple from "next-auth/providers/apple";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { eq } from "drizzle-orm";
import { db, getDb } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { accounts, sessions, users, verificationTokens } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { verifyPassword } from "@/lib/password";

bootstrapDatabase();

const providers: Provider[] = [
  Credentials({
    name: "Email",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email =
        typeof credentials?.email === "string"
          ? credentials.email.trim().toLowerCase()
          : "";
      const password =
        typeof credentials?.password === "string" ? credentials.password : "";

      if (!email || !password) return null;

      const user = db.select().from(users).where(eq(users.email, email)).get();
      if (!user?.passwordHash) return null;
      if (user.status === "banned" || user.status === "suspended") return null;

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) return null;

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      };
    },
  }),
];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  );
}

if (process.env.AUTH_APPLE_ID && process.env.AUTH_APPLE_SECRET) {
  providers.push(
    Apple({
      clientId: process.env.AUTH_APPLE_ID,
      clientSecret: process.env.AUTH_APPLE_SECRET,
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(getDb(), {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers,
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user?.id) {
        token.sub = user.id;
      }

      const userId = token.sub;
      if (!userId) return token;

      const dbUser = db.select().from(users).where(eq(users.id, userId)).get();
      if (!dbUser) return token;

      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (
        adminEmail &&
        dbUser.email?.toLowerCase() === adminEmail &&
        dbUser.role !== "admin"
      ) {
        db.update(users)
          .set({ role: "admin" })
          .where(eq(users.id, dbUser.id))
          .run();
        dbUser.role = "admin";
      }

      token.role = dbUser.role;
      token.status = dbUser.status;
      token.credits = dbUser.credits;
      token.email = dbUser.email;
      token.name = dbUser.name;

      if (trigger === "signIn" || trigger === "signUp") {
        db.update(users)
          .set({ lastActiveAt: new Date() })
          .where(eq(users.id, dbUser.id))
          .run();
        writeAuditLog({
          actorId: dbUser.id,
          action: "auth.sign_in",
          targetUserId: dbUser.id,
          meta: { email: dbUser.email },
        });
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = (token.role as "user" | "admin") ?? "user";
        session.user.status =
          (token.status as "active" | "suspended" | "banned") ?? "active";
        session.user.credits = Number(token.credits ?? 0);
        session.user.email = (token.email as string | null) ?? session.user.email;
        session.user.name = (token.name as string | null) ?? session.user.name;
      }
      return session;
    },
  },
  trustHost: true,
});

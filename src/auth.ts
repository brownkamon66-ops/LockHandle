import type { NextAuthConfig } from "next-auth";
import type { Provider } from "next-auth/providers";
import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Apple from "next-auth/providers/apple";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { eq } from "drizzle-orm";
import { db, getDb } from "@/db";
import { bootstrapDatabase } from "@/db/bootstrap";
import { accounts, sessions, users, verificationTokens, emailWhitelists, adminSignIns } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";
import { recordAuthIpEvent } from "@/lib/auth-ip";
import { resolveClientIp } from "@/lib/ip";
import { verifyPassword } from "@/lib/password";
import { getEffectivePlan } from "@/lib/plans";

bootstrapDatabase();

const providers: Provider[] = [
  Credentials({
    name: "Email",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials, request) {
      const email =
        typeof credentials?.email === "string"
          ? credentials.email.trim().toLowerCase()
          : "";
      const password =
        typeof credentials?.password === "string" ? credentials.password : "";

      if (!email || !password) return null;

      const ipDetails = await resolveClientIp(request.headers);
      if (ipDetails.vpnDetected) {
        recordAuthIpEvent({
          email,
          event: "blocked",
          details: ipDetails,
        });
        writeAuditLog({
          actorId: null,
          action: "auth.sign_in_blocked",
          targetUserId: null,
          meta: {
            email,
            ip: ipDetails.ip,
            source: ipDetails.source,
            location: ipDetails.location,
            country: ipDetails.country,
            region: ipDetails.region,
            city: ipDetails.city,
            vpnDetected: ipDetails.vpnDetected,
            vpnReason: ipDetails.vpnReason,
            reason: "vpn",
          },
        });
        return null;
      }

      const user = db.select().from(users).where(eq(users.email, email)).get();
      if (!user?.passwordHash) return null;
      if (user.status === "banned" || user.status === "suspended") return null;

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) return null;

      // Check email whitelist for role assignment
      const whitelistEntry = db.select().from(emailWhitelists).where(eq(emailWhitelists.email, email)).get();
      if (whitelistEntry && whitelistEntry.role !== user.role) {
        db.update(users)
          .set({ role: whitelistEntry.role })
          .where(eq(users.id, user.id))
          .run();
        user.role = whitelistEntry.role;
      }

      recordAuthIpEvent({
        userId: user.id,
        email: user.email,
        event: "sign_in",
        details: ipDetails,
      });

      writeAuditLog({
        actorId: user.id,
        action: "auth.sign_in_attempt",
        targetUserId: user.id,
        meta: {
          email: user.email,
          ip: ipDetails.ip,
          source: ipDetails.source,
          location: ipDetails.location,
          country: ipDetails.country,
          region: ipDetails.region,
          city: ipDetails.city,
          vpnDetected: ipDetails.vpnDetected,
          vpnReason: ipDetails.vpnReason,
        },
      });

      // Track admin/owner sign-ins
      if (user.role === "admin" || user.role === "owner") {
        const signInUserId = typeof user.id === "string" ? user.id : "";
        const signInEmail = typeof user.email === "string" ? user.email : "";
        if (signInUserId && signInEmail) {
          db.insert(adminSignIns).values({
            userId: signInUserId,
            email: signInEmail,
            role: user.role,
            signInAt: new Date(),
          }).run();
        }
      }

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

export const authOptions: NextAuthConfig = {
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
    async jwt({ token, user, trigger, account }) {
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

      // Check email whitelist for role assignment (for OAuth providers)
      if ((account?.provider === "google" || account?.provider === "apple") && typeof dbUser.email === "string") {
        const whitelistEntry = db.select().from(emailWhitelists).where(eq(emailWhitelists.email, dbUser.email)).get();
        if (whitelistEntry && whitelistEntry.role !== dbUser.role) {
          db.update(users)
            .set({ role: whitelistEntry.role })
            .where(eq(users.id, dbUser.id))
            .run();
          dbUser.role = whitelistEntry.role;
        }
      }

      const effective = getEffectivePlan(dbUser);

      // Keep DB plan aligned so "Switch to Normal Panel" always unlocks full features.
      if (
        (dbUser.role === "owner" || dbUser.role === "admin") &&
        dbUser.plan !== "enterprise"
      ) {
        db.update(users)
          .set({ plan: "enterprise" })
          .where(eq(users.id, dbUser.id))
          .run();
        dbUser.plan = "enterprise";
      }

      token.role = dbUser.role;
      token.status = dbUser.status;
      token.credits = dbUser.credits;
      token.email = dbUser.email;
      token.name = dbUser.name;
      token.plan = effective.plan;
      token.planLabel = effective.label;
      token.isTrial = effective.isTrial;
      token.trialEndsAt = effective.isTrial
        ? (dbUser.trialEndsAt?.toISOString() ?? null)
        : null;
      token.hasUsedTrial = effective.hasUsedTrial;
      token.maxWorkers = effective.entitlements.maxWorkers;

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

        // Track admin/owner sign-ins for OAuth
        if ((dbUser.role === "admin" || dbUser.role === "owner") && (account?.provider === "google" || account?.provider === "apple")) {
          db.insert(adminSignIns).values({
            userId: dbUser.id,
            email: dbUser.email ?? "",
            role: dbUser.role,
            signInAt: new Date(),
          }).run();
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = (token.role as "user" | "admin" | "owner") ?? "user";
        session.user.status =
          (token.status as "active" | "suspended" | "banned") ?? "active";
        session.user.credits = Number(token.credits ?? 0);
        session.user.email = (token.email as string | null) ?? session.user.email;
        session.user.name = (token.name as string | null) ?? session.user.name;
        session.user.plan = token.plan ?? "free";
        session.user.planLabel = token.planLabel ?? "Free";
        session.user.isTrial = Boolean(token.isTrial);
        session.user.trialEndsAt = token.trialEndsAt ?? null;
        session.user.hasUsedTrial = Boolean(token.hasUsedTrial);
        session.user.maxWorkers = Number(token.maxWorkers ?? 1);
      }
      return session;
    },
  },
  trustHost: true,
};

export const { handlers, auth, signIn, signOut } = NextAuth(authOptions);

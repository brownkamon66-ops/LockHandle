import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "user" | "admin";
      status: "active" | "suspended" | "banned";
      credits: number;
    } & DefaultSession["user"];
  }

  interface User {
    role?: "user" | "admin";
    status?: "active" | "suspended" | "banned";
    credits?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: "user" | "admin";
    status?: "active" | "suspended" | "banned";
    credits?: number;
  }
}

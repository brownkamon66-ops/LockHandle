import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { hasPanelSession, isPanelAccessConfigured } from "@/lib/panel-auth";

const PUBLIC_PREFIXES = [
  "/",
  "/login",
  "/signup",
  "/api/auth",
  "/api/public",
  "/manifest.webmanifest",
];

function isPublicPath(pathname: string) {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (path) => path !== "/" && (pathname === path || pathname.startsWith(`${path}/`)),
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const panelAdmin = hasPanelSession(request);
  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
  });

  const signedIn = Boolean(token?.sub) || panelAdmin;
  const isAdmin =
    panelAdmin ||
    token?.role === "admin" ||
    (process.env.ADMIN_EMAIL &&
      typeof token?.email === "string" &&
      token.email.toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase());

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (!isAdmin) {
      if (!signedIn) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.redirect(new URL("/app", request.url));
    }
    return NextResponse.next();
  }

  if (signedIn) {
    if (token?.status === "banned" || token?.status === "suspended") {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Your account is not allowed to use the checker." },
          { status: 403 },
        );
      }
      return NextResponse.redirect(new URL("/login?error=blocked", request.url));
    }
    return NextResponse.next();
  }

  if (!process.env.AUTH_SECRET && isPanelAccessConfigured()) {
    if (pathname.startsWith("/api/checker")) {
      return NextResponse.json(
        { error: "Sign in required to use the checker." },
        { status: 401 },
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/api/checker") || pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)"],
};

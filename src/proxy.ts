import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { requestHasValidCheckerApiKey } from "@/lib/checker-api-key";
import { hasPanelSession, isPanelAccessConfigured } from "@/lib/panel-auth";
import { resolveClientIp } from "@/lib/ip";

const PUBLIC_PREFIXES = [
  "/",
  "/login",
  "/signup",
  "/pricing",
  "/checkout",
  "/features",
  "/live-drops",
  "/guides",
  "/free-checker",
  "/terms",
  "/privacy",
  "/ip",
  "/youtube-channel",
  "/discord/login",
  "/discord/signup",
  "/api/auth",
  "/api/public",
  "/api/ip",
  "/manifest.webmanifest",
];

const PUBLIC_ASSET_PATTERN =
  /\.(png|jpe?g|gif|svg|webp|avif|ico|txt|xml|webmanifest|geojson)$/i;

function isPublicPath(pathname: string) {
  if (pathname === "/" || pathname === "/discord") return true;
  if (PUBLIC_ASSET_PATTERN.test(pathname)) return true;
  return PUBLIC_PREFIXES.some(
    (path) => path !== "/" && (pathname === path || pathname.startsWith(`${path}/`)),
  );
}

function vpnBlockedResponse(request: NextRequest, pathname: string) {
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        error:
          "VPNs and proxies are not allowed. Turn off your VPN and try again.",
        code: "vpn_blocked",
      },
      { status: 403 },
    );
  }
  const loginUrl = new URL(
    pathname.startsWith("/discord") ? "/discord/login" : "/login",
    request.url,
  );
  loginUrl.searchParams.set("error", "vpn");
  return NextResponse.redirect(loginUrl);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Checker API key bypasses session + VPN (for server-to-server lookups).
  if (pathname.startsWith("/api/checker") && requestHasValidCheckerApiKey(request)) {
    return NextResponse.next();
  }

  // Block VPN/proxy access to the app, panels, and protected APIs.
  try {
    const ipDetails = await resolveClientIp(request.headers);
    if (ipDetails.vpnDetected) {
      return vpnBlockedResponse(request, pathname);
    }
  } catch {
    // If geo lookup fails, allow the request through; auth routes still enforce VPN.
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
    token?.role === "owner" ||
    (process.env.ADMIN_EMAIL &&
      typeof token?.email === "string" &&
      token.email.toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase());

  if (pathname === "/discord/admin" || pathname.startsWith("/discord/admin/")) {
    if (!isAdmin) {
      if (!signedIn) {
        const loginUrl = new URL("/discord/login", request.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.redirect(new URL("/discord/panel", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/projects")) {
    const isOwner =
      token?.role === "owner" ||
      (process.env.ADMIN_EMAIL &&
        typeof token?.email === "string" &&
        token.email.toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase());
    if (!isOwner) {
      if (!signedIn) {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.redirect(new URL("/app", request.url));
    }
    return NextResponse.next();
  }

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
      return NextResponse.next();
    }
    const loginUrl = new URL(
      pathname.startsWith("/discord") ? "/discord/login" : "/login",
      request.url,
    );
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/api/checker")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const loginUrl = new URL(
    pathname.startsWith("/discord") ? "/discord/login" : "/login",
    request.url,
  );
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest).*)"],
};

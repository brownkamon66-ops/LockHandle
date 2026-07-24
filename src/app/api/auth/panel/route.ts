import { NextRequest, NextResponse } from "next/server";
import {
  getPanelAccessKey,
  getPanelSessionToken,
  isValidPanelPassword,
} from "@/lib/panel-auth";

export async function POST(request: NextRequest) {
  const accessKey = getPanelAccessKey();
  if (!accessKey) {
    return NextResponse.json({
      ok: true,
      message: "Panel access key is not configured.",
    });
  }

  try {
    const body = (await request.json()) as { password?: unknown };
    const password = typeof body.password === "string" ? body.password : "";

    if (!isValidPanelPassword(password)) {
      return NextResponse.json({ error: "Invalid password." }, { status: 401 });
    }

    const sessionToken = getPanelSessionToken();
    const response = NextResponse.json({ ok: true, role: "admin" });
    const isHttps = request.nextUrl.protocol === "https:";
    response.cookies.set("panel-access", sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

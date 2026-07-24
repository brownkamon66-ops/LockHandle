import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function getPanelAccessKey() {
  return process.env.PANEL_ACCESS_KEY?.trim() ?? "";
}

export function isPanelAccessConfigured() {
  return getPanelAccessKey().length > 0;
}

/**
 * Opaque cookie value derived from PANEL_ACCESS_KEY.
 * Never store the raw panel password in the browser cookie jar.
 */
export function getPanelSessionToken() {
  const accessKey = getPanelAccessKey();
  if (!accessKey) return "";
  return createHash("sha256")
    .update(`lockhandle-panel-session:v1:${accessKey}`)
    .digest("hex");
}

export function isValidPanelPassword(password: string) {
  const accessKey = getPanelAccessKey();
  if (!accessKey || !password) return false;
  return safeEqual(password.trim(), accessKey);
}

export function isValidPanelSessionValue(cookieValue: string | undefined | null) {
  if (!cookieValue) return false;
  const token = getPanelSessionToken();
  if (!token) return false;
  if (safeEqual(cookieValue, token)) return true;
  // Legacy: older sessions stored the raw key. Accept until re-login.
  const accessKey = getPanelAccessKey();
  return Boolean(accessKey) && safeEqual(cookieValue, accessKey);
}

export function hasPanelSession(request: NextRequest) {
  return isValidPanelSessionValue(request.cookies.get("panel-access")?.value);
}

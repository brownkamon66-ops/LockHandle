import type { NextRequest } from "next/server";

export function getPanelAccessKey() {
  return process.env.PANEL_ACCESS_KEY?.trim() ?? "";
}

export function isPanelAccessConfigured() {
  return getPanelAccessKey().length > 0;
}

export function hasPanelSession(request: NextRequest) {
  const accessKey = getPanelAccessKey();
  if (!accessKey) return false;
  return request.cookies.get("panel-access")?.value === accessKey;
}

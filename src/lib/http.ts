import { NextResponse } from "next/server";

/** JSON response that browsers and proxies must not cache. */
export function jsonNoStore(
  data: unknown,
  init?: { status?: number; headers?: HeadersInit },
) {
  return NextResponse.json(data, {
    status: init?.status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
      ...(init?.headers ?? {}),
    },
  });
}

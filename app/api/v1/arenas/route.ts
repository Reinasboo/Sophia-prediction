import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper, developerArenaPage } from "@/lib/developer-api";
import { z } from "zod";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      "arenas:read",
    );
    const offset = z.coerce
        .number()
        .int()
        .min(0)
        .max(1000000)
        .parse(req.nextUrl.searchParams.get("offset") || 0),
      limit = z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .parse(req.nextUrl.searchParams.get("limit") || 20);
    return NextResponse.json(
      { version: "1", ...(await developerArenaPage(user, offset, limit)) },
      {
        headers: {
          "Cache-Control": "private, no-store",
          "X-RateLimit-Limit": "60",
        },
      },
    );
  } catch (e) {
    const message = (e as Error).message;
    return NextResponse.json(
      {
        error: {
          code: message.includes("Too many")
            ? "RATE_LIMITED"
            : message.includes("Token") || message.includes("token")
              ? "UNAUTHORIZED"
              : "INVALID_REQUEST",
          message,
        },
      },
      {
        status: message.includes("Too many")
          ? 429
          : message.includes("Token") || message.includes("token")
            ? 401
            : 400,
      },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/store";
import { apiError } from "@/lib/api-error";
import {
  relayStatus,
  requestRelaySignature,
  startRelay,
} from "@/lib/wallet-relay";
export const runtime = "nodejs";

const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    provider: z.enum(["phantom", "solflare"]),
  }),
  z.object({ action: z.literal("status"), id: z.string().uuid() }),
  z.object({
    action: z.literal("sign"),
    id: z.string().uuid(),
    step: z.enum(["signMessage", "signTransaction"]),
    bytes: z.string().min(1).max(8000),
  }),
]);

const qr = (text: string) =>
  QRCode.toString(text, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#111113", light: "#f1efe9" },
  });

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json(
        { error: "Create your profile first" },
        { status: 401 },
      );
    const input = command.parse(await req.json());
    await rateLimit(
      `wallet-relay:${input.action === "status" ? "poll" : "act"}:${user}`,
      input.action === "status" ? 400 : 40,
    );
    const headers = { "Cache-Control": "private, no-store" };
    if (input.action === "start") {
      const started = await startRelay(user, input.provider);
      return NextResponse.json(
        { ...started, qr: await qr(started.scan) },
        { headers },
      );
    }
    if (input.action === "status")
      return NextResponse.json(await relayStatus(user, input.id), { headers });
    const link = await requestRelaySignature(
      user,
      input.id,
      input.step,
      new Uint8Array(Buffer.from(input.bytes, "base64")),
    );
    return NextResponse.json({ ...link, qr: await qr(link.scan) }, { headers });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}

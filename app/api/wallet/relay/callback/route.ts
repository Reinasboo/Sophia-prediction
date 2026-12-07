import { NextRequest, NextResponse } from "next/server";
import { completeRelay, RELAY_PROVIDERS } from "@/lib/wallet-relay";
export const runtime = "nodejs";

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title: string, body: string, ok: boolean) {
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME;
  const back = bot
    ? `<a class="button" href="tg://resolve?domain=${escape(bot)}">Return to Telegram</a>`
    : "";
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escape(title)}</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111113;color:#f1efe9;font:16px/1.55 system-ui,-apple-system,sans-serif}
main{max-width:420px;padding:32px 24px}
i{display:block;width:12px;height:12px;border-radius:50%;background:${ok ? "#a9c9b1" : "#ff8b70"};margin-bottom:22px}
h1{font-size:26px;line-height:1.2;letter-spacing:-.02em;margin:0 0 12px}
p{color:#a2a1a9;margin:0 0 26px}
.button{display:inline-block;padding:12px 18px;border-radius:8px;background:#ff8b70;color:#111113;text-decoration:none;font-weight:600}
</style></head><body><main><i></i><h1>${escape(title)}</h1><p>${escape(body)}</p>${back}</main></body></html>`,
    {
      status: ok ? 200 : 400,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    },
  );
}

/** The wallet redirects here after the person approves or declines in their wallet app. */
export async function GET(req: NextRequest) {
  try {
    const record = await completeRelay(req.nextUrl.searchParams);
    const name = RELAY_PROVIDERS[record.provider].name;
    if (record.status === "error")
      return page(
        "Request not approved",
        `${record.error} Go back to Sophia to try again.`,
        false,
      );
    return page(
      record.step === "connect"
        ? `${name} is connected`
        : record.step === "signMessage"
          ? "Wallet verified"
          : "Transaction signed",
      "Go back to Sophia. It picks this up automatically and finishes the next step.",
      true,
    );
  } catch (error) {
    return page("This request expired", (error as Error).message, false);
  }
}

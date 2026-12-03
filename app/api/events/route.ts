import { NextRequest } from "next/server";
import { db } from "@/lib/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  const version = async () =>
    Number(
      (await db.prepare("SELECT version FROM state_revision WHERE id=1").get())!
        .version,
    );
  let last = await version(),
    ticks = 0,
    running = false,
    closed = false;
  const expires = Date.now() + 55000;
  let timer: ReturnType<typeof setInterval> | undefined;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(": Sophia shared room events\n\n"));
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {}
      };
      timer = setInterval(async () => {
        if (running || closed) return;
        running = true;
        try {
          if (req.signal.aborted || Date.now() >= expires) {
            close();
            return;
          }
          const next = await version();
          if (closed) return;
          if (next !== last) {
            last = next;
            controller.enqueue(
              encoder.encode(
                "data: " + JSON.stringify({ revision: next }) + "\n\n",
              ),
            );
          } else if (++ticks % 10 === 0)
            controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          close();
        } finally {
          running = false;
        }
      }, 2000);
      req.signal.addEventListener("abort", close, { once: true });
    },
    cancel() {
      closed = true;
      clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

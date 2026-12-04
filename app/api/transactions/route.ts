import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/store";
import {
  listTransactions,
  getTransaction,
  transactionCommand,
} from "@/lib/transactions";
import { apiError } from "@/lib/api-error";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const user = await sessionUser(req);
  if (!user)
    return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  try {
    const id = req.nextUrl.searchParams.get("id");
    return NextResponse.json(
      id
        ? { transaction: await getTransaction(user, id) }
        : { transactions: await listTransactions(user) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`transactions:${user}`, 60);
    return NextResponse.json(
      { transaction: await transactionCommand(user, await req.json()) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}

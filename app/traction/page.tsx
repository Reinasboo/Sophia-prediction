import type { Metadata } from "next";
import Link from "next/link";
import { readState } from "@/lib/store";
import { traction, type TractionSide } from "@/lib/traction";
import { pageMetadata } from "@/lib/site-metadata";
import styles from "./traction.module.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  ...pageMetadata(
    "/traction",
    "Sophia traction — real users, counted honestly",
    "People, funded predictions, trades and fees on Sophia, with the team's own test activity reported separately.",
  ),
};

const ROWS: [keyof TractionSide, string, (n: number) => string][] = [
  ["people", "People signed up", (n) => n.toLocaleString("en-US")],
  ["walletsVerified", "Wallets verified by signature", (n) => n.toLocaleString("en-US")],
  ["activeWallets", "Wallets that funded or traded", (n) => n.toLocaleString("en-US")],
  ["marketsCreated", "Markets created", (n) => n.toLocaleString("en-US")],
  ["fundedPredictions", "Funded predictions", (n) => n.toLocaleString("en-US")],
  ["fundedUsdc", "USDC committed to pools", (n) => `${n.toLocaleString("en-US")} USDC`],
  ["trades", "Trades on the pm-AMM", (n) => n.toLocaleString("en-US")],
  ["tradeUsdc", "USDC traded (buys)", (n) => `${n.toLocaleString("en-US")} USDC`],
  ["protocolFeesUsdc", "Protocol fees from buys", (n) => `${n.toLocaleString("en-US")} USDC`],
];

export default async function TractionPage() {
  const t = traction(await readState());
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.back}>
        Back to Sophia
      </Link>
      <h1>Traction, counted honestly</h1>
      <p className={styles.lede}>
        Real users only. Everything the Sophia team did with its own test wallets is listed
        separately, and volume counts only confirmed, funded activity on Solana devnet.
      </p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col">Users</th>
            <th scope="col">Team test activity</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([key, label, format]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>{format(t.users[key])}</td>
              <td>{format(t.team[key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>
        Updated {new Date(t.generatedAt).toUTCString()}. Test USDC on devnet has no real value.
        The same figures are available as JSON at <code>/api/traction</code>.
      </p>
    </main>
  );
}

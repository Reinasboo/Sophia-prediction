import type { State } from "./domain";

/**
 * Traction, counted honestly: activity from the team's own test wallets and accounts is
 * reported separately and never mixed into the user numbers. Only funded, confirmed
 * activity counts as volume. Wallet addresses here are public keys, not secrets.
 */
export const TEAM_WALLETS = new Set(
  [
    "BnmiGEG4iVdWkZWvo3V7VhdLXHLa9obDrinnmupgaaQ", // Claude (Sophia team), market creator
    "A8d8cEXbt8L1q9kobRWX7Vyi4yNQ4HjMPUpwHw2CYNHG", // team counterparty
    "5gGN9CFL13HPgUAjyQfUragVodsPsNkASKPGakt4NtgY", // Ada (test)
    "9P8eNMvEsDgFb3dR5Whwfhoh8SEUXdBRUfUvGFcCvS4A", // Tunde (test)
    "HJjh94T7J1dogohpWkNYYhQCNhS1zhzWhMz9wRpmQiKf", // Kemi (test)
    "6Yk3tfgEiSD99VRXf9iTg8RPXr1Wwgwv1cW9pDk31ckx", // Marcus (test)
    "EJTgtX6ftmmWGN8YhgxYQdFnsoyZMXmux98vyC5QETm1", // Lena (test)
    "EnyUrPZAyNrRK6K28CdJZv2iA7yph2Ny4Rf7VtXtYmTD", // Ravi (test)
    ...(process.env.TEAM_WALLETS || "").split(",").map((w) => w.trim()),
  ].filter(Boolean),
);

/** A profile is the team's when it holds a team wallet or is labelled as a test or team account. */
export function isTeamProfile(p: { name: string; wallet?: string }) {
  return (
    (!!p.wallet && TEAM_WALLETS.has(p.wallet)) ||
    /\((test|sophia team)\)\s*$/i.test(p.name)
  );
}

export type TractionSide = {
  people: number;
  walletsVerified: number;
  marketsCreated: number;
  fundedPredictions: number;
  fundedUsdc: number;
  trades: number;
  tradeUsdc: number;
  protocolFeesUsdc: number;
  activeWallets: number;
};

const empty = (): TractionSide => ({
  people: 0,
  walletsVerified: 0,
  marketsCreated: 0,
  fundedPredictions: 0,
  fundedUsdc: 0,
  trades: 0,
  tradeUsdc: 0,
  protocolFeesUsdc: 0,
  activeWallets: 0,
});

export function traction(state: State) {
  const team = new Set(
    state.profiles.filter((p) => !p.mergedInto && isTeamProfile(p)).map((p) => p.id),
  );
  const users = empty(),
    teamSide = empty();
  const side = (userId: string) => (team.has(userId) ? teamSide : users);
  const active = { users: new Set<string>(), team: new Set<string>() };
  for (const p of state.profiles) {
    if (p.mergedInto || (p as { sample?: boolean }).sample) continue;
    const s = side(p.id);
    s.people += 1;
    if (p.wallet) s.walletsVerified += 1;
  }
  for (const a of state.arenas) if (!a.sample) side(a.creatorId).marketsCreated += 1;
  for (const p of state.predictions) {
    if (!p.funding) continue;
    const s = side(p.userId);
    s.fundedPredictions += 1;
    s.fundedUsdc += Number(p.funding.amountAtomic) / 1e6;
    (team.has(p.userId) ? active.team : active.users).add(p.userId);
  }
  for (const t of state.transactionIntents || []) {
    if (t.status !== "APPLIED" || !/^(buy|sell)-/.test(t.kind)) continue;
    const s = side(t.userId);
    s.trades += 1;
    const amount = Number(t.summary.amountAtomic) / 1e6;
    if (t.kind.startsWith("buy-")) {
      s.tradeUsdc += amount;
      s.protocolFeesUsdc += amount * 0.02; // PREDICT charges 2% on the USDC leg of a buy.
    }
    (team.has(t.userId) ? active.team : active.users).add(t.userId);
  }
  users.activeWallets = active.users.size;
  teamSide.activeWallets = active.team.size;
  const round = (s: TractionSide) => ({
    ...s,
    fundedUsdc: Math.round(s.fundedUsdc * 100) / 100,
    tradeUsdc: Math.round(s.tradeUsdc * 100) / 100,
    protocolFeesUsdc: Math.round(s.protocolFeesUsdc * 100) / 100,
  });
  return {
    generatedAt: new Date().toISOString(),
    cluster: "devnet",
    note: "Users excludes every team and test account. Volume counts only confirmed, funded activity recorded through Sophia.",
    users: round(users),
    team: round(teamSide),
  };
}

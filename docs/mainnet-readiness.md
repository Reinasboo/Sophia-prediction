# Mainnet readiness and known limits

Sophia runs on Solana devnet with test USDC. PREDICT's pm-AMM is also live on mainnet with real USDC, and switching Sophia's collateral mint is technically small. A real-money launch, however, needs the work below first. Nothing in the product claims mainnet readiness today.

## Before any real-money launch

**Eligibility and compliance**
- Legal review of event contracts in each target jurisdiction. Prediction markets on real-world events are regulated or restricted in many places.
- Geofencing and an eligibility check before any funded action. Age and identity verification where the law requires it.
- Sanctions screening of wallet addresses before funding and before payouts.
- Terms of service, a risk disclosure shown before the first funded action, and a responsible-gambling policy with self-exclusion and deposit limits.

**Market integrity**
- Market creation review for real-money markets: an objective resolution source, no markets on individuals' private lives or on violence, and duplicate checks. The duplicate checks already exist as advisories.
- Independent resolution. On PREDICT, Bet Vault resolution is admin-only, done by the creator or a named resolver, with no oracle. For real money, the resolver should be a separate, accountable party: a team resolution desk, or an oracle-backed resolver for price markets.
- A dispute process with a bond and a review deadline before payouts unlock. Today's 24-hour challenge covers the accuracy record only.
- Insider and conflict rules: the resolver cannot trade the markets they resolve.

**Funds and security**
- An independent audit of Sophia's transaction builder, wallet relay and journal, in addition to PREDICT's program audit.
- Remove the devnet-only instant test wallet from any mainnet build. It refuses non-devnet signing today.
- Remove the team wallet's faucet fallback. Keep the keeper limited to steps PREDICT opens to anyone.
- Incident response: a pause switch for preparing new transactions, monitoring, and on-call.

## Known limits on devnet today

| Area | Current state | Plan |
| --- | --- | --- |
| Data model | All app state is one JSON record locked on every write. Timeouts, short lock waits and a three-connection pool keep it stable for a small group (`lib/database.ts`). | Move hot paths (predictions, transaction intents, activity, rate limits) to normalized tables. `supabase/migrations/001_sophia.sql` already defines them. Migrate reads first, then writes, one collection at a time. |
| Price feeds | Price-reaction rounds settle from Pyth. The configured Pyth endpoint returns HTTP 429, and the public Hermes endpoint now requires authorization. Rounds stay pending rather than settle on a substitute source. | Configure a working Pyth access key, then verify one observation end to end before enabling automatic settlement. |
| Research briefings | Disabled until `OPENAI_API_KEY` is configured. | Optional. |


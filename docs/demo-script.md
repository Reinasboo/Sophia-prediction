# Reviewer walkthrough

A five-minute tour of the live product at **[sophiax402.dev](https://www.sophiax402.dev)**. Everything runs on Solana devnet with test USDC, so you can sign real transactions without spending anything.

## The idea in one sentence

**Sophia turns one news event into a network of connected prediction markets, and lets friends bet on them from the chats they already use, on PREDICT's pm-AMM.**

## 1. Discover (30 seconds)

Open the home page.

- **The spotlight:** one event network at a time, for example the Fed's December decision. Its connected markets are grouped as *Who responds?*, *What moves?* and *What happens together?* The spotlight moves to the next network every five minutes, and the dots switch it by hand.
- **Market cards:** each card's art is drawn from that market's own data. Its state label (Needs a USDC pool, Funding open, Trading, Resolved) always matches the chain.

## 2. One market, and its network (60 seconds)

Open the Fed market.

- **Market tab:** the question, rules, deadline, who's in, and the USDC panel with live pool activity.
- **Network tab:** the event at the centre and its action, consequence and combination markets around it. Each market has its own pool.
- **Relationships:** open one to see its type, direction, window, evidence and *what would prove it wrong*. Members support or challenge it, and the history is kept.
- **Combinations:** open "The Fed cuts and bitcoin holds above $48,000". It names its source markets, the required outcomes, `ALL` and a window. It resolves only when every source has resolved as required.

A connection is a stated thesis, not proof of causation, and no pool is shared.

## 3. Take a side (90 seconds)

On a market with funding open:

1. **Connect a wallet.** Use Phantom or Solflare, or choose **Instant test wallet**, which is created in your browser with a key that never leaves it.
2. **Get test funds.** One tap adds devnet USDC and SOL for fees.
3. **Pick YES or NO,** set an amount and write your reasoning. The forecast is recorded with a hash and timestamp, and later updates never rewrite it.
4. **Review and approve.** Sophia shows a plain summary of the exact, already simulated transaction, and you approve it in the wallet.
5. **Check the result.** The commitment appears in the pool, in the activity list, under **My markets → Your positions**, and on Solana Explorer.

After funding closes, the creator (or the keeper, for the team's markets) launches trading on the pm-AMM. Anyone can then buy and sell YES and NO before the deadline.

## 4. Bets in the chat (60 seconds)

Add [@Sophiapredbot](https://t.me/Sophiapredbot) to a Telegram group, or use the Discord app, then:

```
/bet Will Arsenal beat Chelsea on Saturday? | 3d
```

Sophia posts a card with **Join and pick a side**. Friends open it inside Telegram, connect Phantom or Solflare through the encrypted deep link (or use the instant test wallet), and back a side. The card redraws in place with who is in and how much.

## 5. Honest numbers (30 seconds)

Open **[/traction](https://www.sophiax402.dev/traction)**. It counts real people separately from the team's own test wallets, and counts volume only from confirmed, funded activity. The figures are also available as JSON at `/api/traction`.

## What to look for

- All four market dimensions are clear without explanation.
- Every market shows its own pool and real state; nothing unfunded looks tradable.
- Every financial step is a reviewed transaction in the participant's own wallet.
- A failure (no SOL for fees, a closed window, a declined signature) is explained in plain language and nothing is signed.
- The layout works at phone width and inside Telegram.

## Videos

- [Pitch (2:21)](../production/sophia-film/deliverables/sophia-pitch.mp4)
- [Technical walkthrough (3:46)](../production/sophia-film/deliverables/sophia-tech.mp4)

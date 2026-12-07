# Sophia demo film: production brief

## The assignment

Make a 2 minute 20 second product demo for the Solana "Perps and Prediction Markets" hackathon. It is submitted as the pitch video, which has a 3-minute limit. Judges watch dozens of these, often muted at first and often on a laptop. In the first ten seconds they decide whether this is a real product.

**The one thing they must leave with:** Sophia turns one news event into a set of connected prediction markets, and friends can bet on them from the chats they already use, on PREDICT's pm-AMM on Solana.

The judges' own question is "could this be a real product that people will actually use?" Every shot answers it with something working, not with a claim.

## Audience and tone

- **Audience:** Solana Foundation judges, PREDICT's team, and wallet and exchange partners. They know prediction markets and AMMs, and know what Telegram and devnet are. They don't need crypto explained, and they dislike hype.
- **Tone:** calm, precise and confident, in the spirit of a good Apple keynote segment or a Linear launch video. No exclamation marks, no "revolutionary", no stock footage, no fake users.
- **Voice:** one narrator. Warm, unhurried British male (ElevenLabs "George", `JBFqnCBsd6RMkjVDRZzb`), a stability of about 0.5 and a speed of about 1.04. Every word earns its place.

## Honesty rules (non-negotiable)

- Show the real product: captures of the live app at sophia-prediction.vercel.app and real renders from its code.
- Anything staged is labelled on screen. The Telegram chat is an illustration built around Sophia's real bet card, and is marked "Illustrative chat".
- Never imply users, volume or traction. The proof claim is limited to what is verifiable: 26 market pools opened on Solana devnet through Sophia's transaction flow, with Explorer evidence on screen.
- Devnet and test USDC are named once, plainly.

## Visual system (match the product exactly)

| Token | Value |
| --- | --- |
| Background | Graphite `#111113` |
| Text | Paper `#F1EFE9` |
| Secondary text | Slate `#A2A1A9` |
| Decision and accent | Signal coral `#FF8B70`, used for one element per shot at most |
| Live state | Sage `#A9C9B1` |
| Display type | Manrope 600, tight tracking (−0.03em), sentence case |
| Captions and labels | DM Sans 400 |
| Texture | The brand's diagonal sightlines at 8–12% opacity |

- **Frame:** 1920×1080, 30 fps, H.264, safe margins of 96 px.
- **Captions:** burned in, bottom-left, two lines at most, 34 px DM Sans on a 70% graphite plate. Judges often start muted.
- **UI captures:** shown inside a floating device frame (12 px radius, 1 px hairline, soft shadow) on graphite, never full-bleed. Camera moves are slow push-ins of 3–6%, with cubic-bezier(0.22, 0.7, 0.15, 1) easing.
- **Callouts:** a thin coral ring and a short sentence-case label, e.g. "Its place in the network". At most one callout on screen at a time.
- **Motion:** one considered movement per shot. No spins, bounces, glitches, particles or whip pans. Transitions are 12-frame cross-dissolves or a hairline wipe in the direction of reading.
- **Music:** a restrained, slowly evolving bed, ducked 12 dB under narration. It rises only on the title and the close.

## Structure and shot list

| # | Time | Beat | Picture | Narration (≈ characters) |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:07 | Hook | Black. The line "One headline is never one question." types in, then the brand sightlines draw across. | 36 |
| 2 | 0:07–0:20 | Problem | A tariff headline card. Five questions branch out of it and drift to separate, disconnected tiles. | 165 |
| 3 | 0:20–0:38 | The product | Live Discover page. A push-in on the spotlight: the event, its orbit illustration and the tree of connected markets. The spotlight dots advance. | 150 |
| 4 | 0:38–0:56 | Depth | A market page with evidence, then the network map. A callout on a relationship's "What would prove this wrong". | 175 |
| 5 | 0:56–1:06 | Combinations | A combination card. Its two source markets highlight in turn, and "Both must happen" lands. | 110 |
| 6 | 1:06–1:30 | Bets in chat | Illustrative Telegram chat: a friend types `/bet Will Arsenal beat Bournemouth? \| 3d`. Sophia's real card appears empty, then redraws funded (YES 25 USDC, NO 12.50 USDC). | 195 |
| 7 | 1:30–1:46 | Wallets in Telegram | Mobile frame: wallet picker, then "Open Phantom", then the approval sheet. Desktop variant: the QR sheet. | 180 |
| 8 | 1:46–2:04 | Under the hood | A diagram card: Bet Vault funding, then pm-AMM trading, then settlement. A callout on the liquidity line `L_eff = L0·√(T−t)`. | 170 |
| 9 | 2:04–2:14 | Proof | Solana Explorer page for a real Sophia pool on devnet, then a grid of 26 market cards with "26 pools opened on Solana devnet" over it. | 130 |
| 10 | 2:14–2:20 | Close | Logo. "One event. Multiple connected markets." sophiax402.dev. Built on Solana, powered by PREDICT. | 48 |

## Deliverables

1. `out/sophia-demo.mp4`: 1920×1080, 30 fps, H.264 at CRF 18, AAC 48 kHz, loudness −16 LUFS integrated, with burned-in captions.
2. `out/sophia-demo.srt`: the same captions as a sidecar file.
3. A contact sheet of one frame per shot, for review.

## Review checklist

- The product is visibly working within 20 seconds.
- Every number on screen is real and traceable.
- The staged chat is labelled.
- The narration and captions match word for word.
- Nothing extends past the 3-minute limit.
- The colours and type match the live app.

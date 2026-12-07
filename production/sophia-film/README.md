# Sophia — One event. Multiple connected markets.

An original product film with a 1920×1080, 30 fps Remotion master, ElevenLabs narration, a procedural stereo score, real Sophia interface captures and explicitly designed conversation reenactments. No generative video or synthetic product confirmations are used.

## Reproduce

```powershell
npm install
node scripts/prepare.mjs
powershell -NoProfile -File scripts/narrate.ps1
node scripts/sound.mjs
node scripts/pitch.mjs
powershell -NoProfile -File scripts/narrate-pitch.ps1
node scripts/proof.mjs
npm run studio
npm run render
npm run render:wide
npm run render:agents
npm run render:proof
npm run finish
```

The narration CLI uses the user's existing ElevenLabs OAuth credentials. No credentials are copied into this project. Narration generation consumes the user's ElevenLabs allowance; existing takes are reused rather than regenerated. `src/full-story.json` contains the timed master; `audio-timing.json` records measured take lengths. Original font licenses are included in `public/fonts`. The source archive includes the audio takes and score, so rendering it does not require new generation.

Captures are already included. To refresh them, start `node scripts/local-app.mjs` in a second terminal, then run `node scripts/capture-local.mjs`. This uses an isolated local demonstration workspace and real application services, without making up financial activity. `scripts/capture.mjs` is the separate live public capture option. The public transaction receipt is reread by `scripts/proof.mjs`.

## Creative direction

Graphite and warm ivory alternate with the product's coral accent. Manrope supplies editorial titles and DM Sans supplies conversation copy. Precision connecting paths establish the event network. A single coral aperture connects chapters. Interface panels use restrained perspective and controlled reframing. Telegram and Discord sequences use authored conversations with Maya and Jules; these are reenactments, not evidence of organic user activity. The mobile panel is a real Sophia capture.

Motion uses cubic-bezier (0.22, 0.7, 0.15, 1), 28-frame title reveals, 12-frame aperture transitions, and low-amplitude perspective drift. No bounce, random particle field, stars or sparkle glyphs. All financial imagery is drawn from real product states; no fabricated balances, user counts, prices, signatures, settlement or confirmation are added.

## Product positioning and research

Sophia's wedge is an event-level reasoning and trading workspace: four dimensions, explicit evidence and invalidation for relationships, original conviction history, network-scoped wallet exposure, independent strategy legs, and catalyst monitoring. Combination markets alone are not claimed as unique. Polymarket documents event grouping and negative risk; Kalshi documents multivariate combination events; MetaDAO uses decision markets for governance. The film makes Sophia's positive product case rather than asserting competitors lack these mechanisms.

Primary references reviewed December 4, 2026:

- https://docs.polymarket.com/ — events, outcome tokens, order books, negative risk and combos.
- https://docs.kalshi.com/api-reference/events/get-multivariate-events — combination events and selected legs.
- https://metadao.fi/docs — decision markets and market-driven governance.
- https://predict-pm-amm.dev/ — outcome-token AMM, dynamic liquidity, USDC, crowd-funded vaults, SDK and settlement.
- https://hackathons.solana.com/how-it-works — three-minute pitch guidance.
- https://hackathons.solana.com/hackathons/perps-and-prediction-markets — pm-AMM integration and judging priorities.

## Finishing

H.264 MP4, 1080p, 30 fps, CRF 18. Voice is foreground, with a restrained stereo bed. The score is written directly as 44.1 kHz stereo PCM from original synthesis. Narration takes have measured lengths plus safety tails. Subtitles are supplied separately. Review a contact sheet and the final audio/video file before publication.

The project demonstrates implemented flows and capabilities. It does not manufacture production traction or imply that illustrative conversations are recorded customer interactions. Native Telegram/Discord footage can replace reenactments without changing the narration.

## Hackathon demo film (December 7, 2026)

`deliverables/sophia-demo.mp4` is a 1:45 demo made to the brief in [DEMO-BRIEF.md](DEMO-BRIEF.md): 1920×1080, 30 fps, H.264, AAC at 48 kHz, mastered to −16 LUFS, with burned-in captions and a sidecar `deliverables/sophia-demo.srt`. Product shots are captures of the live app and renders from its code. The Telegram chat is an illustration around Sophia's real bet card, and it is labelled as one in the film.

Reproduce it:

```powershell
npm install
node scripts/demo-prepare.mjs        # timeline from the narration takes, captions, original score
npx remotion render src/demo-root.tsx SophiaDemo out/sophia-demo-raw.mp4 --codec h264 --crf 18
```

The narration takes in `public/demo/audio/` were made with the ElevenLabs CLI (voice `JBFqnCBsd6RMkjVDRZzb`, `eleven_turbo_v2_5`). They are reused, so rendering does not spend any ElevenLabs credits. Refresh the captures with `scripts/demo-capture.mjs` and `scripts/demo-capture-grid.mjs`.

# Sophia production book

## Narrative

The organizing idea is the event. A headline opens multiple questions; Sophia keeps those questions, their evidence, the group's original forecasts and its connected positions in one workspace. The film expands that idea through four market dimensions, original and imported questions, forecast history, evidence, strategy, consequences, group competition, messaging platforms and Solana infrastructure. It closes on the same event network introduced in the opening.

The full film has 15 chapters. The submission edit retains those chapters and uses a separate concise narration rather than accelerating the full voice track. Exact chapter timing is in `STORYBOARD.md` and the delivered pitch timing file.

## Visual system

| Element | Specification |
| --- | --- |
| Canvas | 1920 × 1080, 30 fps, 16:9 |
| Graphite | #171719 |
| Warm ivory | #E8E3D7 |
| Sophia coral | #FF8B70 |
| Typography | Manrope editorial titles; DM Sans supporting copy |
| Margins | 68–90 px outside the primary composition |
| Lighting | Restrained copper edge illumination and soft depth shadows |
| Network | Four authored nodes connected by drawn vector paths |
| Signature transition | 12-frame coral aperture |
| Easing | Cubic bezier (0.22, 0.7, 0.15, 1) |
| Titles | Masked 28-frame reveals with a 9-frame line stagger |
| Product view | Controlled crop, low-amplitude perspective, gradual reframe |
| Wide chapters | Path, evidence and strategies use a larger product canvas |

The depth is built from original SVG and CSS perspective composition. A separate Three.js environment is not needed for the chosen visual language. There are no generated video clips, stock device mockups, random particle fields or sparkle symbols.

## Asset and capture register

| Asset | Source and treatment |
| --- | --- |
| Discover | Real deployed Sophia workspace, browser chrome excluded |
| Event network | Real application in an isolated demonstration workspace |
| Paths and evidence | Actual records created through the application's validated services |
| Strategy and catalysts | Actual saved records, with independent allocations and sources |
| Mobile workspace | Real responsive Sophia interface |
| Telegram conversation | Authored conversation reenactment with supported command and Mini App workflow |
| Discord conversation | Authored conversation reenactment with Activity workflow |
| Public Solana receipt | Confirmed transaction reread from devnet; exact signature and slot retained |
| Agent interface | Authored visualization of real public API routes and permission boundaries |
| Logo | Sophia's existing vector asset |
| Narration | ElevenLabs George voice, multilingual v2, 1.03 speed |
| Score and sound effects | Original procedural stereo synthesis |

The capture workspace contains no fabricated trading activity, balances, settlements or provider results. Public receipt evidence is in `src/proof.json`; capture provenance is in `capture-notes.json` and `evidence.json`.

## Capture checklist

- Use a consistent 1680 × 1050 desktop viewport and a 430 × 932 mobile viewport.
- Retain product hierarchy, actual rules and real state labels.
- Exclude browser chrome, development tools, credentials and unrelated windows.
- Enter the relevant tab and frame its actual content.
- Confirm that loading, error or authentication screens have not replaced the intended shot.
- Preserve exact financial evidence; never create a substitute confirmation.
- Inspect the rendered frame after compositing, not only the source capture.

## Sound and finishing

Narration is the foreground. The stereo score uses a four-chord low-frequency harmonic bed and a restrained pulse. Thirty-two authored sound events mark transitions, network construction, chat arrivals and verification. All effects are generated from original synthesis, with bounded envelopes rather than stock whooshes.

Each voice take has measured duration and an explicit safety tail. The final master reconstructs the narration timeline at the exact chapter offsets, adds the score beneath it, and targets -16 LUFS with a -1.5 dB true-peak ceiling. The delivery audio is 48 kHz AAC at 256 kbps. H.264 video uses CRF 18 and yuv420p, with fast-start metadata. English captions are aligned to the recorded voice and delivered as both switchable MP4 subtitles and SRT files.

`scripts/master.mjs` assembles the wide feature shots and technical inserts into the main render. `scripts/finish.mjs` produces the submission edit using the same visual sequences and its separate voice takes. `scripts/qa.mjs` decodes the final files and records duration, stream information, audio peaks and black-frame detection. `scripts/final-contact.mjs` extracts an actual decoded frame from every chapter for visual review.

## Delivery checks

- Both final videos decode successfully and contain video, audio and English captions.
- The submission film remains below three minutes.
- Narration fits within every chapter.
- Title and chat compositions remain legible at full resolution.
- No production-error capture remains in the final assembly.
- No private reasoning, secrets or invented chain proof is exposed.
- Captions match the recorded speech and use readable line lengths.
- No accidental black interval or clipped output peak is accepted.
- The source archive includes code, fonts and licenses, capture assets, narration and score.

Measured delivery results are saved in `out/QA.json` after export.

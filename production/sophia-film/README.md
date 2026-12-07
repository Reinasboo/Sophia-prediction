# Sophia submission films

The two videos submitted with Sophia, and the source that builds them.

| Film | Length | File |
| --- | --- | --- |
| Pitch | 2:21 | [deliverables/sophia-pitch.mp4](deliverables/sophia-pitch.mp4) (captions: `sophia-pitch.srt`) |
| Technical walkthrough | 3:46 | [deliverables/sophia-tech.mp4](deliverables/sophia-tech.mp4) (captions: `sophia-tech.srt`) |

Both are 1920×1080 at 30 fps, mastered to −16 LUFS, with burned-in captions.

## What is in them

Every product image is a capture of the live app at [sophiax402.dev](https://www.sophiax402.dev). Code panels are excerpts of the committed source. Test names come from the real test files. The narration is ElevenLabs, and the score is generated in code.

Anything staged is labelled on screen:

- the group chat ("Illustrative chat"), built around Sophia's real bet card
- the sealed-history entries
- the shape of the LP loss chart

The films show no user, volume or fee figures. The traction page appears with its live figures blurred, to explain the method.

The direction, the honesty rules and the full scene list are in [FILMS-BRIEF.md](FILMS-BRIEF.md).

## Rebuild

Requires Node.js 24, plus an ElevenLabs CLI login for narration.

```sh
npm install
npm run voice            # narration, one file per scene
npm run prepare:films    # timing, captions and score from the narration
npm run stills           # review frames in out/stills-*
npm run render           # both films into deliverables/
```

`npm run studio` opens both compositions (`SophiaPitch`, `SophiaTech`) in Remotion Studio.

## Layout

- `src/films/kit.tsx`: the shared motion kit (3D capture panes, the market constellation, flow diagrams, code panels, captions)
- `src/films/pitch.tsx`, `src/films/tech.tsx`: the two films, one component per scene
- `src/films/*-story.json`: narration scripts; `*-timing.json` is generated from them
- `scripts/`: capture, narration, timing and score, stills, and render
- `public/`: captures, narration audio, fonts (OFL) and the logo

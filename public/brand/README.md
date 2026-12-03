# Sophia brand kit / version 1.0

**Conviction, on record.** The collective forecasting arena.

The split S holds two perspectives inside one continuous form. Its rising sightline carries into the graphic pattern and the clipped i-dot of the wordmark. The master lockup has custom optical spacing and no terminal period.

- `logos/`: four transparent lockups (SVG and large PNG), plus separate symbol and wordmark exports in signal, ink and paper.
- `icons/`: 1024px app master, 16/32/48/180/192/512px PNGs, SVG favicon and multi-size ICO. App masters use square backgrounds; operating systems apply their own masks.
- `social/`: avatar 1024×1024, cover 1500×500, Open Graph 1200×630 and square announcement 1080×1080. SVG masters retain editable copy; PNGs are ready to publish. Check the destination platform's crop before posting.
- `patterns/`: the rising sightline graphic in SVG and PNG.
- `guidelines/`: six-page PDF, editable HTML guide, brand board in PNG and HTML.
- `fonts/`: Manrope and DM Sans variable fonts, with their SIL Open Font Licenses.
- `brand-tokens.json`: portable color, typography and usage values.
- `site.webmanifest`: app icon and theme configuration.

Keep clear space equal to at least one quarter of the symbol height around the artwork. Minimum screen size: symbol 16px, complete lockup 120px. Use ink or signal ink on paper, and paper or signal on graphite. The SVG logo outlines do not need fonts installed. Social SVG copy uses the supplied fonts; install those for faithful editing, or use the PNG export.

The symbol geometry and sightline were developed for Sophia. The wordmark derives from Manrope 600 with adjusted spacing and a modified i-dot; the included OFL attribution applies to the font source. Keep the vector masters intact and do not recreate the wordmark with typed text.

Repository regeneration: `npm run brand:assets` and `npm run brand:guide`. The canonical geometry is in `lib/brand.ts`. To rebuild wordmark outlines after a deliberate type change, install FontTools with `python -m pip install --target .tools/brand fonttools`, then run `python scripts/build-wordmark.py`. Review every logo/export after changing geometry. The scripts use the project's installed Playwright Chromium renderer.

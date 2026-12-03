import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import {
  BRAND,
  SYMBOL_PATH,
  SIGHTLINE_PATH,
  WORDMARK_PATH,
  LOGO_VIEWBOX,
} from "../lib/brand";

const root = "public/brand";
for (const dir of ["logos", "icons", "social", "patterns", "guidelines"])
  mkdirSync(join(root, dir), { recursive: true });
const { graphite, paper, signal, slate } = BRAND.colors;
const files: {
  path: string;
  svg: string;
  width: number;
  height: number;
  png?: boolean;
}[] = [];
const symbol = (color: string = signal, id: string = "symbol") =>
  `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="72" height="72"><rect width="72" height="72" fill="white"/><path d="${SIGHTLINE_PATH}" fill="black"/></mask></defs><g transform="translate(3 -1)" mask="url(#${id})"><path d="${SYMBOL_PATH}" fill="${color}"/></g>`;
export const lockup = (word: string = paper, mark: string = signal) =>
  `<g transform="translate(0 8)">${symbol(mark)}</g><path d="${WORDMARK_PATH}" transform="translate(88 12)" fill="${word}"/>`;
function svg(viewBox: string, content: string, title: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${title}"><title>${title}</title>${content}</svg>`;
}
function asset(
  path: string,
  content: string,
  width: number,
  height: number,
  png = true,
) {
  files.push({ path, svg: content, width, height, png });
  writeFileSync(join(root, path + ".svg"), content);
}
for (const [name, word, mark] of [
  ["on-dark", paper, signal],
  ["on-light", graphite, "#B63F28"],
  ["mono-ink", graphite, graphite],
  ["mono-paper", paper, paper],
] as const) {
  asset(
    `logos/sophia-${name}`,
    svg(LOGO_VIEWBOX, lockup(word, mark), "Sophia"),
    1184,
    352,
  );
}
for (const [name, color] of [
  ["signal", signal],
  ["ink", graphite],
  ["paper", paper],
] as const) {
  asset(
    `logos/sophia-symbol-${name}`,
    svg("0 0 72 72", symbol(color), "Sophia symbol"),
    1024,
    1024,
  );
  asset(
    `logos/sophia-wordmark-${name}`,
    svg(
      "0 0 194 64",
      `<path d="${WORDMARK_PATH}" fill="${color}"/>`,
      "Sophia wordmark",
    ),
    1164,
    384,
  );
}
const icon = svg(
  "0 0 1024 1024",
  `<rect width="1024" height="1024" fill="${graphite}"/><g transform="translate(152 152) scale(10)">${symbol()}</g>`,
  "Sophia app icon",
);
asset("icons/sophia-app-icon", icon, 1024, 1024);
const avatar = svg(
  "0 0 1024 1024",
  `<rect width="1024" height="1024" fill="${signal}"/><g transform="translate(152 152) scale(10)">${symbol(graphite)}</g>`,
  "Sophia social avatar",
);
asset("social/sophia-avatar", avatar, 1024, 1024);
const sightlines = (width: number, height: number) =>
  Array.from(
    { length: 9 },
    (_, i) =>
      `<path d="M${width * 0.5 + i * 48} ${height + 120} ${width + 160 + i * 48} -120" stroke="${slate}" stroke-width="1" opacity=".25"/>`,
  ).join("");
asset(
  "patterns/sophia-sightlines",
  svg(
    "0 0 1200 800",
    `<rect width="1200" height="800" fill="${graphite}"/>${sightlines(1200, 800)}`,
    "Sophia sightline pattern",
  ),
  1200,
  800,
);
const social = (width: number, height: number, compact = false) =>
  svg(
    `0 0 ${width} ${height}`,
    `<rect width="${width}" height="${height}" fill="${graphite}"/>${sightlines(width, height)}<g transform="translate(${width - 370} ${compact ? 80 : 190}) scale(3.2)">${symbol(signal, "large")}</g><g transform="translate(64 42) scale(.73)">${lockup()}</g><text x="64" y="${compact ? 210 : 275}" fill="${paper}" font-family="Manrope,Arial,sans-serif" font-size="${compact ? 64 : 76}" font-weight="450" letter-spacing="-3">Conviction,</text><text x="64" y="${compact ? 282 : 363}" fill="${signal}" font-family="Manrope,Arial,sans-serif" font-size="${compact ? 64 : 76}" font-weight="450" letter-spacing="-3">on record.</text><path d="M64 ${height - 110}H${width - 64}" stroke="#3D3B42"/><text x="64" y="${height - 65}" fill="${paper}" font-family="DM Sans,Arial,sans-serif" font-size="16">The collective forecasting arena.</text><text x="${width - 64}" y="${height - 65}" text-anchor="end" fill="${slate}" font-family="DM Sans,Arial,sans-serif" font-size="11" letter-spacing="2">INDEPENDENT MINDS. SHARED PERSPECTIVE.</text>`,
    "Sophia — Conviction, on record.",
  );
asset("social/sophia-open-graph", social(1200, 630), 1200, 630);
asset("social/sophia-cover", social(1500, 500, true), 1500, 500);
asset(
  "social/sophia-square",
  svg(
    "0 0 1080 1080",
    `<rect width="1080" height="1080" fill="${paper}"/><g transform="translate(64 48) scale(.8)">${lockup(graphite, "#B63F28")}</g><path d="M64 160H1016" stroke="#C8C2B8"/><text x="64" y="310" fill="${graphite}" font-family="Manrope,Arial,sans-serif" font-size="82" font-weight="450" letter-spacing="-3">Conviction,</text><text x="64" y="406" fill="#B63F28" font-family="Manrope,Arial,sans-serif" font-size="82" font-weight="450" letter-spacing="-3">on record.</text><g transform="translate(600 500) scale(5)">${symbol(graphite)}</g><text x="64" y="962" fill="${graphite}" font-family="DM Sans,Arial,sans-serif" font-size="22">A shared question.</text><text x="64" y="996" fill="#6A626B" font-family="DM Sans,Arial,sans-serif" font-size="22">An independent point of view.</text>`,
    "Sophia social announcement",
  ),
  1080,
  1080,
);
const favicon = svg(
  "0 0 72 72",
  `<rect width="72" height="72" rx="16" fill="${graphite}"/><g transform="translate(8 8) scale(.78)">${symbol()}</g>`,
  "Sophia",
);
writeFileSync("app/icon.svg", favicon);
writeFileSync(join(root, "icons/sophia-favicon.svg"), favicon);
writeFileSync(
  join(root, "brand-tokens.json"),
  JSON.stringify(
    {
      brand: BRAND.name,
      tagline: BRAND.tagline,
      descriptor: BRAND.descriptor,
      colors: BRAND.colors,
      typography: {
        display: "Manrope",
        body: "DM Sans",
        wordmark: "Custom outlined Manrope 600; clipped i-dot; optical spacing",
      },
      clearSpace: "At least 1/4 of the symbol height on each side",
      minimumSizes: { symbol: 16, lockup: 120 },
      version: "1.0",
    },
    null,
    2,
  ),
);
writeFileSync(
  join(root, "site.webmanifest"),
  JSON.stringify(
    {
      name: "Sophia",
      short_name: "Sophia",
      description: BRAND.descriptor,
      start_url: "/",
      display: "standalone",
      background_color: graphite,
      theme_color: graphite,
      icons: [
        {
          src: "/brand/icons/sophia-icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/brand/icons/sophia-icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/brand/icons/sophia-icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    null,
    2,
  ),
);
const fontCss = `@font-face{font-family:Manrope;src:url(data:font/ttf;base64,${readFileSync("public/fonts/manrope.ttf").toString("base64")}) format('truetype');font-weight:200 800}@font-face{font-family:'DM Sans';src:url(data:font/ttf;base64,${readFileSync("public/fonts/dm-sans.ttf").toString("base64")}) format('truetype');font-weight:100 1000}`;
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  async function render(
    content: string,
    width: number,
    height: number,
    path: string,
  ) {
    await page.setViewportSize({ width, height });
    await page.setContent(
      `<style>${fontCss}html,body{margin:0;background:transparent}svg{display:block;width:100%;height:100%}</style>${content}`,
    );
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path,
      omitBackground: true,
      animations: "disabled",
    });
  }
  for (const file of files)
    if (file.png)
      await render(
        file.svg,
        file.width,
        file.height,
        join(root, file.path + ".png"),
      );
  for (const size of [16, 32, 48, 180, 192, 512])
    await render(
      size <= 48 ? favicon : icon,
      size,
      size,
      join(root, `icons/sophia-icon-${size}.png`),
    );
  const sizes = [16, 32, 48],
    pngs = sizes.map((size) =>
      readFileSync(join(root, `icons/sophia-icon-${size}.png`)),
    ),
    header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((size, i) => {
    const entry = 6 + i * 16;
    header[entry] = size;
    header[entry + 1] = size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(pngs[i].length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += pngs[i].length;
  });
  writeFileSync("app/favicon.ico", Buffer.concat([header, ...pngs]));
  writeFileSync(
    "app/apple-icon.png",
    readFileSync(join(root, "icons/sophia-icon-180.png")),
  );
} finally {
  await browser.close();
}
console.log(
  `Built ${files.length} vector masters, transparent PNG exports, app icons, social assets, favicon and brand tokens.`,
);

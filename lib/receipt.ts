import { SYMBOL_PATH, SIGHTLINE_PATH, WORDMARK_PATH } from "./brand";
import type { Arena, Prediction } from "./domain";
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[char]!,
  );
function wrap(value: string, max = 48) {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/)) {
    if ((line + " " + word).trim().length > max) {
      lines.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}
export function receiptSvg(
  arena: Arena,
  prediction: Prediction | undefined,
  name: string,
) {
  const question = wrap(arena.title);
  const subtitle = arena.sample
    ? "ILLUSTRATIVE ARENA · NO LIVE MARKET IMPLIED"
    : "ORIGINAL CONVICTION · PERMANENT RECORD";
  const logo = `<defs><mask id="receipt-symbol" maskUnits="userSpaceOnUse" x="0" y="0" width="72" height="72"><rect width="72" height="72" fill="white"/><path d="${SIGHTLINE_PATH}" fill="black"/></mask></defs><g transform="translate(0 8)"><g transform="translate(3 -1)" mask="url(#receipt-symbol)"><path d="${SYMBOL_PATH}" fill="#FF8B70"/></g></g><path d="${WORDMARK_PATH}" transform="translate(88 12)" fill="#F1EFE9"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><title>Sophia original prediction receipt</title><rect width="1200" height="630" fill="#111113"/><g opacity=".3">${Array.from({ length: 8 }, (_, i) => `<path d="M${880 + i * 42} 630 ${1200 + i * 42} 0" stroke="#A2A1A9" stroke-width="1"/>`).join("")}</g><g transform="translate(48 32) scale(.78)">${logo}</g><text x="48" y="147" fill="#B8AFBF" font-family="Arial,sans-serif" font-size="12" letter-spacing="2">${subtitle}</text>${question.map((line, i) => `<text x="48" y="${211 + i * 54}" fill="#F1EFE9" font-family="Arial,sans-serif" font-weight="500" font-size="41" letter-spacing="-1">${escape(line)}</text>`).join("")}<path d="M48 385h1104" stroke="#3D3B42"/><text x="48" y="424" fill="#B8AFBF" font-family="Arial,sans-serif" font-size="12" letter-spacing="1.5">MY ORIGINAL CALL</text><text x="48" y="476" fill="#FF8B70" font-family="Arial,sans-serif" font-size="37">${prediction?.revealed ? `${prediction.revealed.side} &#183; ${prediction.revealed.confidence}%` : "No personal forecast"}</text><text x="440" y="424" fill="#B8AFBF" font-family="Arial,sans-serif" font-size="12" letter-spacing="1.5">EVENT OUTCOME</text><text x="440" y="476" fill="#F1EFE9" font-family="Arial,sans-serif" font-size="37">${arena.resolution?.side || "Pending"}</text><text x="790" y="424" fill="#B8AFBF" font-family="Arial,sans-serif" font-size="12" letter-spacing="1.5">SOPHIA OUTCOME</text><text x="790" y="476" fill="#F1EFE9" font-family="Arial,sans-serif" font-size="37">${arena.sophia?.result || "Pending"}</text><text x="48" y="556" fill="#D6CFD9" font-family="Arial,sans-serif" font-size="16">${escape(name)} &#183; ${escape(arena.group)}</text><text x="48" y="587" fill="#A2A1A9" font-family="monospace" font-size="10">SHA-256: ${prediction?.hash || "No prediction submitted"}</text><text x="1152" y="568" text-anchor="end" fill="#F1EFE9" font-family="Arial,sans-serif" font-size="17">Conviction, on record.</text><text x="1152" y="591" text-anchor="end" fill="#A2A1A9" font-family="Arial,sans-serif" font-size="9" letter-spacing="1.5">THE COLLECTIVE FORECASTING ARENA</text></svg>`;
}
export function downloadReceiptSvg(
  arena: Arena,
  prediction: Prediction | undefined,
  name: string,
) {
  const blob = new Blob([receiptSvg(arena, prediction, name)], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sophia-${arena.id}-receipt.svg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

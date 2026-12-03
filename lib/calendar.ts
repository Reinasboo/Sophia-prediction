import type { Arena } from "./domain";
const escape = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
const stamp = (s: string) =>
  new Date(s)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
// RFC 5545 content lines fold at 75 UTF-8 octets, without splitting a character.
function fold(line: string) {
  const parts: string[] = [];
  let current = "",
    bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      parts.push(current);
      current = " ";
      bytes = 1;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n");
}
export function arenaCalendar(
  arenas: Arena[],
  appUrl: string,
  at = new Date(),
) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sophia//Forecast Deadlines//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Sophia deadlines",
  ];
  for (const a of arenas) {
    if (a.sample || ["VOIDED", "COMPLETED"].includes(a.stage)) continue;
    const deadlines = [
      { kind: "event", title: "Event deadline", time: a.deadline },
    ];
    if (!a.snapshot && !a.resolution)
      deadlines.push({
        kind: "commit",
        title: "Seal your original forecast",
        time: a.commitDeadline,
      });
    if (a.sophia?.status === "OPEN")
      deadlines.push({
        kind: "sophia",
        title: "Sophia consequence forecast closes",
        time: a.sophia.deadline,
      });
    for (const d of deadlines) {
      if (
        !Number.isFinite(Date.parse(d.time)) ||
        Date.parse(d.time) <= at.getTime()
      )
        continue;
      const url = new URL(`/arena/${encodeURIComponent(a.id)}`, appUrl);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${escape(`${a.id}-${d.kind}@sophia`)}`,
        `DTSTAMP:${stamp(at.toISOString())}`,
        `DTSTART:${stamp(d.time)}`,
        `DTEND:${stamp(new Date(Date.parse(d.time) + 60000).toISOString())}`,
        `SUMMARY:${escape(`${d.title}: ${a.title}`)}`,
        `DESCRIPTION:${escape("Check the original Sophia room for the latest deadline and outcome rules. Calendar export is a snapshot. Keep private room titles confidential.")}`,
        `URL:${url.href}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT15M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escape(d.title)}`,
        "END:VALARM",
        "END:VEVENT",
      );
    }
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

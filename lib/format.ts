/**
 * One way to show dates across Sophia: the month spelled out, so "7 Dec" and "Dec 7" can
 * never be confused, in the viewer's own timezone with the zone named.
 */
const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
const dateOnly = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const timeOnly = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});
const valid = (d: Date) => !Number.isNaN(d.getTime());

/** "Dec 9, 2026, 2:00 PM GMT+1" */
export const formatDateTime = (value: string | number | Date) => {
  const d = new Date(value);
  return valid(d) ? dateTime.format(d) : "Unknown time";
};
/** "Dec 9, 2026" */
export const formatDate = (value: string | number | Date) => {
  const d = new Date(value);
  return valid(d) ? dateOnly.format(d) : "Unknown date";
};
/** "2:00 PM GMT+1" */
export const formatTime = (value: string | number | Date) => {
  const d = new Date(value);
  return valid(d) ? timeOnly.format(d) : "Unknown time";
};

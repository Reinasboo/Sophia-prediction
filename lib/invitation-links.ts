export function invitationCode(pathname: string, search: string) {
  const parts = pathname.split("/").filter(Boolean);
  return parts[0] === "invite" && parts[1]
    ? parts[1]
    : new URLSearchParams(search).get("invite");
}
export function invitationUrl(origin: string, code: string) {
  const base = new URL(origin);
  if (!["http:", "https:"].includes(base.protocol))
    throw Error("Invalid invitation origin");
  return new URL(`/invite/${encodeURIComponent(code)}`, base.origin).toString();
}

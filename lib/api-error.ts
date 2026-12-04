import { ZodError } from "zod";
const fields: Record<string, string> = {
  title: "Question",
  description: "Background",
  group: "Group name",
  commitDeadline: "Prediction closing time",
  deadline: "Event deadline",
  yesCondition: "YES rule",
  noCondition: "NO rule",
  resolutionSource: "Result source",
  reason: "Reasoning",
  name: "Display name",
  amount: "USDC amount",
  signature: "Transaction signature",
  url: "Source link",
};
export function apiError(
  error: unknown,
  fallback = "We couldn’t complete that request. Please try again.",
) {
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return `${fields[String(issue.path.at(-1))] || "Request"}: ${issue.message}`;
  }
  if (error && typeof error === "object" && "code" in error) {
    const code = String(error.code);
    console.error(JSON.stringify({ event: "request_failed", code }));
    return code === "28P01" ||
      code === "XX000" ||
      code.startsWith("08") ||
      ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "CONNECT_TIMEOUT"].includes(
        code,
      )
      ? "We’re having trouble connecting. Please try again shortly."
      : fallback;
  }
  return error instanceof Error &&
    !/https?:\/\/|postgres(?:ql)?:\/\/|Bearer\s|api[_-]?key=/i.test(
      error.message,
    )
    ? error.message
    : fallback;
}

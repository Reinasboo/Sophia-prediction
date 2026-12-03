/** USDC uses six decimals. Never derive money amounts with floating point math. */
export function usdcAtomic(value: unknown): string {
  const text = typeof value === "number" ? String(value) : value;
  if (
    typeof text !== "string" ||
    !/^(?:0|[1-9]\d{0,3})(?:\.\d{1,6})?$/.test(text)
  )
    throw Error("Enter a USDC amount with up to six decimal places");
  const [whole, fraction = ""] = text.split(".");
  const amount = BigInt(whole) * 1_000_000n + BigInt(fraction.padEnd(6, "0"));
  if (amount < 1_000_000n || amount > 1_000_000_000n)
    throw Error("Choose an amount between 1 and 1,000 USDC");
  return amount.toString();
}

export function formatUsdc(atomic: string): string {
  const value = BigInt(atomic);
  const fraction = (value % 1_000_000n)
    .toString()
    .padStart(6, "0")
    .replace(/0+$/, "");
  return `${(value / 1_000_000n).toLocaleString("en-US")}${fraction ? `.${fraction}` : ""} USDC`;
}

export function databaseConnectionString(
  env: Record<string, string | undefined> = process.env,
) {
  if (!env.DATABASE_URL) return undefined;
  const url = new URL(env.DATABASE_URL);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw Error("DATABASE_URL must use PostgreSQL");
  if (env.DATABASE_PASSWORD)
    url.password = encodeURIComponent(env.DATABASE_PASSWORD);
  return url.toString();
}

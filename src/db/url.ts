// Finds the Postgres connection string. Vercel names it DATABASE_URL by default,
// but connecting a database with a custom prefix gives names like
// STORAGE_DATABASE_URL, so those are accepted too.
// Keep in sync with scripts/migrate.mjs.
export function findDatabaseUrl(): { name: string; url: string } | null {
  const env = process.env;
  const names = [
    "DATABASE_URL",
    "POSTGRES_URL",
    ...Object.keys(env).filter((k) => /_DATABASE_URL$/.test(k)).sort(),
    ...Object.keys(env).filter((k) => /_POSTGRES_URL$/.test(k)).sort(),
  ];
  for (const name of names) {
    const url = env[name];
    if (url && /^postgres(ql)?:\/\//.test(url)) return { name, url };
  }
  return null;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { runMigrations } = await import("./db/migrate");
  try {
    await runMigrations();
  } catch (error) {
    console.error("[migrate] Could not update the database:", error);
  }
}

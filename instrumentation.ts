// Runs once when the Next.js server starts: fail fast if the configuration is wrong.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./lib/env");
    await import("./lib/env.server");
  }
}

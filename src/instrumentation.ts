export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initAutoRetrieveScheduler } = await import("@/lib/scheduler/auto-retrieve");
    initAutoRetrieveScheduler();
  }
}

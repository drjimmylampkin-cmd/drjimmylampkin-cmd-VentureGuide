// These runtime checks read process.env directly (not the runtimeEnv snapshot)
// so tests and dynamic toggles can mutate config without rebooting the process.
// The env schema in ./env validates these keys at boot.
export function hasDatabaseConfig(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function hasOpenAIConfig(): boolean {
  return Boolean(
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
  );
}

export async function runStartupTask(taskName: string, task: () => Promise<void>): Promise<void> {
  if (!hasDatabaseConfig()) {
    console.warn(`[startup] Skipping ${taskName}: DATABASE_URL is not configured.`);
    return;
  }

  try {
    await task();
    console.log(`[startup] ${taskName} completed.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[startup] ${taskName} skipped: ${message}`);
  }
}

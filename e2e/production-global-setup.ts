import { spawn, type ChildProcess } from "node:child_process";

/**
 * Deployments run the web process alongside standalone workers. The suite needs
 * both: verification email goes out through the transactional outbox, and async
 * workflow runs are executed by the durable-job worker. Running the real
 * workers keeps the run honest — a broken worker fails the suite instead of
 * silently leaving accounts unverified or jobs queued forever.
 */
export default function globalSetup(): () => void {
  if (process.env.E2E_BASE_URL) return () => {};

  const start = (entrypoint: string, env: NodeJS.ProcessEnv): ChildProcess =>
    spawn(process.execPath, [entrypoint], {
      stdio: "inherit",
      env: { ...process.env, NODE_ENV: "production", ...env },
    });

  const workers = [
    start("dist/worker-outbox.cjs", { WORKER_HEALTH_PORT: "9101" }),
    start("dist/worker.cjs", {
      WORKER_HEALTH_PORT: "9102",
      WORKER_POLL_INTERVAL_MS: "1000",
    }),
  ];

  return () => {
    for (const worker of workers) worker.kill();
  };
}

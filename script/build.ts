import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { readFile, rm } from "fs/promises";

// Server dependencies bundled to reduce runtime filesystem lookups and ensure
// production images do not depend on development-only TypeScript executors.
const allowlist = [
  "@google/generative-ai",
  "axios",
  "connect-pg-simple",
  "cors",
  "date-fns",
  "drizzle-orm",
  "drizzle-zod",
  "express",
  "express-rate-limit",
  "express-session",
  "jsonwebtoken",
  "memorystore",
  "multer",
  "nanoid",
  "nodemailer",
  "openai",
  "passport",
  "passport-local",
  "pg",
  "stripe",
  "uuid",
  "ws",
  "xlsx",
  "zod",
  "zod-validation-error",
];

async function buildAll() {
  await rm("dist", { recursive: true, force: true });

  console.log("building client...");
  await viteBuild();

  console.log("building server, workers, and operational entrypoints...");
  const pkg = JSON.parse(await readFile("package.json", "utf-8"));
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = allDeps.filter((dep) => !allowlist.includes(dep));

  await esbuild({
    entryPoints: {
      index: "server/index.ts",
      worker: "server/workers/index.ts",
      "worker-ai": "server/workers/ai-worker.ts",
      "worker-actions": "server/workers/action-rollup-worker.ts",
      "worker-outbox": "server/workers/outbox-worker.ts",
      "worker-stripe-reconciliation":
        "server/workers/stripe-reconciliation-worker.ts",
      migrate: "scripts/run-production-migrations.ts",
      "migration-preflight": "scripts/migration-preflight.ts",
      "repair-migration-history": "scripts/repair-migration-history.ts",
      "bootstrap-admin": "scripts/bootstrap-admin.ts",
      "provision-deployment-smoke": "scripts/provision-deployment-smoke.ts",
    },
    platform: "node",
    bundle: true,
    format: "cjs",
    outdir: "dist",
    entryNames: "[name]",
    outExtension: { ".js": ".cjs" },
    define: {
      "process.env.NODE_ENV": '"production"',
    },
    minify: true,
    external: externals,
    logLevel: "info",
  });
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});

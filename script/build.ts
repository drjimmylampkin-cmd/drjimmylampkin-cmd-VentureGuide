import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { rm, readFile } from "fs/promises";

/**
 * Dependencies to bundle (optimize cold starts)
 */
const BUNDLE_ALLOWLIST = new Set([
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
]);

const DIST_DIR = "dist";
const SERVER_ENTRY = "server/index.ts";
const SERVER_OUTPUT = `${DIST_DIR}/index.cjs`;

/**
 * Clean dist directory
 */
async function cleanDist(): Promise<void> {
  console.log("🧹 Cleaning dist directory...");
  await rm(DIST_DIR, { recursive: true, force: true });
}

/**
 * Build frontend using Vite
 */
async function buildClient(): Promise<void> {
  console.log("⚡ Building client...");
  await viteBuild();
}

/**
 * Get external dependencies (exclude allowlist)
 */
async function getExternalDeps(): Promise<string[]> {
  const pkgRaw = await readFile("package.json", "utf-8");
  const pkg = JSON.parse(pkgRaw);

  const dependencies = Object.keys(pkg.dependencies ?? {});
  const devDependencies = Object.keys(pkg.devDependencies ?? {});

  const allDeps = new Set([...dependencies, ...devDependencies]);

  return [...allDeps].filter((dep) => !BUNDLE_ALLOWLIST.has(dep));
}

/**
 * Build backend using esbuild
 */
async function buildServer(): Promise<void> {
  console.log("🚀 Building server...");

  const externals = await getExternalDeps();

  await esbuild({
    entryPoints: [SERVER_ENTRY],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: SERVER_OUTPUT,
    minify: true,
    sourcemap: true,
    target: ["node18"],
    external: externals,
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
    logLevel: "info",
  });
}

/**
 * Main build pipeline
 */
async function buildAll(): Promise<void> {
  try {
    console.log("🏗️ Starting full build...\n");

    await cleanDist();
    await buildClient();
    await buildServer();

    console.log("\n✅ Build completed successfully!");
  } catch (error) {
    console.error("\n❌ Build failed:");
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

/**
 * Execute build
 */
buildAll();

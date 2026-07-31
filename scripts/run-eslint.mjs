/**
 * ESLint 8 only reads the flat config when ESLINT_USE_FLAT_CONFIG is set, and
 * an inline `VAR=value` prefix in an npm script is not portable (it fails on
 * Windows shells), so the variable is set here instead.
 */
import { spawn } from "node:child_process";

const targets = ["client", "server", "shared", "scripts", "tests", "e2e"];

const child = spawn(
  process.execPath,
  [
    "mobile/node_modules/eslint/bin/eslint.js",
    "--config",
    "mobile/eslint.config.js",
    ...targets,
    ...process.argv.slice(2),
  ],
  {
    stdio: "inherit",
    env: { ...process.env, ESLINT_USE_FLAT_CONFIG: "true" },
  },
);

child.on("exit", (code, signal) => {
  process.exit(signal ? 1 : (code ?? 1));
});

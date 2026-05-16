const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

// Monorepo root — needed so Metro can resolve workspace packages
// (e.g. @ventureguide/shared-ui) that live outside mobile/.
const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);

// Watch the entire workspace so changes in packages/shared-ui hot-reload.
config.watchFolders = [workspaceRoot];

// Force Metro to resolve modules from BOTH the app's node_modules and the
// workspace root's node_modules (where hoisted shared deps live).
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Disable hierarchical lookup so Metro stays in the explicit paths above
// and doesn't accidentally pick up duplicate copies of React.
config.resolver.disableHierarchicalLookup = true;

module.exports = config;

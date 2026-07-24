const tsParser = require("@typescript-eslint/parser");
const tsPlugin = require("@typescript-eslint/eslint-plugin");

function functionName(node) {
  if (node.id && node.id.name) return node.id.name;
  const parent = node.parent;
  if (parent && parent.type === "VariableDeclarator" && parent.id.type === "Identifier") {
    return parent.id.name;
  }
  if (parent && parent.type === "Property" && parent.key.type === "Identifier") {
    return parent.key.name;
  }
  return "";
}

const ventureGuidePlugin = {
  rules: {
    "no-dangerous-code": {
      meta: {
        type: "problem",
        docs: { description: "Block dynamic code execution and shell-enabled child processes." },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            if (node.callee.type === "Identifier" && node.callee.name === "eval") {
              context.report({ node, message: "Do not use eval()." });
            }
            if (
              node.callee.type === "Identifier" &&
              ["setTimeout", "setInterval"].includes(node.callee.name) &&
              node.arguments[0] &&
              node.arguments[0].type === "Literal" &&
              typeof node.arguments[0].value === "string"
            ) {
              context.report({ node, message: "Do not execute string timers." });
            }
            const options = node.arguments[node.arguments.length - 1];
            if (
              options &&
              options.type === "ObjectExpression" &&
              options.properties.some(
                (property) =>
                  property.type === "Property" &&
                  property.key.type === "Identifier" &&
                  property.key.name === "shell" &&
                  property.value.type === "Literal" &&
                  property.value.value === true,
              )
            ) {
              context.report({ node, message: "Do not spawn processes with shell: true." });
            }
          },
          NewExpression(node) {
            if (node.callee.type === "Identifier" && node.callee.name === "Function") {
              context.report({ node, message: "Do not construct functions from strings." });
            }
          },
        };
      },
    },
    "hooks-at-top-level": {
      meta: {
        type: "problem",
        docs: { description: "Require React hooks at the top level of components or custom hooks." },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            if (node.callee.type !== "Identifier" || !/^use[A-Z0-9]/.test(node.callee.name)) return;
            const ancestors = context.getAncestors();
            const functionIndex = [...ancestors]
              .map((ancestor, index) => ({ ancestor, index }))
              .reverse()
              .find(({ ancestor }) =>
                ["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"].includes(
                  ancestor.type,
                ),
              )?.index;
            if (functionIndex === undefined) {
              context.report({ node, message: "React hooks must be called inside a component or custom hook." });
              return;
            }
            const owner = ancestors[functionIndex];
            const ownerName = functionName(owner);
            if (!/^[A-Z]/.test(ownerName) && !/^use[A-Z0-9]/.test(ownerName)) {
              context.report({ node, message: "Hook owner must be a component or custom hook." });
            }
            const controlFlow = ancestors.slice(functionIndex + 1).find((ancestor) =>
              [
                "IfStatement",
                "ConditionalExpression",
                "SwitchStatement",
                "ForStatement",
                "ForInStatement",
                "ForOfStatement",
                "WhileStatement",
                "DoWhileStatement",
                "TryStatement",
              ].includes(ancestor.type),
            );
            if (controlFlow) {
              context.report({ node, message: "React hooks must not be called conditionally or in loops." });
            }
          },
        };
      },
    },
    "import-order": {
      meta: {
        type: "suggestion",
        docs: { description: "Keep import sources ordered within contiguous import groups." },
        schema: [],
      },
      create(context) {
        return {
          Program(node) {
            const imports = node.body.filter((entry) => entry.type === "ImportDeclaration");
            for (let index = 1; index < imports.length; index += 1) {
              const previous = String(imports[index - 1].source.value);
              const current = String(imports[index].source.value);
              if (previous.localeCompare(current) > 0) {
                context.report({
                  node: imports[index],
                  message: `Import '${current}' should sort before '${previous}'.`,
                });
              }
            }
          },
        };
      },
    },
  },
};

module.exports = [
  {
    ignores: [
      "**/node_modules/**",
      "**/android/**",
      "**/ios/**",
      "**/dist/**",
      "**/coverage/**",
      "**/.expo/**",
      "migrations/**",
      "vendor/**",
    ],
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
      ventureguide: ventureGuidePlugin,
    },
    rules: {
      "no-debugger": "error",
      "no-duplicate-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      "ventureguide/no-dangerous-code": "error",
      "ventureguide/hooks-at-top-level": "error",
      "ventureguide/import-order": "warn",
    },
  },
];

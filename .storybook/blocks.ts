/**
 * Stable re-export of Storybook docs blocks.
 *
 * Storybook 8 exported these from `@storybook/blocks`; Storybook 10
 * moved them to `@storybook/addon-docs/blocks`. Story / MDX files that
 * import from this module survive either version without code changes.
 *
 * @example
 *   import { Meta, Source } from "../../../.storybook/blocks";
 */
export * from "@storybook/addon-docs/blocks";

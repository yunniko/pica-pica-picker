// ESLint flat config (D008). Project rules: modules of at most 500 lines, no reaching into another
// object's underscore members, animation frames only through src/view/frames.js, the Mixer only through
// its PickerHost, and strict equality.
import js from "@eslint/js";
import globals from "globals";
import wc from "eslint-plugin-wc";
import playwright from "eslint-plugin-playwright";
import nounsanitized from "eslint-plugin-no-unsanitized";

const NO_FOREIGN_PRIVATE = {
  selector: "MemberExpression[property.name=/^_/]:not([object.type='ThisExpression'])",
  message: "Underscore members are private to their class; go through PickerContext (src/view/context.js) instead. See D009.",
};

export default [
  { ignores: ["node_modules/", "dist/", "test-results/", "playwright-report/", "src/vendor/"] },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: { ecmaVersion: 2022, sourceType: "module", globals: { ...globals.browser } },
    rules: {
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-unused-vars": ["error", { args: "after-used", caughtErrors: "none" }],
    },
  },
  {
    files: ["src/**/*.js"],
    plugins: { wc, "no-unsanitized": nounsanitized },
    rules: {
      ...wc.configs.recommended.rules,
      "max-lines": ["error", { max: 500 }],
      "no-restricted-syntax": ["error", NO_FOREIGN_PRIVATE],
      "no-restricted-globals": [
        "error",
        { name: "requestAnimationFrame", message: "Queue work through ctx.frame() (src/view/frames.js). See D008." },
        { name: "cancelAnimationFrame", message: "Frames are cancelled by src/view/frames.js. See D008." },
      ],
      "no-unsanitized/method": "error",
      "no-unsanitized/property": ["error", { escape: { methods: ["esc", "icon"] } }],
    },
  },
  // The Mixer reaches the picker only through the PickerHost it is mounted with (D014): no picker modules.
  {
    files: ["src/mixer/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^[.][.]/(view/(?!html[.]js$)|core/(?!strings[.]js$)|pica-pica-picker)",
              message: "The Mixer uses only the PickerHost it is mounted with (src/view/context.js). See D014.",
            },
          ],
        },
      ],
    },
  },
  // Data tables, not code.
  { files: ["src/xkcd.js", "src/palettes.js", "src/icons.js"], rules: { "max-lines": "off" } },
  { files: ["src/view/frames.js"], rules: { "no-restricted-globals": "off" } },
  {
    files: ["tests/**/*.mjs", "scripts/**/*.mjs", "*.config.{js,mjs}"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  { files: ["tests/**/*.spec.mjs"], ...playwright.configs["flat/recommended"] },
];

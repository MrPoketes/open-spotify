import { defineConfig } from "oxlint"

// Lint rules are the first line of defence against unreadable code. When a
// reviewer finds the same problem twice, the fix is a rule here (or in
// lint/open-spotify-plugin.ts), not another review comment.
export default defineConfig({
  plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "react", "jsx-a11y", "vitest"],
  jsPlugins: ["./lint/open-spotify-plugin.ts"],
  categories: {
    correctness: "error",
    suspicious: "error",
  },
  ignorePatterns: ["out/**", "dist/**", "release/**", "src/renderer/routeTree.gen.ts"],
  rules: {
    // Small units are easier to read and review than large ones.
    "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
    "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
    "max-depth": ["error", 3],
    "max-params": ["error", 3],
    "max-nested-callbacks": ["error", 3],
    complexity: ["error", 10],

    // Control flow should read top to bottom.
    "no-nested-ternary": "error",
    "no-else-return": "error",
    "no-param-reassign": "error",
    eqeqeq: "error",
    // Effect's tagged errors and data types use `_tag` as their discriminator.
    "no-underscore-dangle": ["error", { allow: ["_tag"] }],
    "import/no-unassigned-import": [
      "error",
      { allow: ["**/*.css", "@testing-library/jest-dom/vitest"] },
    ],
    "unicorn/no-array-reduce": "error",

    // Logging goes through Effect.log so it can be filtered and traced.
    "no-console": "error",
    // Unfinished work belongs in a Linear issue, not a comment.
    "no-warning-comments": "error",
    "unicorn/no-abusive-eslint-disable": "error",
    "unicorn/prefer-node-protocol": "error",
    "unicorn/filename-case": ["error", { case: "kebabCase" }],

    // Modules are imported from where they are defined.
    "oxc/no-barrel-file": "error",
    "import/no-default-export": "error",
    "import/no-cycle": "error",
    "import/no-duplicates": ["error", { preferInline: true }],

    // The type system only helps if nothing opts out of it.
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "error",
    "typescript/ban-ts-comment": "error",
    "typescript/consistent-type-imports": "error",
    "typescript/no-unsafe-type-assertion": "error",
    "typescript/no-unsafe-argument": "error",
    "typescript/no-unsafe-assignment": "error",
    "typescript/no-unsafe-call": "error",
    "typescript/no-unsafe-member-access": "error",
    "typescript/no-unsafe-return": "error",
    "typescript/no-unnecessary-condition": "error",
    "typescript/no-unnecessary-type-assertion": "error",
    "typescript/no-floating-promises": ["error", { ignoreVoid: false }],
    "typescript/no-misused-promises": "error",
    "typescript/switch-exhaustiveness-check": "error",

    // Not needed with the automatic JSX runtime.
    "react/react-in-jsx-scope": "off",
    "react/rules-of-hooks": "error",
    "react/exhaustive-deps": "error",
    "react/no-array-index-key": "error",
    "react/jsx-no-useless-fragment": "error",
    "react/only-export-components": ["error", { allowExportNames: ["Route"] }],

    // Tests must be deliberate: no skipped, focused, or assertion-free tests.
    "vitest/no-disabled-tests": "error",
    "vitest/no-focused-tests": "error",
    "vitest/no-commented-out-tests": "error",
    "vitest/no-conditional-tests": "error",
    "vitest/no-conditional-in-test": "error",
    "vitest/no-conditional-expect": "error",
    "vitest/no-identical-title": "error",
    "vitest/valid-title": "error",

    "open-spotify/descriptive-test-names": "error",
    "open-spotify/no-abbreviated-names": "error",
    "open-spotify/no-constructed-context-values": "error",
    "open-spotify/no-effect-promise": "error",
    "open-spotify/no-effect-with-span": "error",
    "open-spotify/no-fixed-style-lengths": "error",
    "open-spotify/no-inline-modifier-check": "error",
    "open-spotify/no-junk-drawer-modules": "error",
    "open-spotify/no-layout-size-fakes": "error",
    "open-spotify/no-raw-invisible-characters": "error",
    "open-spotify/no-raw-sql": "error",
    "open-spotify/no-renderer-runtime-import": "error",
    "open-spotify/no-stale-file-references": "error",
    "open-spotify/no-throw": "error",
    "open-spotify/no-try-catch": "error",
    "open-spotify/no-unguarded-key-stop-propagation": "error",
    "open-spotify/require-disable-reason": "error",
    "open-spotify/require-effect-fn": "error",
  },
  overrides: [
    {
      // Tool config files must use a default export.
      files: ["*.config.ts", "lint/open-spotify-plugin.ts"],
      rules: { "import/no-default-export": "off" },
    },
    {
      // TanStack Router derives URLs from these file names, and its plugin
      // handles hot reloading for route files itself.
      files: ["src/renderer/routes/**"],
      rules: { "unicorn/filename-case": "off", "react/only-export-components": "off" },
    },
    {
      // Test tables and fixtures are naturally long. A test's provider wraps
      // one screen and does not re-render with an app shell around it.
      files: ["**/*.test.ts", "**/*.test.tsx"],
      rules: {
        "max-lines-per-function": "off",
        "max-nested-callbacks": "off",
        "open-spotify/no-constructed-context-values": "off",
      },
    },
    {
      // The renderer is sandboxed: it reaches the main process only through
      // DesktopBridge, never through Electron or Node APIs. Tests and their
      // helpers interact through user-event instead of firing raw events.
      files: ["src/renderer/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              { group: ["electron", "node:*"], message: "Use DesktopBridge instead." },
              { group: ["**/main/**"], message: "Use DesktopBridge instead." },
            ],
            paths: [
              {
                name: "@testing-library/react",
                importNames: ["fireEvent"],
                message: "Use userEvent from @testing-library/user-event instead.",
              },
            ],
          },
        ],
      },
    },
    {
      // A theme restyles only what reads a theme token, so renderer code takes
      // every color, font, radius, and shadow from the theme tokens in src/shared/theme.ts.
      files: ["src/renderer/**"],
      rules: {
        "open-spotify/no-arbitrary-theme-values": "error",
        "open-spotify/no-hard-coded-colors": "error",
        "open-spotify/require-appearance-none": "error",
        "open-spotify/require-heading-font-display": "error",
        "open-spotify/require-ring-offset-color": "error",
      },
    },
    {
      // Every shortcut announced in aria-keyshortcuts belongs in the shortcut
      // registry so the shortcuts dialog lists it too.
      files: ["src/renderer/**"],
      rules: { "open-spotify/no-literal-aria-keyshortcuts": "error" },
    },
    {
      // Unavailable roving-focus rows stay focusable with aria-disabled (docs/design.md).
      files: ["src/renderer/**"],
      rules: { "open-spotify/no-disabled-roving-row": "error" },
    },
    {
      // Controls use Tooltip instead of the native title attribute, which the OS
      // draws outside the theme and never shows on keyboard focus (docs/design.md).
      files: ["src/renderer/**"],
      rules: { "open-spotify/no-title-on-interactive-elements": "error" },
    },
    {
      // Component tests and their helpers check what a user can reach through
      // the accessibility tree instead of querying or walking the DOM directly.
      files: ["src/renderer/**"],
      rules: { "open-spotify/no-dom-node-access": "error" },
    },
    {
      // A fake main process keeps what tests save in memory, so each test makes
      // its own instead of reading what another test saved.
      files: ["src/renderer/**"],
      rules: { "open-spotify/no-shared-fake-main-process": "error" },
    },
    {
      // Component tests render bare unstyled native controls in jsdom to test
      // behaviour.
      files: ["src/renderer/**/*.test.tsx"],
      rules: { "open-spotify/require-appearance-none": "off" },
    },
    {
      // Effects run at the edges through a ManagedRuntime so every call gets
      // the app's services and component tests can swap in a fake runtime.
      files: ["src/**"],
      rules: { "open-spotify/no-effect-run": "error" },
    },
    {
      // Tests and test fakes run Effect helpers directly without an app runtime.
      files: ["**/*.test.ts", "**/*.test.tsx", "src/renderer/lib/desktop-bridge-fakes.ts"],
      rules: { "open-spotify/no-effect-run": "off" },
    },
    {
      // Incoming date strings belong in Schema.DateFromString at the boundary;
      // new Date(value) skips validation and throws while formatting.
      files: ["src/renderer/**", "src/shared/**"],
      rules: { "open-spotify/no-new-date-with-arguments": "error" },
    },
    {
      // Tests and Spotify wire-format fixtures build synthetic dates directly.
      files: ["**/*.test.ts", "**/*.test.tsx", "src/renderer/features/spotify/**/*-fixtures.ts"],
      rules: { "open-spotify/no-new-date-with-arguments": "off" },
    },
    {
      files: ["src/main/**", "src/preload/**", "src/shared/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              { group: ["**/renderer/**"], message: "Node code must not import UI code." },
            ],
          },
        ],
      },
    },
  ],
})

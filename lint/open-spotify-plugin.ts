import { definePlugin } from "@oxlint/plugins"
import { descriptiveTestNames } from "./rules/descriptive-test-names.ts"
import { noAbbreviatedNames } from "./rules/no-abbreviated-names.ts"
import { noArbitraryThemeValues } from "./rules/no-arbitrary-theme-values.ts"
import { noConstructedContextValues } from "./rules/no-constructed-context-values.ts"
import { noDisabledRovingRow } from "./rules/no-disabled-roving-row.ts"
import { noDomNodeAccess } from "./rules/no-dom-node-access.ts"
import { noEffectPromise } from "./rules/no-effect-promise.ts"
import { noEffectRun } from "./rules/no-effect-run.ts"
import { noEffectWithSpan } from "./rules/no-effect-with-span.ts"
import { noFixedStyleLengths } from "./rules/no-fixed-style-lengths.ts"
import { noHardCodedColors } from "./rules/no-hard-coded-colors.ts"
import { noInlineModifierCheck } from "./rules/no-inline-modifier-check.ts"
import { noJunkDrawerModules } from "./rules/no-junk-drawer-modules.ts"
import { noLayoutSizeFakes } from "./rules/no-layout-size-fakes.ts"
import { noLiteralAriaKeyshortcuts } from "./rules/no-literal-aria-keyshortcuts.ts"
import { noNewDateWithArguments } from "./rules/no-new-date-with-arguments.ts"
import { noRawInvisibleCharacters } from "./rules/no-raw-invisible-characters.ts"
import { noRawSql } from "./rules/no-raw-sql.ts"
import { noRendererRuntimeImport } from "./rules/no-renderer-runtime-import.ts"
import { noSharedFakeMainProcess } from "./rules/no-shared-fake-main-process.ts"
import { noStaleFileReferences } from "./rules/no-stale-file-references.ts"
import { noThrow } from "./rules/no-throw.ts"
import { noTitleOnInteractiveElements } from "./rules/no-title-on-interactive-elements.ts"
import { noTryCatch } from "./rules/no-try-catch.ts"
import { noUnguardedKeyStopPropagation } from "./rules/no-unguarded-key-stop-propagation.ts"
import { requireAppearanceNone } from "./rules/require-appearance-none.ts"
import { requireDisableReason } from "./rules/require-disable-reason.ts"
import { requireEffectFn } from "./rules/require-effect-fn.ts"
import { requireHeadingFontDisplay } from "./rules/require-heading-font-display.ts"
import { requireRingOffsetColor } from "./rules/require-ring-offset-color.ts"

// Project-specific lint rules. Each one exists because an agent produced the
// pattern it forbids; see docs/agents/slop-log.md for the history.
export default definePlugin({
  meta: { name: "open-spotify" },
  rules: {
    "descriptive-test-names": descriptiveTestNames,
    "no-abbreviated-names": noAbbreviatedNames,
    "no-arbitrary-theme-values": noArbitraryThemeValues,
    "no-constructed-context-values": noConstructedContextValues,
    "no-disabled-roving-row": noDisabledRovingRow,
    "no-dom-node-access": noDomNodeAccess,
    "no-effect-promise": noEffectPromise,
    "no-effect-run": noEffectRun,
    "no-effect-with-span": noEffectWithSpan,
    "no-fixed-style-lengths": noFixedStyleLengths,
    "no-hard-coded-colors": noHardCodedColors,
    "no-inline-modifier-check": noInlineModifierCheck,
    "no-junk-drawer-modules": noJunkDrawerModules,
    "no-layout-size-fakes": noLayoutSizeFakes,
    "no-literal-aria-keyshortcuts": noLiteralAriaKeyshortcuts,
    "no-new-date-with-arguments": noNewDateWithArguments,
    "no-raw-invisible-characters": noRawInvisibleCharacters,
    "no-raw-sql": noRawSql,
    "no-renderer-runtime-import": noRendererRuntimeImport,
    "no-shared-fake-main-process": noSharedFakeMainProcess,
    "no-stale-file-references": noStaleFileReferences,
    "no-throw": noThrow,
    "no-title-on-interactive-elements": noTitleOnInteractiveElements,
    "no-try-catch": noTryCatch,
    "no-unguarded-key-stop-propagation": noUnguardedKeyStopPropagation,
    "require-appearance-none": requireAppearanceNone,
    "require-disable-reason": requireDisableReason,
    "require-effect-fn": requireEffectFn,
    "require-heading-font-display": requireHeadingFontDisplay,
    "require-ring-offset-color": requireRingOffsetColor,
  },
})

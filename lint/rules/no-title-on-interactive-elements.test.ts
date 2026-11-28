import { RuleTester } from "oxlint/plugins-dev"
import { describe, it } from "vitest"
import { noTitleOnInteractiveElements } from "./no-title-on-interactive-elements.ts"

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester()

// JSX parses only in a .tsx file.
const filename = "view.tsx"

const messageFor = (element: string) =>
  `Do not use the native title attribute on <${element}>: the operating system draws it outside the theme and never shows it on keyboard focus. Wrap the control in Tooltip from src/renderer/ui/tooltip.tsx instead (docs/design.md).`

const validCases = [
  '<p className="truncate" title={detail}>{detail}</p>',
  '<span className="truncate" title={name}>{name}</span>',
  '<div title="Full description" />',
  '<PageTitle title="Settings" />',
  '<PageSection title="Appearance" />',
  "<ArtworkSummary title={item.name} />",
  '<DialogPrimitive.Title title="Details" />',
  '<button type="button" aria-label="Close" />',
  '<Link to="/">Home</Link>',
  '<Tooltip label="Close"><Button aria-label="Close" /></Tooltip>',
  '<MenuPrimitive.Trigger aria-label="More options" />',
]

const invalidCases = [
  {
    code: '<button type="button" title="Close" />',
    errors: [{ message: messageFor("button") }],
  },
  {
    code: '<a href="https://example.com" title="Open">Open</a>',
    errors: [{ messageId: "nativeTitle", data: { element: "a" } }],
  },
  {
    code: '<input type="text" title="Search" />',
    errors: [{ messageId: "nativeTitle", data: { element: "input" } }],
  },
  {
    code: '<select title="Unit" />',
    errors: [{ messageId: "nativeTitle", data: { element: "select" } }],
  },
  {
    code: '<textarea title="Notes" />',
    errors: [{ messageId: "nativeTitle", data: { element: "textarea" } }],
  },
  {
    code: '<Link to="/settings" title="Settings" />',
    errors: [{ message: messageFor("Link") }],
  },
  {
    code: "<Button title={`Play ${item.name}`} />",
    errors: [{ messageId: "nativeTitle", data: { element: "Button" } }],
  },
  {
    code: '<IconButton label="Close" icon={X} title="Close" onClick={close} />',
    errors: [{ messageId: "nativeTitle", data: { element: "IconButton" } }],
  },
  {
    code: "<Input title={hint} />",
    errors: [{ messageId: "nativeTitle", data: { element: "Input" } }],
  },
  {
    code: '<SelectTrigger title="Choose unit" />',
    errors: [{ messageId: "nativeTitle", data: { element: "SelectTrigger" } }],
  },
  {
    code: '<SelectItem value="px" title="Pixels">px</SelectItem>',
    errors: [{ messageId: "nativeTitle", data: { element: "SelectItem" } }],
  },
  {
    code: '<Switch title="Play on this computer" />',
    errors: [{ messageId: "nativeTitle", data: { element: "Switch" } }],
  },
  {
    code: '<ToggleGroupItem value="grid" title="Grid view" />',
    errors: [{ messageId: "nativeTitle", data: { element: "ToggleGroupItem" } }],
  },
  {
    code: '<DropdownMenuItem title="Add to queue">Add to queue</DropdownMenuItem>',
    errors: [{ messageId: "nativeTitle", data: { element: "DropdownMenuItem" } }],
  },
  {
    code: '<DropdownMenuCheckboxItem title="Running">Running</DropdownMenuCheckboxItem>',
    errors: [{ messageId: "nativeTitle", data: { element: "DropdownMenuCheckboxItem" } }],
  },
  {
    code: '<DropdownMenuSubTrigger title="Add to folder">Add to folder</DropdownMenuSubTrigger>',
    errors: [{ messageId: "nativeTitle", data: { element: "DropdownMenuSubTrigger" } }],
  },
  {
    code: '<Tooltip label="Close" title="Close"><Button aria-label="Close" /></Tooltip>',
    errors: [{ messageId: "nativeTitle", data: { element: "Tooltip" } }],
  },
  {
    code: '<ButtonPrimitive title="Close" />',
    errors: [{ messageId: "nativeTitle", data: { element: "ButtonPrimitive" } }],
  },
  {
    code: '<InputPrimitive title="Search" />',
    errors: [{ messageId: "nativeTitle", data: { element: "InputPrimitive" } }],
  },
  {
    code: '<TogglePrimitive title="Grid" />',
    errors: [{ messageId: "nativeTitle", data: { element: "TogglePrimitive" } }],
  },
  {
    code: '<MenuPrimitive.Trigger title="More options" />',
    errors: [{ message: messageFor("MenuPrimitive.Trigger") }],
  },
  {
    code: "<SelectPrimitive.Trigger title={reason ?? undefined} />",
    errors: [{ messageId: "nativeTitle", data: { element: "SelectPrimitive.Trigger" } }],
  },
  {
    code: '<MenuPrimitive.SubmenuTrigger title="Add to folder" />',
    errors: [{ messageId: "nativeTitle", data: { element: "MenuPrimitive.SubmenuTrigger" } }],
  },
  {
    code: '<Base.Dialog.Trigger title="Open dialog" />',
    errors: [{ messageId: "nativeTitle", data: { element: "Base.Dialog.Trigger" } }],
  },
].map((invalidCase) => ({ ...invalidCase, filename }))

ruleTester.run("no-title-on-interactive-elements", noTitleOnInteractiveElements, {
  valid: validCases.map((code) => ({ code, filename })),
  invalid: invalidCases,
})

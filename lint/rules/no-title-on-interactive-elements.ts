import { defineRule, type ESTree } from "@oxlint/plugins"
import { findJsxAttribute } from "../jsx-attributes.ts"

const interactiveElements = new Set([
  "button",
  "a",
  "input",
  "select",
  "textarea",
  "Link",
  "Button",
  "IconButton",
  "Input",
  "SelectTrigger",
  "SelectItem",
  "Switch",
  "ToggleGroupItem",
  "DropdownMenuItem",
  "DropdownMenuCheckboxItem",
  "DropdownMenuSubTrigger",
  "Tooltip",
  "ButtonPrimitive",
  "InputPrimitive",
  "TogglePrimitive",
])

const interactiveMemberParts = new Set(["Trigger", "SubmenuTrigger"])

// Controls never use the native title attribute (docs/design.md): the
// operating system draws it outside the theme and never shows it on keyboard
// focus. Non-interactive elements such as truncated text may still use title
// to show the full string.
export const noTitleOnInteractiveElements = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow the native title attribute on interactive elements in favor of Tooltip",
    },
    messages: {
      nativeTitle:
        "Do not use the native title attribute on <{{element}}>: the operating system draws it outside the theme and never shows it on keyboard focus. Wrap the control in Tooltip from src/renderer/ui/tooltip.tsx instead (docs/design.md).",
    },
  },
  create(context) {
    return {
      JSXOpeningElement(element) {
        const name = interactiveElementName(element.name)
        if (name === undefined) {
          return
        }
        const titleAttribute = findJsxAttribute(element, "title")
        if (titleAttribute !== undefined) {
          context.report({
            node: titleAttribute,
            messageId: "nativeTitle",
            data: { element: name },
          })
        }
      },
    }
  },
})

function interactiveElementName(name: ESTree.JSXElementName): string | undefined {
  if (name.type === "JSXIdentifier") {
    return interactiveElements.has(name.name) ? name.name : undefined
  }
  if (name.type === "JSXMemberExpression" && interactiveMemberParts.has(name.property.name)) {
    return jsxMemberName(name)
  }
  return undefined
}

function jsxMemberName(member: ESTree.JSXMemberExpression): string {
  const objectName =
    member.object.type === "JSXIdentifier" ? member.object.name : jsxMemberName(member.object)
  return `${objectName}.${member.property.name}`
}

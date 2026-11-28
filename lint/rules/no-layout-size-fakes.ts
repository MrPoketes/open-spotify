import { defineRule, type ESTree } from "@oxlint/plugins"
import { memberPropertyName } from "../member-property-name.ts"
import { repoRelativePath } from "../repo-relative-path.ts"

// jsdom does no layout, so tests fake element sizes. Each test file once wrote
// its own one-line spy, too short for the duplicate-code check to catch, so
// every fake goes through the one helper allowed to touch these getters.
const sharedHelper = "src/renderer/lib/fake-element-width.ts"
const layoutGetters = new Set([
  "clientWidth",
  "clientHeight",
  "offsetWidth",
  "offsetHeight",
  "scrollWidth",
  "scrollHeight",
])
const fakingFunctions = new Set(["spyOn", "defineProperty"])

export const noLayoutSizeFakes = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: `Disallow faking element layout getters outside ${sharedHelper}`,
    },
    messages: {
      noLayoutSizeFakes: `Fake element sizes with fakeElementWidth from ${sharedHelper} (extend it for another size) instead of faking a layout getter on an element prototype.`,
    },
  },
  create(context) {
    if (repoRelativePath(context.cwd, context.filename) === sharedHelper) {
      return {}
    }
    return {
      CallExpression(node) {
        const [target, propertyName] = node.arguments
        if (
          isFakingFunction(node.callee) &&
          target !== undefined &&
          isElementPrototype(target) &&
          propertyName?.type === "Literal" &&
          typeof propertyName.value === "string" &&
          layoutGetters.has(propertyName.value)
        ) {
          context.report({ node, messageId: "noLayoutSizeFakes" })
        }
      },
    }
  },
})

function isFakingFunction(callee: ESTree.Expression): boolean {
  if (callee.type !== "MemberExpression") {
    return false
  }
  return fakingFunctions.has(memberPropertyName(callee) ?? "")
}

function isElementPrototype(target: ESTree.Argument): boolean {
  if (target.type !== "MemberExpression" || memberPropertyName(target) !== "prototype") {
    return false
  }
  const owner = target.object
  if (owner.type === "Identifier") {
    return owner.name.endsWith("Element")
  }
  if (owner.type === "MemberExpression") {
    return memberPropertyName(owner)?.endsWith("Element") ?? false
  }
  return false
}

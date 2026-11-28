import { defineRule, type ESTree } from "@oxlint/plugins"
import { memberPropertyName } from "../member-property-name.ts"
import { propertyKeyName } from "../property-key-name.ts"
import { repoRelativePath } from "../repo-relative-path.ts"

// jsdom does no layout, so tests fake element sizes. Each test file once wrote
// its own one-line spy, too short for the duplicate-code check to catch, so
// every prototype-wide fake goes through the one helper allowed to make it.
const sharedHelper = "src/renderer/lib/fake-element-width.ts"
const layoutGetters = new Set([
  "clientWidth",
  "clientHeight",
  "offsetWidth",
  "offsetHeight",
  "scrollWidth",
  "scrollHeight",
])
const singleGetterFakers = new Set(["spyOn", "defineProperty"])

export const noLayoutSizeFakes = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: `Disallow faking element layout getters on a prototype outside ${sharedHelper}`,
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
        const [target, getters] = node.arguments
        if (
          node.callee.type === "MemberExpression" &&
          target !== undefined &&
          getters !== undefined &&
          isElementPrototype(target) &&
          fakesLayoutGetter(memberPropertyName(node.callee), getters)
        ) {
          context.report({ node, messageId: "noLayoutSizeFakes" })
        }
      },
    }
  },
})

function fakesLayoutGetter(fakerName: string | undefined, getters: ESTree.Argument): boolean {
  if (fakerName === "defineProperties" && getters.type === "ObjectExpression") {
    return getters.properties.some(
      (property) =>
        property.type === "Property" && layoutGetters.has(propertyKeyName(property) ?? ""),
    )
  }
  return singleGetterFakers.has(fakerName ?? "") && layoutGetters.has(staticString(getters) ?? "")
}

function staticString(argument: ESTree.Argument): string | undefined {
  if (argument.type === "Literal" && typeof argument.value === "string") {
    return argument.value
  }
  if (argument.type === "TemplateLiteral" && argument.expressions.length === 0) {
    return argument.quasis[0]?.value.cooked ?? undefined
  }
  return undefined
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

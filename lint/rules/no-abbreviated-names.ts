import { defineRule } from "@oxlint/plugins"

// Each abbreviation maps to the word it stands for. Names carry the meaning
// (AGENTS.md rule 1), and an abbreviation makes the reader decode it first.
// Left out on purpose: `props` and `ref`, React's own names; `args`, arguments
// forwarded unchanged to a library callback; and `x` and `y`, coordinates.
const abbreviations = new Map([
  ["arr", "array"],
  ["btn", "button"],
  ["cb", "callback"],
  ["cfg", "config"],
  ["ctx", "context"],
  ["db", "database"],
  ["el", "element"],
  ["elem", "element"],
  ["err", "error"],
  ["evt", "event"],
  ["idx", "index"],
  ["msg", "message"],
  ["num", "number"],
  ["obj", "object"],
  ["opts", "options"],
  ["pl", "playlist"],
  ["req", "request"],
  ["res", "response"],
  ["str", "string"],
  ["tmp", "temporary"],
  ["val", "value"],
])

export const noAbbreviatedNames = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Disallow abbreviated names for variables, parameters, and functions" },
    messages: {
      noAbbreviatedNames:
        '"{{name}}" abbreviates "{{word}}". Spell it out, or better, name what it is or does.',
    },
  },
  create(context) {
    return {
      "Program:exit"() {
        const variables = context.sourceCode.scopeManager.scopes.flatMap((scope) => scope.variables)
        for (const variable of variables) {
          const word = abbreviations.get(variable.name)
          if (word === undefined) {
            continue
          }
          for (const definition of variable.defs) {
            context.report({
              node: definition.name,
              messageId: "noAbbreviatedNames",
              data: { name: variable.name, word },
            })
          }
        }
      },
    }
  },
})

import { RuleTester } from "oxlint/plugins-dev"
import { describe, it } from "vitest"
import { noAbbreviatedNames } from "./no-abbreviated-names.ts"

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester()

ruleTester.run("no-abbreviated-names", noAbbreviatedNames, {
  valid: [
    "const database = openDatabase()",
    "const settings = { db: path }",
    "settings.cfg = loadConfig()",
    { code: "export const Row = (props) => <li ref={props.ref} />", filename: "row.tsx" },
    "const pointAnchor = (x, y) => ({ x, y })",
    "const forward = (...args) => send(...args)",
    "const { db: database } = connection",
  ],
  invalid: [
    {
      code: "const db = openDatabase()",
      errors: [
        {
          message: '"db" abbreviates "database". Spell it out, or better, name what it is or does.',
        },
      ],
    },
    {
      code: "function save(cfg) { return cfg }",
      errors: [{ messageId: "noAbbreviatedNames" }],
    },
    {
      code: "const onClick = (evt) => evt.preventDefault()",
      errors: [{ messageId: "noAbbreviatedNames" }],
    },
    {
      code: "function msg() {}",
      errors: [{ messageId: "noAbbreviatedNames" }],
    },
    {
      code: "const { ctx } = request",
      errors: [{ messageId: "noAbbreviatedNames" }],
    },
    {
      code: "const [btn] = buttons",
      errors: [{ messageId: "noAbbreviatedNames" }],
    },
    {
      code: 'import { idx } from "./search-index.ts"',
      errors: [{ messageId: "noAbbreviatedNames" }],
    },
  ],
})

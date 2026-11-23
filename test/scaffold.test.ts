import { Ajv } from "ajv"
import { Ajv2020 } from "ajv/dist/2020.js"
import { expect, test } from "vitest"

test("runs on Node 22.18 or later", () => {
  const [major, minor] = process.versions.node.split(".").map(Number)
  expect(major > 22 || (major === 22 && minor >= 18)).toBe(true)
})
test("Ajv draft-07 and 2020-12 classes compile", () => {
  expect(new Ajv().compile({ type: "string" })("x")).toBe(true)
  expect(new Ajv2020().compile({ type: "string" })(1)).toBe(false)
})

import { Ajv } from "ajv"
import { Ajv2020 } from "ajv/dist/2020.js"
import { expect, test } from "vitest"

test("runs on Node 24 or later", () => {
  expect(Number(process.versions.node.split(".")[0])).toBeGreaterThanOrEqual(24)
})
test("Ajv draft-07 and 2020-12 classes compile", () => {
  expect(new Ajv().compile({ type: "string" })("x")).toBe(true)
  expect(new Ajv2020().compile({ type: "string" })(1)).toBe(false)
})

import { expect, test } from "vitest"
import { home } from "../src/util"
test.each([["admin", "/overview"], ["agent", "/inbox"]])("%s lands on %s", (role, path) => {
  expect(home(role)).toBe(path)
})

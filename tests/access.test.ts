import { expect, test } from "vitest"
import { home } from "../src/util"
test.each(["admin", "agent"])("%s lands in the inbox", role => {
  expect(home(role)).toBe("/inbox")
})

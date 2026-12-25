import {expect,test} from 'vitest'
import {home} from '../src/util'
test("routes by role",()=>{expect(home("customer")).toBe("/chat");expect(home("admin")).toBe("/inbox")})

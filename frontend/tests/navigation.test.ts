import {expect,test} from 'vitest'
import {home} from '../src/util'
test("customers start in chat",()=>{expect(home("customer")).toBe("/chat")})

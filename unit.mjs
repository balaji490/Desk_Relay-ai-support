import assert from 'node:assert/strict'
import {home} from './src/util.ts'
assert.equal(home("customer"),"/chat")
assert.equal(home("agent"),"/inbox")
console.log("Node assertions passed")

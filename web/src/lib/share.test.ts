import assert from "node:assert/strict";
import test from "node:test";
import { decodeProgram, encodeProgram } from "./share.ts";

test("a program survives the round trip", async () => {
  const source = 'fn main() -> atom {\n    println("héllo → 世界")\n}\n';
  const encoded = await encodeProgram(source);
  assert.match(encoded, /^[\w-]+$/);
  assert.equal(await decodeProgram(encoded), source);
});

test("a damaged link is null", async () => {
  assert.equal(await decodeProgram("not*base64"), null);
  assert.equal(await decodeProgram("AAAA"), null);
});

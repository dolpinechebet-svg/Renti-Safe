import assert from "node:assert/strict";
import test from "node:test";
import { maskPhone } from "./maskService";

test("masks local and international Kenyan phone numbers consistently", () => {
  assert.equal(maskPhone("0712345456"), "0712 XXX 456");
  assert.equal(maskPhone("+254712345456"), "0712 XXX 456");
});

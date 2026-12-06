import assert from "node:assert/strict";
import test from "node:test";
import { calculateVerdict } from "./verdictService";

test("scores four RED conditions equally and caps the score at 100", () => {
  const result = calculateVerdict({
    houseExists: false,
    caretakerIdMatch: false,
    kplcMatch: false,
    duplicateListing: true,
  });
  assert.deepEqual(result, { verdict: "RED", riskScore: 100 });
});

test("returns GREEN when none of the RED conditions apply", () => {
  assert.deepEqual(calculateVerdict({
    houseExists: true,
    caretakerIdMatch: true,
    kplcMatch: true,
    duplicateListing: false,
  }), { verdict: "GREEN", riskScore: 0 });
});

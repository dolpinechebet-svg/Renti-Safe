import assert from "node:assert/strict";
import test from "node:test";
import type { ScamFlag } from "../types";
import { createPendingFlag } from "./flagService";

const existing: ScamFlag = {
  id: "flag-1",
  landlord_phone: "+254712345456",
  reason: "Already pending",
  linked_request_id: "request-1",
  evidence_urls: ["agent/photo.jpg"],
  status: "pending_review",
  flagged_at: "2026-01-01T00:00:00.000Z",
};

test("reuses an existing pending flag for the same phone", async () => {
  let saveCalled = false;
  const flag = await createPendingFlag({
    landlord_phone: "0712345456",
    reason: "New report",
    linked_request_id: "request-2",
    evidence_urls: ["agent/photo-2.jpg"],
  }, {
    findPendingFlagByPhone: async () => existing,
    savePendingFlag: async () => {
      saveCalled = true;
      return null;
    },
  });
  assert.equal(flag.id, existing.id);
  assert.equal(saveCalled, false);
});

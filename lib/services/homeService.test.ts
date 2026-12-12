import assert from "node:assert/strict";
import test from "node:test";
import type { RentalListing } from "../types";
import { loadHomeListings } from "./homeService";

test("keeps successfully loaded listings available to the home page", async () => {
  const listings: RentalListing[] = [{
    id: "listing-1",
    slug: "test-listing",
    title: "Test listing",
    description: "Test rental listing",
    town: "Nairobi",
    area: "Test area",
    campus: null,
    property_type: "apartment",
    bedrooms: 1,
    rent_amount: 1,
    deposit_amount: 0,
    amenities: [],
    contact_phone: "0700000000",
    status: "available",
    created_at: "2026-01-01T00:00:00.000Z",
  }];
  const result = await loadHomeListings(async () => listings);

  assert.deepEqual(result, { listings, unavailable: false });
});

test("returns the same fallback and logs only the final sanitized error line", async () => {
  const messages: string[] = [];
  const result = await loadHomeListings(
    async () => {
      throw Object.assign(
        new Error(
          "Discard this earlier line with earlier.private.example\n\n"
          + "Could not connect to db.private.example:5432; password=secret-password; "
          + "DATABASE_URL=postgresql://db-user:secret-password@db.private.example/app",
        ),
        { code: "P1001" },
      );
    },
    (message) => messages.push(message),
  );

  assert.deepEqual(result, { listings: [], unavailable: true });
  assert.deepEqual(messages, [
    "Home page rental listing query failed. code=P1001 reason=Could not connect to [redacted host]; "
      + "password=[redacted]; DATABASE_URL=[redacted]",
  ]);
  assert.equal(messages.join(" ").includes("secret-password"), false);
  assert.equal(messages.join(" ").includes("private.example"), false);
});

test("logs no Prisma code when an error does not have one", async () => {
  const messages: string[] = [];
  await loadHomeListings(
    async () => {
      throw new Error("first line\n\nfinal reason");
    },
    (message) => messages.push(message),
  );

  assert.deepEqual(messages, [
    "Home page rental listing query failed. code=none reason=final reason",
  ]);
});

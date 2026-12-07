import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";
import test, { after, before } from "node:test";

const baseUrl = "http://127.0.0.1:3107";
let server: ChildProcess;

before(async () => {
  if (!process.env.DATABASE_URL || !process.env.DIRECT_URL) {
    throw new Error("E2E tests require DATABASE_URL and DIRECT_URL for a dedicated test database.");
  }

  const nextCli = resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  server = spawn(process.execPath, [nextCli, "dev", "--hostname", "127.0.0.1", "--port", "3107"], {
    env: process.env,
    stdio: "ignore",
  });

  const timeout = Date.now() + 90_000;
  while (Date.now() < timeout) {
    if (server.exitCode !== null) throw new Error(`Next.js test server exited with code ${server.exitCode}.`);
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
    }
    await delay(500);
  }
  server.kill();
  throw new Error("Next.js test server did not become ready.");
});

after(() => {
  if (server && server.exitCode === null) server.kill();
});

test("home page and public scam search render", async () => {
  const home = await fetch(baseUrl);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Find your next home\. Verify before you pay\./);

  const scamSearch = await fetch(`${baseUrl}/scam-database`);
  assert.equal(scamSearch.status, 200);
  const html = await scamSearch.text();
  assert.match(html, /Search published flags/);
  assert.match(html, /Phone numbers are masked/);
});

test("public stats endpoint returns database-backed numeric counts", async () => {
  const response = await fetch(`${baseUrl}/api/public/stats`);
  assert.equal(response.status, 200);
  const stats = await response.json() as Record<string, unknown>;
  for (const key of ["verificationRequests", "greenReports", "redReports", "publishedScamFlags", "availableListings"]) {
    assert.equal(typeof stats[key], "number", `${key} should be a number`);
  }
});

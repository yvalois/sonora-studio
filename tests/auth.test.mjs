import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createAuth } from "../server/auth.mjs";

async function fixture(t) {
  let time = 1700000000000;
  const auth = createAuth(":memory:", () => time);
  const app = express();
  app.use(express.json());
  app.use("/api/auth", auth.router);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    auth.close();
  });
  const base = "http://127.0.0.1:" + server.address().port + "/api/auth";
  async function request(path, body, cookie, extraHeaders = {}) {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}), ...extraHeaders },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0], header: response.headers.get("set-cookie") };
  }
  return { request, advance: ms => { time += ms; } };
}

test("registration verifies a local code and isolates sessions", async t => {
  const { request } = await fixture(t);
  const input = { name: "Luna Demo", email: "luna@example.test", password: "Demo-password-123", terms: true };
  assert.equal((await request("/register", { ...input, terms: false })).status, 400);
  const registration = await request("/register", input);
  assert.equal(registration.status, 201);
  assert.ok(registration.data.challengeId);
  assert.match(registration.data.localCode, /^\d{6}$/);
  assert.equal((await request("/login", input)).status, 401);
  assert.equal((await request("/verify", { challengeId: registration.data.challengeId, code: "wrong" })).status, 400);
  const verified = await request("/verify", { challengeId: registration.data.challengeId, code: registration.data.localCode });
  assert.equal(verified.status, 200);
  assert.match(verified.header, /HttpOnly/i);
  assert.match(verified.header, /SameSite=Strict/i);
  const demo = await request("/demo", {});
  assert.equal(demo.data.user.id, "demo");
  assert.notEqual(verified.data.user.id, demo.data.user.id);
  assert.equal((await request("/session", undefined, verified.cookie)).data.user.email, input.email);
  assert.equal((await request("/logout", {}, verified.cookie)).status, 200);
  assert.equal((await request("/session", undefined, verified.cookie)).data.user, null);
  assert.equal((await request("/session", undefined, demo.cookie)).data.user.id, "demo");
  assert.equal((await request("/login", input)).data.user.email, input.email);
});

test("challenges expire and resend invalidates previous code", async t => {
  const { request, advance } = await fixture(t);
  const registration = await request("/register", { name: "Sol Demo", email: "sol@example.test", password: "Demo-password-123", terms: true });
  const resent = await request("/resend", { challengeId: registration.data.challengeId });
  assert.equal(resent.status, 200);
  assert.notEqual(resent.data.localCode, registration.data.localCode);
  assert.equal((await request("/verify", { challengeId: registration.data.challengeId, code: registration.data.localCode })).status, 400);
  advance(11 * 60 * 1000);
  assert.equal((await request("/verify", { challengeId: resent.data.challengeId, code: resent.data.localCode })).status, 400);
});

test("simulated Google callback is one-time and sessions expire", async t => {
  const { request, advance } = await fixture(t);
  const started = await request("/google/start", { account: "studio" });
  assert.equal(started.status, 200);
  const callback = await request("/google/callback", { ticket: started.data.ticket });
  assert.equal(callback.status, 200);
  assert.equal((await request("/google/callback", { ticket: started.data.ticket })).status, 400);
  advance(25 * 60 * 60 * 1000);
  assert.equal((await request("/session", undefined, callback.cookie)).data.user, null);
  assert.equal((await request("/google/start", { account: "unknown" })).status, 400);
});

test("rejects cross-origin changes, forged sessions and reused verification", async t => {
  const { request } = await fixture(t);
  assert.equal((await request("/demo", {}, undefined, { Origin: "https://other.example" })).status, 403);
  assert.equal((await request("/session", undefined, "sonora_session=" + "a".repeat(43))).data.user, null);
  const input = { name: "Eco Demo", email: "eco@example.test", password: "Demo-password-123", terms: true };
  const { data } = await request("/register", input);
  const verification = { challengeId: data.challengeId, code: data.localCode };
  assert.equal((await request("/verify", verification)).status, 200);
  assert.equal((await request("/verify", verification)).status, 400);
  assert.equal((await request("/register", input)).status, 409);
  assert.equal((await request("/login", { email: input.email, password: "wrong-password" })).status, 401);
});

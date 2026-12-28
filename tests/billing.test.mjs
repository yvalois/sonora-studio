import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { installBilling } from "../server/billing.mjs";
import { ServiceError } from "../server/store.mjs";

async function start() {
  const app = express();
  app.use(express.json());
  let balance = 5;
  const receipts = new Map();
  const store = {
    receipt: (id) => receipts.get(id) ?? null,
    purchase(id, payload, delta = 5) {
      const previous = receipts.get(id);
      if (previous) {
        if (JSON.stringify(previous.payload) !== JSON.stringify(payload)) throw new ServiceError(409, "Conflicto");
        return previous.response;
      }
      balance += delta;
      const response = { songsRemaining: balance };
      receipts.set(id, { payload, response });
      return response;
    }
  };
  installBilling(app, (req) => {
    if (req.headers["x-user"] !== "demo") throw new ServiceError(401, "Inicia sesión");
    return store;
  });
  app.use((error, _req, res, _next) => res.status(error.status ?? 500).json({ error: error.message }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/api/payment";
  async function call(path, body, authenticated = true) {
    const response = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", ...(authenticated ? { "x-user": "demo" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    return { status: response.status, body: await response.json() };
  }
  return { call, balance: () => balance, close: () => new Promise((resolve) => server.close(resolve)) };
}

test("public packages describe three one-time COP purchases", async () => {
  const service = await start();
  try {
    const result = await service.call("/packages", null, false);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.packs.map(({ id, credits }) => [id, credits]), [["starter", 5], ["plus", 15], ["pro", 30]]);
    assert.ok(result.body.packs.every((pack) => Number.isInteger(pack.price) && pack.price > 0));
    assert.equal((await service.call("/checkout", { requestId: "a", pack: "starter", decision: "approve" }, false)).status, 401);
  } finally { await service.close(); }
});

test("approval and decline have immutable receipts and never duplicate credits", async () => {
  const service = await start();
  try {
    const approved = { requestId: "approved", pack: "plus", decision: "approve" };
    const results = await Promise.all(Array.from({ length: 12 }, () => service.call("/checkout", approved)));
    assert.ok(results.every((result) => result.status === 200));
    assert.equal(service.balance(), 20);
    assert.equal(results[0].body.creditsAdded, 15);
    assert.deepEqual((await service.call("/receipt/approved")).body, results[0].body);
    assert.equal((await service.call("/checkout", { ...approved, pack: "pro" })).status, 409);
    assert.equal((await service.call("/checkout", { ...approved, decision: "decline" })).status, 409);
    const declined = await service.call("/checkout", { requestId: "declined", pack: "pro", decision: "decline" });
    assert.equal(declined.status, 200);
    assert.equal(declined.body.creditsAdded, 0);
    assert.equal(service.balance(), 20);
    assert.deepEqual((await service.call("/receipt/declined")).body, declined.body);
    assert.equal((await service.call("/checkout", { requestId: "declined", pack: "pro", decision: "approve" })).status, 409);
    assert.equal((await service.call("/receipt/missing")).status, 404);
    assert.equal((await service.call("/receipt/approved", null, false)).status, 401);
  } finally { await service.close(); }
});

test("rejects tampered inputs and keeps the legacy demo endpoint idempotent", async () => {
  const service = await start();
  try {
    for (const body of [
      { requestId: "bad", pack: "missing", decision: "approve" },
      { requestId: "bad", pack: "starter", decision: "approve", price: 1 },
      { requestId: "bad", pack: "starter", decision: "approve", credits: 900 },
      { requestId: "bad id", pack: "starter", decision: "approve" },
      { requestId: "bad", pack: "starter", decision: "other" }
    ]) assert.equal((await service.call("/checkout", body)).status, 400);
    assert.equal(service.balance(), 5);
    const demo = { requestId: "legacy", pack: "starter" };
    assert.deepEqual(await service.call("/demo", demo), { status: 200, body: { songsRemaining: 10 } });
    assert.deepEqual(await service.call("/demo", demo), { status: 200, body: { songsRemaining: 10 } });
    assert.equal(service.balance(), 10);
  } finally { await service.close(); }
});

test("legacy demo validation preserves previous responses without changing credits", async () => {
  const service = await start();
  try {
    const requestId = "wrong-pack";
    for (const pack of ["unknown", "plus", "pro", null]) {
      assert.deepEqual(await service.call("/demo", { requestId, pack }), {
        status: 400, body: { error: "El paquete de demostración no es válido." }
      });
    }
    assert.deepEqual(await service.call("/demo", { requestId: "bad id", pack: "starter" }), {
      status: 400, body: { error: "Los datos enviados no son válidos." }
    });
    assert.equal(service.balance(), 5);
    assert.equal((await service.call("/receipt/" + requestId)).status, 404);
  } finally { await service.close(); }
});

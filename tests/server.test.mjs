import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createApp } from "../server/index.mjs";

async function start(options = {}) {
  const service = createApp({ databasePath: ":memory:", ...options });
  const server = service.app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const login = await fetch(base + "/api/auth/demo", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{}"
  });
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  return {
    base, cookie,
    songs: () => fetch(base + "/api/song/get-songs", { headers: { cookie } }),
    async close() {
      await new Promise((resolve) => server.close(resolve));
      service.close();
    }
  };
}

async function post({ base, cookie }, path, data, headers = {}) {
  const response = await fetch(base + path, {
    method: "POST", headers: { cookie, "content-type": "application/json", ...headers }, body: JSON.stringify(data)
  });
  return { status: response.status, body: await response.json() };
}

const draft = (requestId) => ({ requestId, title: "Tarde clara", prompt: "Jazz de piano", instrumental: true });

function statusWithHost(url, host, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = httpRequest(url, { headers: { host, ...headers } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    request.on("error", reject);
    request.end();
  });
}

test("generation progresses locally and replay does not spend twice", async () => {
  let now = 1_800_000_000_000;
  const service = await start({ now: () => now });
  try {
    const initial = await (await service.songs()).json();
    assert.equal(initial.songsRemaining, 5);
    assert.deepEqual(initial.song.map((song) => song.title), ["Brisa del sur", "Órbita", "Azul de madrugada"]);
    const created = await post(service, "/api/song/generate-custom", draft("gen_1"));
    assert.equal(created.status, 200);
    assert.equal(created.body.songsRemaining, 4);
    const song = created.body.generatedSong[0];
    assert.equal(song.status, "GENERATING");
    assert.equal(song.audio_url, "");
    assert.deepEqual(await post(service, "/api/song/generate-custom", draft("gen_1")), created);
    assert.equal((await post(service, "/api/song/generate-custom", { ...draft("gen_1"), title: "Otro" })).status, 409);
    now += 1900;
    const refreshed = await (await service.songs()).json();
    assert.equal(refreshed.song[0].id, song.id);
    assert.equal(refreshed.song[0].status, "FINISHED");
    assert.equal(refreshed.song[0].audio_url, "/audio/azul.mp3");
    assert.equal(refreshed.songsRemaining, 4);
  } finally { await service.close(); }
});

test("the selected studio style takes priority over words in the description", async () => {
  let now = 1_800_000_000_000;
  const service = await start({ now: () => now });
  try {
    const cases = [
      ["Latino acústico: Ambiente cálido, íntimo y acústico", "brisa"],
      ["Electrónico / synth: Piano sobre un bajo electrónico", "orbita"],
      ["Jazz / piano: Ambiente de madrugada", "azul"]
    ];
    for (const [prompt, key] of cases) {
      const result = await post(service, "/api/song/generate-custom", { ...draft(key), prompt });
      assert.equal(result.status, 200);
      now += 2000;
      const state = await (await service.songs()).json();
      assert.equal(state.song[0].audio_url, "/audio/" + key + ".mp3");
      assert.equal(state.song[0].image_url, "/art/" + key + ".svg");
    }
  } finally { await service.close(); }
});

test("purchases, invalid requests and insufficient credits cannot duplicate or overdraw", async () => {
  const service = await start();
  try {
    for (let i = 0; i < 5; i++) assert.equal((await post(service, "/api/song/generate-custom", draft("g" + i))).status, 200);
    const insufficient = await post(service, "/api/song/generate-custom", draft("g6"));
    assert.equal(insufficient.status, 402);
    assert.equal(typeof insufficient.body.error, "string");
    const purchase = { requestId: "purchase_1", pack: "starter" };
    const bought = await post(service, "/api/payment/demo", purchase);
    assert.deepEqual(bought, { status: 200, body: { songsRemaining: 5 } });
    assert.deepEqual(await post(service, "/api/payment/demo", purchase), bought);
    assert.equal((await post(service, "/api/payment/demo", { ...purchase, pack: "other" })).status, 400);
    assert.equal((await post(service, "/api/song/generate-custom", draft("purchase_1"))).status, 409);
    for (const invalid of [{ ...draft("bad id") }, { ...draft("ok"), title: " " },
      { ...draft("ok"), prompt: "x".repeat(501) }, { ...draft("ok"), lyrics: "x".repeat(3001) }]) {
      assert.equal((await post(service, "/api/song/generate-custom", invalid)).status, 400);
    }
    const state = await (await service.songs()).json();
    assert.equal(state.songsRemaining, 5);
    assert.equal(state.song.length, 8);
  } finally { await service.close(); }
});

test("state and intent receipts persist across restarts, and only local origins are accepted", async () => {
  const scratch = await mkdtemp(join(tmpdir(), "sonora-test-"));
  console.log("Isolated test directory:", scratch);
  const distDirectory = join(scratch, "dist");
  await mkdir(distDirectory);
  await writeFile(join(distDirectory, "index.html"), "<html>Local studio</html>");
  await writeFile(join(distDirectory, "sample.mp3"), "0123456789");
  const options = { databasePath: join(scratch, "demo.sqlite"), distDirectory };
  let service = await start(options);
  const purchase = { requestId: "persistent", pack: "starter" };
  try {
    await post(service, "/api/payment/demo", purchase);
    assert.equal((await post(service, "/api/payment/demo", purchase, { origin: "https://example.com" })).status, 403);
    assert.equal(await statusWithHost(service.base + "/api/song/get-songs", "evil.example"), 403);
    const entry = { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" };
    const host = new URL(service.base).host;
    assert.equal(await statusWithHost(service.base + "/", host, entry), 200);
    for (const path of ["/generator", "/auth/login", "/auth/register", "/auth/verify", "/auth/google/callback",
      "/pricing", "/libreria", "/songpage/sample-azul", "/payment", "/payment/success"]) {
      assert.equal(await statusWithHost(service.base + path, host, entry), 200, path);
    }
    assert.equal(await statusWithHost(service.base + "/api/song/get-songs", host, entry), 403);
    assert.equal(await statusWithHost(service.base + "/", "evil.example", entry), 403);
    assert.equal((await post(service, "/api/payment/demo", { ...purchase, requestId: "foreign" }, entry)).status, 403);
    assert.equal((await fetch(service.base + "/demo.sqlite")).status, 404);
    const audio = await fetch(service.base + "/sample.mp3", { headers: { range: "bytes=2-5" } });
    assert.equal(audio.status, 206);
    assert.equal(await audio.text(), "2345");
    assert.match(await (await fetch(service.base + "/studio")).text(), /Local studio/);
  } finally { await service.close(); }
  service = await start(options);
  try {
    assert.deepEqual(await post(service, "/api/payment/demo", purchase), { status: 200, body: { songsRemaining: 10 } });
    assert.equal((await (await service.songs()).json()).songsRemaining, 10);
  } finally { await service.close(); }
});

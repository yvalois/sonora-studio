import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../server/index.mjs';

async function session(t) {
  let time = Date.now();
  const service = createApp({ databasePath: ':memory:', now: () => time });
  const server = service.app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    service.close();
  });
  const request = async (path, data, cookie = '', owner = '') => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', cookie, 'X-Studio-Account': owner },
      body: data ? JSON.stringify(data) : undefined
    });
    return { status: res.status, body: await res.json(), token: res.headers.get('set-cookie')?.split(';')[0] };
  };
  return { request, finish: () => { time += 2300; } };
}

const draft = { requestId: 'first', title: 'Faro', prompt: 'Jazz / piano: faro', lyrics: 'Faro',
  mode: 'lyrics', style: 'Jazz / piano', instruments: 'Piano', idea: '', voice: 'Femenina', instrumental: false };
const pack = { requestId: 'order', pack: 'plus', decision: 'approve' };

test('public catalog and protected account operations with logout', async t => {
  const { request } = await session(t);
  assert.equal((await request('song/get-songs')).status, 401);
  assert.equal((await request('payment/packages')).body.packs.length, 3);
  for (const [path, payload] of [['song/generate-custom', draft], ['payment/checkout', pack], ['payment/demo', pack], ['payment/receipt/order']]) {
    assert.equal((await request(path, payload)).status, 401);
  }
  const { token } = await request('auth/demo', {});
  assert.ok(token);
  assert.equal((await request('song/get-songs', null, token, 'other')).status, 401);
  assert.equal((await request('song/get-songs', null, token, 'demo')).body.songsRemaining, 5);
  await request('auth/logout', {}, token);
  assert.equal((await request('song/get-songs', null, token)).status, 401);
});

test('draft options, lyrics and balance belong to the active profile', async t => {
  const { request, finish } = await session(t);
  const { token } = await request('auth/demo', {});
  assert.equal((await request('song/generate-custom', draft, token)).status, 200);
  finish();
  const { body } = await request('song/get-songs', null, token);
  assert.equal(body.songsRemaining, 4);
  for (const field of ['idea', 'mode', 'instruments', 'voice', 'instrumental', 'style', 'lyrics', 'title']) {
    assert.equal(body.song[0][field], draft[field]);
  }
  assert.equal(body.song[0].status, 'FINISHED');
  const { ticket } = (await request('auth/google/start', { account: 'composer' })).body;
  const other = (await request('auth/google/callback', { ticket })).token;
  const fresh = (await request('song/get-songs', null, other)).body;
  assert.equal(fresh.songsRemaining, 5);
  assert.equal(fresh.song.length, 3);
  for (const invalid of [{ style: ['x'] }, { mode: 'invalid' }, { instruments: 'a'.repeat(181) }]) {
    assert.equal((await request('song/generate-custom', { ...draft, ...invalid }, other)).status, 400);
  }
  assert.deepEqual((await request('song/get-songs', null, other)).body, fresh);
  assert.equal((await request('song/generate-custom', draft, other)).status, 200);
  assert.deepEqual((await request('song/get-songs', null, token)).body, body);
});

test('approved and declined purchases are isolated and immutable across simultaneous retries', async t => {
  const { request } = await session(t);
  const { token } = await request('auth/demo', {});
  const checkouts = await Promise.all(Array.from({length: 12}, () => request('payment/checkout', pack, token)));
  for (const res of checkouts) {
    assert.equal(res.status, 200);
    assert.equal(res.body.songsRemaining, 20);
    assert.deepEqual(res.body, checkouts[0].body);
  }
  const declined = { ...pack, requestId: 'no', decision: 'decline' };
  assert.equal((await request('payment/checkout', declined, token)).body.creditsAdded, 0);
  assert.equal((await request('payment/checkout', { ...pack, requestId: 'no' }, token)).status, 409);
  assert.deepEqual((await request('payment/receipt/order', null, token)).body, checkouts[0].body);
  assert.equal((await request('song/get-songs', null, token)).body.songsRemaining, 20);
  const { ticket } = (await request('auth/google/start', { account: 'studio' })).body;
  const other = (await request('auth/google/callback', { ticket })).token;
  assert.equal((await request('payment/receipt/order', null, other)).status, 404);
});

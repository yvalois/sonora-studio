import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prependSongs } from '../src/store/songState.ts';

test('new songs appear first without duplicating a retried result', () => {
  const older = { id: '1', song_id: 'a', title: 'Older' };
  const newer = { id: '2', song_id: 'b', title: 'Newer' };
  const updated = { ...newer, title: 'Updated' };
  assert.deepEqual(prependSongs([older], [newer]), [newer, older]);
  assert.deepEqual(prependSongs([newer, older], [updated]), [updated, older]);
});

test('duplicate provider song identities are collapsed in incoming results', () => {
  const first = { id: '1', song_id: 'a' };
  const duplicate = { id: '2', song_id: 'a' };
  assert.deepEqual(prependSongs([], [first, duplicate]), [first]);
});

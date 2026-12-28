import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSongDraft, draftLyrics, validateSongForm } from '../src/store/songState.ts';

const form = {
  title: '', prompt: 'Una tarde junto al mar', lyrics: '', sound: 'Jazz / piano',
  instrumental: false, customStyle: false, mode: 'idea', voice: 'Femenina', instruments: 'Piano'
};

test('idea drafts are editable original text derived from the supplied idea', () => {
  const lyrics = draftLyrics('Una tarde junto al mar');
  assert.match(lyrics, /Una tarde junto al mar/i);
  assert.ok(lyrics.length > 30 && lyrics.length <= 3000);
  assert.equal(draftLyrics('   '), '');
});

test('creation uses a fallback title and preserves style, voice and local text', () => {
  const draft = buildSongDraft({ ...form, lyrics: 'Mi letra editable' });
  assert.ok(draft.title.length > 0);
  assert.match(draft.prompt, /^Jazz \/ piano/);
  assert.equal(draft.voice, 'Femenina');
  assert.equal(draft.instruments, 'Piano');
  assert.equal(draft.lyrics, 'Mi letra editable');
  assert.equal(draft.mode, 'idea');
  assert.equal(draft.instrumental, false);
});

test('instrumental mode omits lyrics and voice and validates only relevant inputs', () => {
  const value = { ...form, instrumental: true, lyrics: 'Texto previo', mode: 'lyrics' };
  const draft = buildSongDraft(value);
  assert.equal(draft.lyrics, '');
  assert.equal(draft.voice, '');
  assert.deepEqual(validateSongForm(value), {});
  assert.ok(validateSongForm({ ...form, mode: 'lyrics' }).lyrics);
  assert.ok(validateSongForm({ ...form, prompt: ' ' }).prompt);
  assert.ok(validateSongForm({ ...form, customStyle: true, sound: ' ' }).sound);
});

test('lyrics mode ignores the hidden idea left from a previous tab', () => {
  const draft = buildSongDraft({ ...form, mode: 'lyrics', prompt: 'Idea anterior', lyrics: 'Una luz en el camino' });
  assert.match(draft.prompt, /Una luz en el camino/);
  assert.equal(draft.idea, '');
  assert.doesNotMatch(draft.prompt, /Idea anterior/);
});

test('an untitled lyric takes the first sung line without a section label or the next line', () => {
  const lyrics = '[Verso 1]\nUna ventana abierta al mar\nLa tarde deja su luz de sal';
  const value = { ...form, mode: 'lyrics', lyrics };
  assert.equal(buildSongDraft(value).title, 'Una ventana abierta al mar');
  assert.equal(buildSongDraft({ ...value, title: 'Mi título' }).title, 'Mi título');
  assert.equal(buildSongDraft(value).lyrics, lyrics);
});

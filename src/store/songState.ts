export function prependSongs<T extends { id: string; song_id: string }>(existing: T[], incoming: T[]): T[] {
  const seenIds = new Set<string>();
  const seenSongIds = new Set<string>();
  return [...incoming, ...existing].filter((song) => {
    if (seenIds.has(song.id) || seenSongIds.has(song.song_id)) return false;
    seenIds.add(song.id);
    seenSongIds.add(song.song_id);
    return true;
  });
}

export type StudioForm = {
  title: string;
  prompt: string;
  lyrics: string;
  sound: string;
  instrumental: boolean;
  customStyle: boolean;
  mode: 'idea' | 'lyrics';
  voice: string;
  instruments: string;
};

export function draftLyrics(idea: string): string {
  const subject = idea.trim().replace(/\s+/g, ' ').slice(0, 100);
  if (!subject) return '';
  return [
    '[Verso 1]',
    subject,
    'La luz se queda un poco más,',
    'y el viento aprende a regresar.',
    '',
    '[Coro]',
    'Deja que el día encuentre su voz,',
    'que cada paso guarde el sol.',
    '',
    '[Verso 2]',
    'Entre caminos por descubrir,',
    'hay un recuerdo que quiere vivir.'
  ].join('\n');
}

export function validateSongForm(form: StudioForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if ((form.mode === 'idea' || form.instrumental) && !form.prompt.trim()) {
    errors.prompt = 'Describe la idea musical.';
  }
  if (form.mode === 'lyrics' && !form.instrumental && !form.lyrics.trim()) {
    errors.lyrics = 'Escribe la letra de tu canción.';
  }
  if (!form.sound.trim()) errors.sound = 'Selecciona o escribe un estilo.';
  return errors;
}

export function buildSongDraft(form: StudioForm) {
  const style = form.sound.trim().slice(0, 80);
  const idea = form.mode === 'idea' || form.instrumental ? form.prompt.trim().slice(0, 500) : '';
  const lyrics = form.instrumental ? '' : form.lyrics.trim().slice(0, 3000);
  const description = idea || lyrics.replace(/\s+/g, ' ') || style;
  const opening = (idea || lyrics).split(/\r?\n/)
    .map(line => line.replace(/^\s*\[[^\]]+\]\s*/, '').trim())
    .find(Boolean);
  const title = form.title.trim().slice(0, 100) ||
    (opening || style).split(/\s+/).slice(0, 6).join(' ').slice(0, 70) || 'Nueva canción';
  return {
    title,
    prompt: (style + ': ' + description).slice(0, 500),
    lyrics,
    instrumental: form.instrumental,
    mode: form.mode,
    voice: form.instrumental ? '' : form.voice.trim().slice(0, 40),
    instruments: form.instruments.trim().slice(0, 180),
    style,
    idea
  };
}

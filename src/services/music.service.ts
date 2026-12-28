import api from '@/lib/axios';
import type { Song, SongDraft } from '@/types/song';

type LibraryResponse = { song: Song[]; songsRemaining: number };
type CreateResponse = { generatedSong: Song[]; songsRemaining: number };

export const musicService = {
  getSongs: async () => (await api.get<LibraryResponse>('/song/get-songs')).data,
  createSong: async (draft: SongDraft, requestId: string) =>
    (await api.post<CreateResponse>('/song/generate-custom', { ...draft, requestId })).data
};

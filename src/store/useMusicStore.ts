import { create } from 'zustand';
import { toast } from 'react-hot-toast';
import { getApiError } from '@/lib/axios';
import { musicService } from '@/services/music.service';
import type { Song, SongDraft, StudioSong } from '@/types/song';
import { prependSongs, type StudioForm } from './songState';
import { useAuthStore } from './useAuthStore';

type Form = StudioForm;

type MusicState = {
  songs: StudioSong[];
  currentSong: StudioSong | null;
  currentTime: number;
  isPlaying: boolean;
  isGenerating: boolean;
  songsLoading: boolean;
  songsError: string | null;
  resetMusic: () => void;
  audio: HTMLAudioElement | null;
  form: Form;
  setForm: (form: Partial<Form>) => void;
  fetchSongs: () => Promise<void>;
  generateSong: (draft: SongDraft) => Promise<boolean>;
  playSong: (song: StudioSong) => void;
  pause: () => void;
  resume: () => void;
  seek: (time: number) => void;
  closeSong: () => void;
  setBalance: (count: number) => void;
};

let pollTimer: ReturnType<typeof setTimeout> | undefined;
let fetching: Promise<void> | null = null;
let revision = 0;
let sessionEpoch = 0;
let pending: { fingerprint: string; requestId: string } | null = null;

function localAsset(url: string, fallback = ''): string {
  if (typeof url !== 'string' || !url.startsWith('/') || url.includes('\\')) return fallback;
  try {
    return new URL(url, window.location.origin).origin === window.location.origin ? url : fallback;
  } catch {
    return fallback;
  }
}

function formatSong(song: Song): StudioSong {
  return {
    id: song.id, song_id: song.song_id, title: song.title, tags: song.tags ?? [],
    status: song.status, audioUrl: localAsset(song.audio_url),
    image: localAsset(song.image_url, '/sonora.svg'),
    duration: song.duration > 1000 ? song.duration : song.duration * 1000,
    lyrics: song.lyrics ?? '', mode: song.mode, voice: song.voice, instruments: song.instruments,
    style: song.style, idea: song.idea, instrumental: song.instrumental, isGenerating: song.status === 'GENERATING',
    isPlaying: false, isCurrentSong: false
  };
}

export const useMusicStore = create<MusicState>((set, get) => {
  const playback = (song: StudioSong, audio: HTMLAudioElement) => {
    set((state) => ({
      audio, currentSong: song, currentTime: audio.currentTime, isPlaying: true,
      songs: state.songs.map((item) => ({
        ...item, isCurrentSong: item.song_id === song.song_id,
        isPlaying: item.song_id === song.song_id
      }))
    }));
  };

  return {
    songs: [], currentSong: null, currentTime: 0, isPlaying: false, isGenerating: false, audio: null,
    songsLoading: false, songsError: null,
    form: { title: '', prompt: '', lyrics: '', sound: 'Latino acústico', instrumental: false,
      customStyle: false, mode: 'idea', voice: 'Sin preferencia', instruments: '' },
    resetMusic: () => {
      revision += 1;
      sessionEpoch += 1;
      fetching = null;
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = undefined;
      pending = null;
      get().audio?.pause();
      set({ songs: [], currentSong: null, currentTime: 0, isPlaying: false, audio: null,
        songsLoading: false, songsError: null, isGenerating: false,
        form: { title: '', prompt: '', lyrics: '', sound: 'Latino acústico', instrumental: false,
          customStyle: false, mode: 'idea', voice: 'Sin preferencia', instruments: '' } });
    },
    setForm: (form) => set((state) => ({ form: { ...state.form, ...form } })),
    setBalance: (count) => {
      revision += 1;
      useAuthStore.getState().updateSongCount(count);
    },

    fetchSongs: async () => {
      if (fetching) return fetching;
      const startedAt = revision;
      set({ songsLoading: true, songsError: null });
      const request = (async () => {
        try {
          const data = await musicService.getSongs();
          if (startedAt !== revision) return;
          const active = get().currentSong;
          const rows = prependSongs([], data.song.map(formatSong)).map((song) => ({
            ...song, isCurrentSong: song.song_id === active?.song_id,
            isPlaying: song.song_id === active?.song_id && get().isPlaying
          }));
          const refreshed = rows.find((song) => song.song_id === active?.song_id);
          set({ songs: rows, ...(refreshed ? { currentSong: refreshed } : {}) });
          useAuthStore.getState().updateSongCount(data.songsRemaining);
        } catch (error) {
          if (startedAt === revision) set({ songsError: getApiError(error) });
        }
      })().finally(() => {
        if (fetching !== request) return;
        fetching = null;
        set({ songsLoading: false });
        if (pollTimer) clearTimeout(pollTimer);
        if (get().songs.some((song) => song.isGenerating)) {
          pollTimer = setTimeout(() => void get().fetchSongs(), 1800);
        }
      });
      fetching = request;
      return request;
    },

    generateSong: async (draft) => {
      if (get().isGenerating) return false;
      const fingerprint = JSON.stringify(draft);
      if (!pending || pending.fingerprint !== fingerprint) {
        pending = { fingerprint, requestId: crypto.randomUUID() };
      }
      const startedIn = sessionEpoch;
      set({ isGenerating: true });
      try {
        const data = await musicService.createSong(draft, pending.requestId);
        if (startedIn !== sessionEpoch) return false;
        revision += 1;
        const incoming = data.generatedSong.map(formatSong);
        set((state) => ({ songs: prependSongs(state.songs, incoming) }));
        useAuthStore.getState().updateSongCount(data.songsRemaining);
        pending = null;
        toast.success('Vista previa añadida a la biblioteca.');
        if (pollTimer) clearTimeout(pollTimer);
        pollTimer = setTimeout(() => void get().fetchSongs(), 1800);
        return true;
      } catch (error) {
        if (startedIn === sessionEpoch) { toast.error(getApiError(error)); void get().fetchSongs(); }
        return false;
      } finally {
        if (startedIn === sessionEpoch) set({ isGenerating: false });
      }
    },

    playSong: (song) => {
      if (song.isGenerating || !song.audioUrl) return;
      const previous = get().audio;
      if (get().currentSong?.song_id === song.song_id && previous) {
        get().resume();
        return;
      }
      previous?.pause();
      const audio = new Audio(song.audioUrl);
      audio.ontimeupdate = () => { if (get().audio === audio) set({ currentTime: audio.currentTime }); };
      audio.onended = () => { if (get().audio === audio) { get().pause(); get().seek(0); } };
      audio.onerror = () => {
        if (get().audio === audio) { get().pause(); toast.error('No se pudo reproducir la vista previa.'); }
      };
      playback(song, audio);
      void audio.play().catch(() => {
        if (get().audio === audio) { get().pause(); toast.error('No se pudo reproducir la vista previa.'); }
      });
    },
    pause: () => {
      get().audio?.pause();
      set((state) => ({ isPlaying: false, songs: state.songs.map((song) => ({ ...song, isPlaying: false })) }));
    },
    resume: () => {
      const { audio, currentSong } = get();
      if (!audio || !currentSong) return;
      playback(currentSong, audio);
      void audio.play().catch(() => {
        if (get().audio === audio) { get().pause(); toast.error('No se pudo reproducir la vista previa.'); }
      });
    },
    seek: (time) => {
      const audio = get().audio;
      if (!audio || !Number.isFinite(time)) return;
      audio.currentTime = Math.max(0, Math.min(time, Number.isFinite(audio.duration) ? audio.duration : time));
      set({ currentTime: audio.currentTime });
    },
    closeSong: () => {
      get().audio?.pause();
      set((state) => ({
        audio: null, currentSong: null, currentTime: 0, isPlaying: false,
        songs: state.songs.map((song) => ({ ...song, isCurrentSong: false, isPlaying: false }))
      }));
    }
  };
});

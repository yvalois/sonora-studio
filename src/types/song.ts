export type Song = {
  id: string;
  song_id: string;
  title: string;
  tags: string[];
  status: 'GENERATING' | 'FINISHED';
  audio_url: string;
  image_url: string;
  duration: number;
  lyrics: string;
  mode?: 'idea' | 'lyrics';
  voice?: string;
  instruments?: string;
  style?: string;
  idea?: string;
  instrumental?: boolean;
};

export type StudioSong = {
  id: string;
  song_id: string;
  title: string;
  tags: string[];
  status: Song['status'];
  audioUrl: string;
  image: string;
  duration: number;
  lyrics: string;
  mode?: 'idea' | 'lyrics';
  voice?: string;
  instruments?: string;
  style?: string;
  idea?: string;
  instrumental?: boolean;
  isGenerating: boolean;
  isPlaying: boolean;
  isCurrentSong: boolean;
};

export type SongDraft = {
  title: string;
  prompt: string;
  lyrics?: string;
  instrumental: boolean;
  mode?: 'idea' | 'lyrics';
  voice?: string;
  instruments?: string;
  style?: string;
  idea?: string;
};

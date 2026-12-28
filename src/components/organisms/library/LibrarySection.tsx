import { useEffect, useState } from 'react';
import { Search, Library, RefreshCw } from 'lucide-react';
import { LibrarySongItem } from '@/components/molecules/library/SongItem';
import { useMusicStore } from '@/store/useMusicStore';
import type { StudioSong } from '@/types/song';

type LibrarySectionProps = { maxHeight: string; minHeight: string };

export default function LibrarySection(_: LibrarySectionProps) {
  const [search, setSearch] = useState('');
  const { songs, fetchSongs, playSong, isPlaying, pause, songsLoading, songsError } = useMusicStore();
  useEffect(() => { void fetchSongs(); }, [fetchSongs]);
  const query = search.trim().toLocaleLowerCase('es');
  const filtered = songs.filter((song) => [song.title, ...song.tags, song.style || ''].join(' ').toLocaleLowerCase('es').includes(query));
  function toggle(song: StudioSong) {
    if (isPlaying && song.isCurrentSong) pause();
    else playSong(song);
  }
  return (
    <section className="studio-library" aria-labelledby="library-title">
      <div className="studio-library-heading">
        <h2 id="library-title">Biblioteca</h2>
        <span className="studio-badge"><Library size={14} /> {songs.length} vistas previas</span>
      </div>
      <label className="studio-search">
        <Search size={17} />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título o estilo" aria-label="Buscar en la biblioteca" />
      </label>
      {songsError && <div role="alert" className="mb-3 text-sm text-red-800">
        <p>{songsError}</p><button className="studio-example" onClick={() => void fetchSongs()}><RefreshCw size={14} /> Reintentar</button>
      </div>}
      <div className="space-y-3">
        {filtered.map((song) => <LibrarySongItem key={song.id} title={song.title} subtitle={song.style || song.tags.join(' · ')}
          imageUrl={song.image} author="Estudio local" duration={song.duration}
          id={song.id} isPlaying={song.isPlaying} isGenerating={song.isGenerating}
          isCurrentSong={song.isCurrentSong} audioUrl={song.audioUrl} onClick={() => toggle(song)} />)}
        {filtered.length === 0 && !songsError && <p className="py-6 text-center text-sm text-slate-500">
          {songsLoading ? 'Cargando biblioteca…' : query ? 'No hay resultados para tu búsqueda.' : 'Aún no hay vistas previas.'}
        </p>}
      </div>
    </section>
  );
}

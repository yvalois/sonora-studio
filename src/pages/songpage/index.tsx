import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Pause, Play } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import '@/pages/generator/studio.css';

export default function SongDetail() {
  const { id } = useParams();
  const { songs, fetchSongs, songsLoading, songsError, currentSong, isPlaying, playSong, pause } = useMusicStore();
  useEffect(() => { void fetchSongs(); }, [fetchSongs, id]);
  const song = songs.find((item) => item.id === id || item.song_id === id);
  const playing = !!song && currentSong?.song_id === song.song_id && isPlaying;

  return (
    <section className="sonora-detail">
      <Link to="/libreria" className="sonora-back"><ArrowLeft size={17} /> Volver a la biblioteca</Link>
      {!song ? (
        <section className="sonora-detail-card sonora-detail-body" aria-live="polite">
          <h1>{songsLoading ? 'Cargando canción…' : songsError ? 'No se pudo cargar la canción' : 'Canción no encontrada'}</h1>
          {songsError && <><p>{songsError}</p><button className="studio-primary" onClick={() => void fetchSongs()}>Reintentar</button></>}
          {!songsLoading && !songsError && <p>Esta canción no está disponible en tu biblioteca local.</p>}
        </section>
      ) : (
        <article className="sonora-detail-card">
          <header className="sonora-detail-hero">
            <img src={song.image} alt={'Portada de ' + song.title} />
            <div>
              <p className="studio-kicker">SONORA / VISTA PREVIA LOCAL</p>
              <h1>{song.title}</h1>
              <p>{song.tags.join(' · ') || 'Estudio local'}</p>
            </div>
            <div className="sonora-detail-actions">
              <button type="button" className="studio-primary" disabled={song.isGenerating || !song.audioUrl}
                onClick={() => playing ? pause() : playSong(song)}>
                {playing ? <Pause size={17} /> : <Play size={17} />} {playing ? 'Pausar' : 'Reproducir'}
              </button>
              {song.audioUrl && !song.isGenerating && <a href={song.audioUrl} download={song.title + '.mp3'}>
                <Download size={17} /> Descargar muestra
              </a>}
            </div>
          </header>
          <div className="sonora-detail-body">
            <h2>Detalles</h2>
            <dl className="sonora-meta">
              <div><dt>Estilo</dt><dd>{song.style || song.tags.join(', ') || 'Sin especificar'}</dd></div>
              <div><dt>Duración</dt><dd>{Math.floor(song.duration / 60000)}:{String(Math.floor(song.duration / 1000) % 60).padStart(2, '0')}</dd></div>
              {song.voice && <div><dt>Voz preferida</dt><dd>{song.voice}</dd></div>}
              {song.instruments && <div><dt>Instrumentos</dt><dd>{song.instruments}</dd></div>}
              {song.mode && <div><dt>Modo</dt><dd>{song.mode === 'idea' ? 'Tu idea a canción' : 'Tu letra a canción'}</dd></div>}
              {song.instrumental && <div><dt>Formato</dt><dd>Instrumental</dd></div>}
            </dl>
            {song.idea && <><h2>Idea musical</h2><p>{song.idea}</p></>}
            <h2>Letra</h2>
            <p>{song.lyrics || 'Esta canción no tiene letra guardada.'}</p>
            <p className="studio-disclaimer">Audio de muestra instrumental local. La letra y la voz se guardan como preferencias de la demo.</p>
          </div>
        </article>
      )}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, PauseCircle, PlayCircle, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import '@/pages/generator/studio.css';

const bars = Array.from({ length: 48 }, (_, index) => 8 + ((index * 17 + 11) % 23));

function formatTime(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(safe / 60) + ':' + String(safe % 60).padStart(2, '0');
}

export default function AudioPlayerV2() {
  const { songs, currentSong, currentTime, isPlaying, playSong, pause, resume, seek, audio, closeSong } = useMusicStore();
  const [volume, setVolume] = useState(1);
  const [previousVolume, setPreviousVolume] = useState(1);
  useEffect(() => { if (audio) audio.volume = volume; }, [audio, volume]);
  if (!currentSong) return null;
  const ready = songs.filter((song) => !song.isGenerating && song.audioUrl);
  const index = ready.findIndex((song) => song.song_id === currentSong.song_id);
  const duration = currentSong.duration / 1000;
  function toggleMute() {
    if (volume > 0) { setPreviousVolume(volume); setVolume(0); }
    else setVolume(previousVolume || 1);
  }
  return (
    <section className="studio-player" aria-label="Reproductor de vista previa">
      <div className="studio-player-track">
        <img src={currentSong.image || '/sonora.svg'} alt="" />
        <div className="min-w-0">
          <Link className="block truncate font-semibold hover:underline" to={'/songpage/' + encodeURIComponent(currentSong.id)}>
            {currentSong.title}
          </Link>
          <span className="text-xs text-teal-100">Muestra instrumental</span>
        </div>
      </div>
      <div className="studio-player-controls">
        <button aria-label="Anterior" disabled={index <= 0} onClick={() => playSong(ready[index - 1])}><SkipBack size={20} /></button>
        <button aria-label={isPlaying ? 'Pausar' : 'Reproducir'} onClick={isPlaying ? pause : resume}>
          {isPlaying ? <PauseCircle size={32} /> : <PlayCircle size={32} />}
        </button>
        <button aria-label="Siguiente" disabled={index < 0 || index >= ready.length - 1}
          onClick={() => playSong(ready[index + 1])}><SkipForward size={20} /></button>
        <div className="studio-wave">
          <div className="sonora-wave-bars" aria-hidden="true">
            {bars.map((height, i) => <i key={i} style={{ height: height + 'px', opacity: i / bars.length <= currentTime / duration ? 1 : .4 }} />)}
          </div>
          <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 1)}
            aria-label="Progreso de la vista previa" onChange={(e) => seek(Number(e.target.value))} />
        </div>
        <span className="text-xs tabular-nums">{formatTime(currentTime)} / {formatTime(duration)}</span>
      </div>
      <div className="studio-player-options">
        <div className="studio-volume">
          <button type="button" aria-label={volume ? 'Silenciar' : 'Activar sonido'} onClick={toggleMute}>
            {volume ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <input type="range" min={0} max={1} step={0.01} value={volume} aria-label="Volumen"
            onChange={(e) => setVolume(Number(e.target.value))} />
        </div>
        <a href={currentSong.audioUrl} download={currentSong.title + '.mp3'} aria-label="Descargar vista previa"><Download size={18} /></a>
        <button onClick={closeSong} aria-label="Cerrar reproductor"><X size={20} /></button>
      </div>
    </section>
  );
}

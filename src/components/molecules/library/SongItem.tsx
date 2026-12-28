import { Play, Pause, Download, LoaderCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type LibrarySongItemProps = {
  title: string; subtitle: string; imageUrl: string; author: string; duration: number;
  id: string; isGenerating: boolean; audioUrl: string; isPlaying?: boolean;
  isCurrentSong?: boolean; onClick?: () => void;
};

export function LibrarySongItem({ title, subtitle, imageUrl, duration, id, isGenerating,
  audioUrl, isPlaying, isCurrentSong, onClick }: LibrarySongItemProps) {
  const navigate = useNavigate();
  const seconds = Math.floor(duration / 1000);
  const time = Number.isFinite(seconds) && seconds >= 0
    ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '—';
  return (
    <article className={'studio-song-row ' + (isCurrentSong ? 'current' : '')}>
      <button type="button" className="studio-cover-button" disabled={isGenerating || !audioUrl}
        onClick={onClick} aria-label={(isPlaying ? 'Pausar ' : 'Reproducir ') + title}>
        <img src={imageUrl || '/sonora.svg'} alt="" />
        <span>{isGenerating ? <LoaderCircle className="animate-spin" size={19} /> :
          isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}</span>
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={() => navigate('/songpage/' + encodeURIComponent(id))}>
        <span className="block truncate font-semibold text-slate-800">{title}</span>
        <span className="block truncate text-sm text-slate-500">{isGenerating ? 'Preparando vista previa…' : subtitle}</span>
      </button>
      <span className="hidden text-sm text-slate-500 sm:block">{isGenerating ? 'En curso' : time}</span>
      {audioUrl && !isGenerating && <a href={audioUrl} download={title + '.mp3'} className="rounded-lg p-2 text-teal-800 hover:bg-teal-50"
        aria-label={'Descargar ' + title}><Download size={17} /></a>}
    </article>
  );
}

import { Link } from 'react-router-dom';
import { useMusicStore } from '@/store/useMusicStore';

export default function SongInfo() {
  const song = useMusicStore((state) => state.currentSong);
  if (!song) return null;
  return (
    <aside className="studio-detail">
      <img src={song.image || '/sonora.svg'} alt="" className="aspect-square w-full rounded-xl object-cover" />
      <p className="studio-kicker mt-4">VISTA PREVIA LOCAL</p>
      <h2 className="mt-1 text-xl font-semibold">{song.title}</h2>
      <p className="mt-1 text-sm text-slate-500">{song.tags.join(' · ')}</p>
      <Link className="studio-example mt-3 inline-block" to={'/songpage/' + encodeURIComponent(song.id)}>Ver detalles</Link>
      {song.lyrics && <div className="mt-5"><h3 className="font-semibold">Letra</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{song.lyrics}</p></div>}
    </aside>
  );
}

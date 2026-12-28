import { useEffect, useRef, useState } from 'react';
import { ArrowRight, AudioLines, Disc3, Headphones, Pause, PenLine, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import { useMusicStore } from '@/store/useMusicStore';
import { getApiError } from '@/lib/axios';
import { PlanCards } from '@/pages/pricing';
import './home.css';

const examples = [
  { id: 'brisa', title: 'Brisa del sur', style: 'Latino acústico' },
  { id: 'orbita', title: 'Órbita', style: 'Electrónica' },
  { id: 'azul', title: 'Azul de madrugada', style: 'Jazz · Piano' }
];

function SampleRow() {
  const preview = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState('');
  const active = useMusicStore(s => s.isPlaying);

  useEffect(() => {
    if (active) preview.current?.pause();
  }, [active]);

  function listen(id: string) {
    const player = preview.current;
    if (!player) return;
    if (playing === id) { player.pause(); return; }
    useMusicStore.getState().pause();
    player.src = '/audio/' + id + '.mp3';
    void player.play().then(() => setPlaying(id)).catch(error => {
      if (error.name !== 'AbortError') toast.error('No se pudo escuchar la muestra.');
    });
  }

  return <section aria-label="Muestras instrumentales" className="home-samples">
    <audio ref={preview} onPause={event => { if (event.currentTarget.paused) setPlaying(''); }}
      onEnded={() => setPlaying('')} />
    {examples.map(({ id, title, style }) => <button key={id}
      onClick={() => listen(id)} aria-label={(playing === id ? 'Pausar ' : 'Escuchar ') + title}>
      <img alt="" src={'/art/' + id + '.svg'} />
      <span><strong>{title}</strong><small>{style} · 0:12</small></span>
      <i>{playing === id ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}</i>
    </button>)}
  </section>;
}

export default function HomePage() {
  const { user, demo } = useAuthStore();
  const [busy, setBusy] = useState(false);
  async function start() {
    setBusy(true);
    try { await demo(); } catch (error) { toast.error(getApiError(error)); setBusy(false); }
  }
  return <div className="sonora-home">
    <header className="home-stage">
      <img className="home-mic" src="/art/studio-mic.png" alt="" />
      <div className="home-copy">
        <span className="home-label"><AudioLines size={20} /> Sonora Studio</span>
        <h1>Convierte tu idea<br />en <em>una canción.</em></h1>
        <p>Escribe una letra, elige un estilo y escucha una muestra instrumental en tu estudio.</p>
        <div className="home-actions">
          <Link className="home-create" to="/generator">Crear canción <ArrowRight size={18} /></Link>
          <Link className="home-prices" to="/pricing">Ver planes</Link>
        </div>
        {!user && <button className="home-guest" onClick={start} disabled={busy}>
          {busy ? 'Entrando…' : 'Probar como invitado'}</button>}
      </div>
    </header>
    <section className="home-section">
      <h2>Escucha los tres estilos</h2>
      <SampleRow />
    </section>
    <section className="home-section">
      <h2>De la primera línea a tu biblioteca</h2>
      <div className="home-steps">
        <article><PenLine /><h3>Escribe</h3><p>Empieza con tu letra o convierte una idea en un borrador editable.</p></article>
        <article><Disc3 /><h3>Define el sonido</h3><p>Guarda tus preferencias de voz e instrumentos y elige el estilo de la muestra.</p></article>
        <article><Headphones /><h3>Escucha y guarda</h3><p>Vuelve a tus letras, reproduce las muestras y descarga los audios.</p></article>
      </div>
    </section>
    <section className="home-section">
      <h2>Planes de créditos</h2>
      <p>Cada vista previa usa un crédito. Los precios son ilustrativos y las compras se simulan.</p>
      <PlanCards />
    </section>
    <footer>Sonora Studio · Demo local sin cobros ni generación de audio en vivo.</footer>
  </div>;
}

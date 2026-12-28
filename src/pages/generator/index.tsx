import FloatingForm from '@/components/molecules/FloatingForm';
import LibrarySection from '@/components/organisms/library/LibrarySection';
import SongInfo from '@/components/molecules/SongInfo';
import { useMusicStore } from '@/store/useMusicStore';

export default function GeneratorPage() {
  const currentSong = useMusicStore((state) => state.currentSong);
  return (
    <div className="studio-workspace studio-generator">
      <header className="studio-heading">
        <p className="studio-kicker">SONORA / ESTUDIO</p>
        <h1>Crea tu música</h1>
        <p>Explora ideas, guarda letras y escucha muestras instrumentales locales.</p>
      </header>
      <div className="studio-columns">
        <div className="studio-flow">
          <FloatingForm />
          <div className="sonora-library-column">
            <LibrarySection minHeight="" maxHeight="" />
            {currentSong && <SongInfo />}
          </div>
        </div>
      </div>
    </div>
  );
}

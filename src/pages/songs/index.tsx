import LibrarySection from '@/components/organisms/library/LibrarySection';

export default function Songs() {
  return (
    <div className="studio-workspace">
      <header className="studio-heading">
        <p className="studio-kicker">SONORA / ARCHIVO</p>
        <h1>Biblioteca</h1>
        <p>Tus vistas previas guardadas en la demo local.</p>
      </header>
      <LibrarySection minHeight="" maxHeight="" />
    </div>
  );
}

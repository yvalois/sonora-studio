import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Mic2, Search, Sparkles, SlidersHorizontal } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import { useAuthStore } from '@/store/useAuthStore';
import { buildSongDraft, draftLyrics, validateSongForm } from '@/store/songState';
import '@/pages/generator/studio.css';

const styles = [
  'Latino acústico', 'Electrónico / synth', 'Jazz / piano', 'Pop', 'Rock',
  'Reguetón', 'Salsa', 'Cumbia', 'Hip hop', 'Lo-fi', 'Folk', 'Clásica'
];
const voices = ['Sin preferencia', 'Femenina', 'Masculina', 'Coral'];

export default function FloatingForm() {
  const { form, setForm, generateSong, isGenerating } = useMusicStore();
  const credits = useAuthStore((state) => state.songCount);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [styleQuery, setStyleQuery] = useState('');
  const [stylesOpen, setStylesOpen] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: typeof form[K]) {
    setForm({ [key]: value });
    setErrors((previous) => ({ ...previous, [key]: '' }));
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const nextErrors = validateSongForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const created = await generateSong(buildSongDraft(form));
    if (created) {
      setForm({ title: '', prompt: '', lyrics: '' });
      setErrors({});
      setStyleQuery('');
      setStylesOpen(false);
    }
  }

  const visibleStyles = styles.filter((style) =>
    style.toLocaleLowerCase('es').includes(styleQuery.trim().toLocaleLowerCase('es')));

  return (
    <section className="studio-form sonora-create" aria-labelledby="create-title">
      <div className="studio-form-heading">
        <div className="studio-icon"><SlidersHorizontal size={20} /></div>
        <div><p className="studio-kicker">ESTUDIO DE CREACIÓN</p><h2 id="create-title">Nueva canción</h2></div>
      </div>
      <div className="studio-tabs" role="tablist" aria-label="Modo de creación">
        {([['idea', 'Tu idea a canción'], ['lyrics', 'Tu letra a canción']] as const).map(([mode, label]) => (
          <button key={mode} type="button" role="tab" aria-selected={form.mode === mode}
            className={form.mode === mode ? 'active' : ''} onClick={() => { update('mode', mode); setErrors({}); }}>
            {label}
          </button>
        ))}
      </div>
      <form className="sonora-form-body" onSubmit={handleCreate}>
        <label className="studio-field">
          <span>Título <em>Opcional</em></span>
          <input value={form.title} maxLength={100} placeholder="Se asignará uno si lo dejas vacío"
            onChange={(event) => update('title', event.target.value)} />
        </label>
        <label className="sonora-switch">
          <span><strong>Instrumental</strong><small>Sin letra ni selección de voz</small></span>
          <input type="checkbox" checked={form.instrumental}
            onChange={(event) => { update('instrumental', event.target.checked); setErrors({}); }} />
        </label>
        {(form.mode === 'idea' || form.instrumental) && (
          <label className="studio-field">
            <span>{form.instrumental ? 'Describe la música' : 'Describe tu idea'}</span>
            <textarea value={form.prompt} maxLength={500} rows={3}
              placeholder="Por ejemplo, una tarde tranquila junto al mar…"
              onChange={(event) => update('prompt', event.target.value)} />
            {errors.prompt && <small role="alert">{errors.prompt}</small>}
          </label>
        )}
        {!form.instrumental && (
          <div className="studio-field">
            <div className="sonora-field-heading"><label htmlFor="studio-lyrics">Letra</label>
              <span>{form.lyrics.length}/3000</span></div>
            <textarea id="studio-lyrics" value={form.lyrics} maxLength={3000} rows={4}
              placeholder={form.mode === 'idea' ? 'Escribe o crea un borrador local editable…' : 'Escribe aquí tu letra…'}
              onChange={(event) => update('lyrics', event.target.value)} />
            {form.mode === 'idea' && <button type="button" className="studio-example"
              disabled={!form.prompt.trim()} onClick={() => update('lyrics', draftLyrics(form.prompt))}>
              <Sparkles size={14} /> {form.lyrics ? 'Reemplazar con borrador local' : 'Crear borrador local'}
            </button>}
            {errors.lyrics && <small role="alert">{errors.lyrics}</small>}
          </div>
        )}
        <div className="studio-field">
          <div className="sonora-field-heading"><span>Estilo musical</span>
            <button type="button" className="studio-example" onClick={() => setStylesOpen(!stylesOpen)}
              aria-expanded={stylesOpen}>{stylesOpen ? 'Cerrar lista' : 'Buscar estilos'}</button></div>
          {stylesOpen && <label className="studio-search"><Search size={16} />
            <input type="search" value={styleQuery} onChange={(event) => setStyleQuery(event.target.value)}
              placeholder="Buscar estilo" aria-label="Buscar estilo musical" /></label>}
          <div className="sonora-chips">
            {(stylesOpen ? visibleStyles : styles.filter((style, i) =>
              i < 3 || (!form.customStyle && style === form.sound))).map((style) => (
              <button key={style} type="button" aria-pressed={!form.customStyle && form.sound === style}
                className={'studio-chip ' + (!form.customStyle && form.sound === style ? 'selected' : '')}
                onClick={() => { setForm({ sound: style, customStyle: false }); setErrors({}); }}>
                {!form.customStyle && form.sound === style && <Check size={13} />}{style}
              </button>
            ))}
            <button type="button" className={'studio-chip ' + (form.customStyle ? 'selected' : '')}
              aria-pressed={form.customStyle} onClick={() => {
                if (!form.customStyle) setForm({ customStyle: true, sound: '' });
              }}>
              Personalizado
            </button>
          </div>
          {stylesOpen && !visibleStyles.length && <p className="sonora-hint">No hay estilos coincidentes. Puedes escribir uno personalizado.</p>}
          {form.customStyle && <input aria-label="Estilo personalizado" maxLength={80} value={form.sound}
            placeholder="Escribe tu estilo" onChange={(event) => update('sound', event.target.value)} />}
          {errors.sound && <small role="alert">{errors.sound}</small>}
        </div>
        <label className="studio-field">
          <span>Instrumentos <em>Opcional</em></span>
          <input value={form.instruments} maxLength={180} placeholder="Guitarra, piano, percusión…"
            onChange={(event) => update('instruments', event.target.value)} />
        </label>
        {!form.instrumental && <label className="studio-field">
          <span><Mic2 size={14} /> Preferencia de voz</span>
          <select value={form.voice} onChange={(event) => update('voice', event.target.value)}>
            {voices.map((voice) => <option key={voice}>{voice}</option>)}
          </select>
        </label>}
        <div className="studio-form-footer">
          <p>{credits === null ? 'Consultando créditos…' : credits + ' créditos disponibles'}<br />
            <span>1 crédito por vista previa</span></p>
          {credits === 0 ? <Link className="studio-primary" to="/pricing">Ver créditos</Link> :
            <button className="studio-primary" type="submit" disabled={isGenerating || credits === null}>
              <Sparkles size={16} /> {isGenerating ? 'Enviando…' : 'Crear vista previa'}
            </button>}
        </div>
        <p className="studio-disclaimer">Simulación local con tres muestras instrumentales originales.
          La letra y la voz son preferencias guardadas. No se genera canto ni audio nuevo.</p>
      </form>
    </section>
  );
}

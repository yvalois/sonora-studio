import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Headphones, LockKeyhole, Mail, Music2 } from 'lucide-react';
import api, { getApiError } from '@/lib/axios';
import { localDestination, useAuthStore } from '@/store/useAuthStore';
import './auth.css';

type Challenge = { challengeId: string; email: string; localCode: string };
const challengeKey = 'sonora-local-challenge';
const ticketKey = 'sonora-local-google-ticket';
let callbackRequest: { ticket: string; promise: Promise<void> } | null = null;

function authLink(path: string) {
  return path + '?next=' + encodeURIComponent(localDestination());
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell">
      <aside className="auth-art" aria-label="Sonora Studio">
        <Link to="/" className="auth-brand"><img src="/sonora.svg" width="38" height="38" alt="" /> Sonora <b>Studio</b></Link>
        <div className="auth-art-content">
          <span className="auth-eyebrow"><span className="auth-dot" /> ESTUDIO LOCAL</span>
          <h2>Tu música empieza aquí.</h2>
          <p>Un espacio para crear ideas, escucharlas y reunirlas en tu biblioteca.</p>
          <div className="auth-wave" aria-hidden="true">
            {Array.from({ length: 57 }, (_, i) => (
              <span key={i} style={{ height: (16 + Math.abs(Math.sin(i * 1.73) * Math.cos(i * .17)) * 116) + 'px' }} />
            ))}
          </div>
          <div className="auth-art-caption"><Headphones size={16} /> Sesión de escucha · Sonora</div>
        </div>
        <span className="auth-art-footer">Sonora Studio / Experiencia de demostración</span>
      </aside>
      <section className="auth-main">
        <div className="auth-main-inner">
          <Link to="/" className="auth-back"><ArrowLeft size={16} /> Volver al inicio</Link>
          {children}
          <p className="auth-disclaimer"><LockKeyhole size={15} /> Entorno local de demostración. No se conecta a servicios externos.</p>
        </div>
      </section>
    </main>
  );
}

function PasswordField({ label, value, onChange, autoComplete }: {
  label: string; value: string; onChange: (value: string) => void; autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return <label className="auth-field">
    <span>{label}</span>
    <span className="auth-password">
      <input required minLength={8} maxLength={128} type={visible ? 'text' : 'password'} value={value}
        autoComplete={autoComplete} onChange={e => onChange(e.target.value)} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </span>
  </label>;
}

function GoogleChoice({ onBack, onError, busy, setBusy }: {
  onBack: () => void; onError: (message: string) => void; busy: boolean; setBusy: (busy: boolean) => void;
}) {
  const [account, setAccount] = useState('studio');
  const navigate = useNavigate();
  async function proceed() {
    setBusy(true);
    onError('');
    try {
      const { data } = await api.post('/auth/google/start', { account });
      sessionStorage.setItem(ticketKey, data.ticket);
      navigate(authLink('/auth/google/callback'));
    } catch (error) { onError(getApiError(error)); }
    finally { setBusy(false); }
  }
  return <>
    <span className="auth-eyebrow">ACCESO SIMULADO</span>
    <h1>Elige una cuenta</h1>
    <p className="auth-lead">Estas cuentas son ficticias. No se abrirá Google ni se compartirán datos.</p>
    <fieldset className="auth-choices">
      <legend className="auth-sr">Cuenta de demostración</legend>
      {[['studio', 'Luna Estudio', 'luna.google@sonora.example'], ['composer', 'Sol Compositor', 'sol.google@sonora.example']].map(([id, name, email]) =>
        <label key={id} className="auth-choice">
          <input type="radio" name="account" value={id} checked={account === id} onChange={() => setAccount(id)} />
          <span><strong>{name}</strong><small>{email}</small></span>
        </label>
      )}
    </fieldset>
    <button className="auth-primary" disabled={busy} onClick={proceed}>Continuar <ArrowRight size={18} /></button>
    <button className="auth-link-button" onClick={onBack}>Cancelar</button>
  </>;
}

function AuthForm({ register }: { register: boolean }) {
  const complete = useAuthStore(s => s.complete);
  const demo = useAuthStore(s => s.demo);
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [google, setGoogle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (register && password !== confirm) { setError('Las contraseñas no coinciden.'); return; }
    setBusy(true);
    try {
      if (register) {
        const { data } = await api.post<Challenge>('/auth/register', { name, email, password, terms });
        sessionStorage.setItem(challengeKey, JSON.stringify(data));
        navigate(authLink('/auth/verify'));
      } else {
        const { data } = await api.post('/auth/login', { email, password });
        complete(data.user);
      }
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  }
  async function enterDemo() {
    setBusy(true); setError('');
    try { await demo(); } catch (err) { setError(getApiError(err)); setBusy(false); }
  }
  return <Frame>
    {google ? <GoogleChoice onBack={() => { setGoogle(false); setError(''); }} onError={setError} busy={busy} setBusy={setBusy} /> : <>
      <span className="auth-eyebrow">{register ? 'NUEVO ESTUDIO' : 'BIENVENIDO DE NUEVO'}</span>
      <h1>{register ? 'Crea tu cuenta' : 'Inicia sesión'}</h1>
      <p className="auth-lead">{register ? 'Abre tu espacio personal con datos y una contraseña ficticios.' : 'Accede a tu estudio y a tu biblioteca local con una cuenta de prueba.'}</p>
      <form className="auth-form" onSubmit={submit}>
        {register && <label className="auth-field"><span>Nombre</span>
          <input required minLength={2} maxLength={80} autoComplete="name" placeholder="Luna Estudio" value={name} onChange={e => setName(e.target.value)} />
        </label>}
        <label className="auth-field"><span>Correo electrónico</span>
          <input required type="email" maxLength={254} autoComplete="email" placeholder="luna@example.test" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <PasswordField label="Contraseña" value={password} onChange={setPassword} autoComplete={register ? 'new-password' : 'current-password'} />
        {register && <>
          <PasswordField label="Confirmar contraseña" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          <label className="auth-check"><input type="checkbox" required checked={terms} onChange={e => setTerms(e.target.checked)} />
            <span>Acepto los términos de la demo local.</span>
          </label>
          <details className="auth-terms"><summary>Leer términos locales</summary>
            <p>Esta demo guarda tu cuenta y actividad en este equipo. Usa datos ficticios. El correo, Google, la generación y las compras son simulaciones sin servicios externos.</p>
          </details>
        </>}
        {error && <p role="alert" className="auth-error">{error}</p>}
        <button className="auth-primary" disabled={busy}>{busy ? 'Un momento…' : register ? 'Crear cuenta' : 'Entrar al estudio'} <ArrowRight size={18} /></button>
      </form>
      <div className="auth-divider"><span /> o continúa con <span /></div>
      <button className="auth-secondary" disabled={busy} onClick={() => { setGoogle(true); setError(''); }}>
        <b className="auth-google-icon">G</b> Google simulado
      </button>
      <button className="auth-guest" disabled={busy} onClick={enterDemo}><Music2 size={17} /> Entrar como invitado</button>
      <p className="auth-switch">{register ? '¿Ya tienes cuenta? ' : '¿Aún no tienes cuenta? '}
        <Link to={authLink(register ? '/auth/login' : '/auth/register')}>{register ? 'Inicia sesión' : 'Crea una cuenta'}</Link>
      </p>
    </>}
    {google && error && <p role="alert" className="auth-error">{error}</p>}
  </Frame>;
}

export function LoginPage() { return <AuthForm register={false} />; }
export function RegisterPage() { return <AuthForm register />; }

function readChallenge(): Challenge | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(challengeKey) || 'null');
    return data?.challengeId && data?.email && data?.localCode ? data : null;
  } catch { return null; }
}

export function VerifyPage() {
  const [challenge, setChallenge] = useState(readChallenge);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const complete = useAuthStore(s => s.complete);
  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!challenge) return;
    setBusy(true); setError('');
    try {
      const { data } = await api.post('/auth/verify', { challengeId: challenge.challengeId, code });
      sessionStorage.removeItem(challengeKey);
      complete(data.user);
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  }
  async function resend() {
    if (!challenge) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data } = await api.post<Challenge>('/auth/resend', { challengeId: challenge.challengeId });
      setChallenge(data);
      sessionStorage.setItem(challengeKey, JSON.stringify(data));
      setCode(''); setNotice('Se generó un nuevo código local.');
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  }
  return <Frame>
    <span className="auth-eyebrow"><Mail size={15} /> VERIFICACIÓN LOCAL</span>
    <h1>Verifica tu correo</h1>
    {challenge ? <>
      <p className="auth-lead">Confirma el acceso para <strong>{challenge.email}</strong>.</p>
      <div className="auth-inbox"><Mail size={20} /><div><strong>Bandeja local simulada</strong>
        <p>Tu código de verificación es <b className="auth-code">{challenge.localCode}</b></p></div></div>
      <form className="auth-form" onSubmit={verify}>
        <label className="auth-field"><span>Código de seis dígitos</span>
          <input required pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
        </label>
        {error && <p role="alert" className="auth-error">{error}</p>}
        {notice && <p role="status" className="auth-notice">{notice}</p>}
        <button className="auth-primary" disabled={busy}>Verificar cuenta <Check size={18} /></button>
      </form>
      <button className="auth-link-button" disabled={busy} onClick={resend}>Reenviar código</button>
    </> : <>
      <p className="auth-lead">No hay una solicitud activa en este navegador. Crea una cuenta para recibir un código local.</p>
      <Link className="auth-primary" to={authLink('/auth/register')}>Crear cuenta <ArrowRight size={18} /></Link>
    </>}
  </Frame>;
}

export function GoogleAuthCallback() {
  const [error, setError] = useState('');
  const complete = useAuthStore(s => s.complete);
  useEffect(() => {
    const ticket = sessionStorage.getItem(ticketKey);
    if (!ticket) { setError('La solicitud simulada ya no está disponible.'); return; }
    if (!callbackRequest || callbackRequest.ticket !== ticket) {
      const promise = api.post('/auth/google/callback', { ticket }).then(({ data }) => {
        sessionStorage.removeItem(ticketKey);
        complete(data.user);
      });
      callbackRequest = { ticket, promise };
    }
    let active = true;
    callbackRequest.promise.catch(err => {
      sessionStorage.removeItem(ticketKey);
      if (active) setError(getApiError(err));
    });
    return () => { active = false; };
  }, [complete]);
  return <Frame>
    <span className="auth-eyebrow">GOOGLE SIMULADO</span>
    <h1>{error ? 'No se pudo acceder' : 'Conectando tu estudio'}</h1>
    {error ? <><p role="alert" className="auth-error">{error}</p><Link className="auth-primary" to={authLink('/auth/login')}>Volver al acceso</Link></>
      : <p role="status" className="auth-lead">Comprobando la cuenta de demostración…</p>}
  </Frame>;
}

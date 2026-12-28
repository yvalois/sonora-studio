import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CircleX, CreditCard, ShieldCheck } from 'lucide-react';
import { getApiError } from '@/lib/axios';
import { formatCOP, paymentService, readAttempt, saveAttempt, startNewSelection, type Pack, type Receipt } from '@/services/payment.service';
import { useMusicStore } from '@/store/useMusicStore';
import './payment.css';

export function PaymentPage() {
  const [params] = useSearchParams();
  const packId = params.get('pack') ?? '';
  const navigate = useNavigate();
  const [pack, setPack] = useState<Pack | null>(null);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const lock = useRef(false);
  const attempt = useRef<{ id: string; done: boolean } | null>(null);
  const setBalance = useMusicStore((state) => state.setBalance);
  const fetchSongs = useMusicStore((state) => state.fetchSongs);

  useEffect(() => {
    let live = true;
    setLoaded(false);
    setError('');
    setPack(null);
    attempt.current = readAttempt(packId);
    paymentService.packages().then((items) => {
      if (!live) return;
      setPack(items.find((item) => item.id === packId) ?? null);
      setLoaded(true);
      if (attempt.current?.done) {
        navigate('/payment/success?receipt=' + encodeURIComponent(attempt.current.id), { replace: true });
      }
    }).catch((err: unknown) => { if (live) { setError(getApiError(err)); setLoaded(true); } });
    return () => { live = false; };
  }, [packId, navigate, reload]);

  async function decide(decision: Receipt['decision']) {
    if (!pack || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const current = attempt.current ?? { id: crypto.randomUUID(), done: false };
    attempt.current = current;
    saveAttempt(pack.id, current);
    const finish = (receipt: Receipt) => {
      attempt.current = { id: current.id, done: true };
      saveAttempt(pack.id, attempt.current);
      setBalance(receipt.songsRemaining);
      void fetchSongs();
      navigate('/payment/success?receipt=' + encodeURIComponent(current.id), { replace: true });
    };
    try {
      finish(await paymentService.checkout(current.id, pack.id, decision));
    } catch (err) {
      // A prior request may have completed even when its response was lost.
      try { finish(await paymentService.receipt(current.id)); }
      catch { setError(getApiError(err) + ' Puedes reintentar con el mismo identificador.'); }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <section className="sonora-payment">
    <Link className="billing-back" to="/pricing"><ArrowLeft size={17} /> Volver a paquetes</Link>
    <p className="billing-kicker">SONORA / PAGO SIMULADO</p>
    <h1>Revisa tu pedido</h1>
    {!loaded && <p role="status">Cargando pedido…</p>}
    {error && <div className="billing-error" role="alert">{error}
      {!pack && <button onClick={() => setReload((n) => n + 1)}>Reintentar</button>}</div>}
    {loaded && !pack && !error && <p>Este paquete no existe. Selecciona un paquete válido.</p>}
    {pack && <div className="billing-layout">
      <article className="billing-panel">
        <span className="billing-symbol"><CreditCard size={24} /></span>
        <h2>Simulador de pago</h2>
        <p className="billing-muted">Elige el resultado de la simulación. No se realizará ningún cargo y no necesitas ingresar datos bancarios.</p>
        <div className="billing-actions">
          <button className="billing-button" disabled={busy} onClick={() => void decide('approve')}>Simular aprobación</button>
          <button className="billing-secondary" disabled={busy} onClick={() => void decide('decline')}>Simular rechazo</button>
        </div>
        {busy && <p role="status">Guardando resultado local…</p>}
      </article>
      <aside className="billing-panel billing-summary">
        <h2>Resumen</h2>
        <p><span>Paquete {pack.name}</span><strong>{pack.credits} créditos</strong></p>
        <p><span>Tipo</span><strong>Pago único</strong></p>
        <p className="billing-total"><span>Total ilustrativo</span><strong>{formatCOP(pack.price)} COP</strong></p>
      </aside>
    </div>}
  </section>;
}

export function PaymentSuccessPage() {
  const [params] = useSearchParams();
  const id = params.get('receipt') ?? '';
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    setReceipt(null);
    setError('');
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) {
      setError('El comprobante no es válido.');
      return () => { live = false; };
    }
    paymentService.receipt(id).then((item) => { if (live) setReceipt(item); })
      .catch((err: unknown) => { if (live) setError(getApiError(err)); });
    return () => { live = false; };
  }, [id, reload]);

  const approved = receipt?.decision === 'approve';
  return <section className="sonora-payment">
    <Link className="billing-back" to="/pricing"><ArrowLeft size={17} /> Volver a paquetes</Link>
    <p className="billing-kicker">SONORA / COMPROBANTE LOCAL</p>
    {!receipt && !error && <p role="status">Verificando comprobante…</p>}
    {error && <div role="alert" className="billing-error">{error} <button onClick={() => setReload((n) => n + 1)}>Reintentar</button></div>}
    {receipt && <article className="billing-panel billing-receipt">
      <span className="billing-symbol">{approved ? <CheckCircle2 size={30} /> : <CircleX size={30} />}</span>
      <h1>{approved ? 'Recarga simulada aprobada' : 'Pago simulado rechazado'}</h1>
      <p className="billing-muted">{approved ? 'Los créditos se añadieron a tu cuenta local.' : 'No se añadieron créditos. Puedes intentar de nuevo.'}</p>
      <div className="billing-summary">
        <p><span>Paquete</span><strong>{receipt.pack}</strong></p>
        <p><span>Importe ilustrativo</span><strong>{formatCOP(receipt.price)} COP</strong></p>
        <p><span>Créditos añadidos</span><strong>{receipt.creditsAdded}</strong></p>
        <p><span>Referencia</span><strong className="billing-reference">{receipt.requestId}</strong></p>
      </div>
      <div className="billing-actions">
        {approved ? <Link className="billing-button" to="/generator">Ir al estudio</Link> :
          <Link className="billing-button" to={'/payment?pack=' + encodeURIComponent(receipt.pack)}
            onClick={() => startNewSelection(receipt.pack)}>Reintentar simulación</Link>}
        <Link className="billing-secondary" to="/pricing">Ver paquetes</Link>
      </div>
      <p className="billing-note"><ShieldCheck size={16} /> Comprobante de simulación. No hubo un cargo real.</p>
    </article>}
  </section>;
}

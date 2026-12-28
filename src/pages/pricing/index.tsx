import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AudioLines, Check, Crown, Music2, Sparkles } from 'lucide-react';
import { formatCOP, paymentService, startNewSelection, type Pack } from '@/services/payment.service';
import { getApiError } from '@/lib/axios';
import './pricing.css';

export function PlanCards() {
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    paymentService.packages().then((items) => { if (live) setPacks(items); })
      .catch((err: unknown) => { if (live) setError(getApiError(err)); });
    return () => { live = false; };
  }, [reload]);
  if (error) return <div role="alert">{error} <button onClick={() => setReload((n) => n + 1)}>Reintentar</button></div>;
  if (!packs) return <p role="status">Cargando paquetes…</p>;
  const icons = [Music2, Sparkles, Crown];
  return <div className="sonora-plans">
    {packs.map((pack, index) => {
      const Icon = icons[index] ?? AudioLines;
      return <article key={pack.id} className={'sonora-plan' + (pack.featured ? ' is-featured' : '')}>
        <div className="plan-top"><span className="plan-icon"><Icon size={22} /></span>
          {pack.featured && <span className="plan-badge">Recomendado</span>}</div>
        <h2>{pack.name}</h2><p className="plan-description">{pack.description}</p>
        <p className="plan-price">{formatCOP(pack.price)} <small>COP</small></p>
        <p className="plan-credit">{pack.credits} créditos · pago único simulado</p>
        <ul>{pack.features.map((feature) => <li key={feature}><Check size={16} />{feature}</li>)}</ul>
        <Link className="plan-select" to={'/payment?pack=' + encodeURIComponent(pack.id)}
          onClick={() => startNewSelection(pack.id)}>Seleccionar paquete</Link>
      </article>;
    })}
  </div>;
}

export default function PricingPage() {
  return <section className="sonora-pricing">
    <header><p className="billing-kicker">SONORA / CRÉDITOS</p>
      <h1>Elige tu paquete</h1>
      <p>Compra créditos para crear vistas previas. Los precios son ilustrativos y el pago es simulado.</p>
    </header>
    <PlanCards />
  </section>;
}

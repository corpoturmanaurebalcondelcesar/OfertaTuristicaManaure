import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';
import useOnline from '../../hooks/useOnline';

const fecha = (t) => (t ? new Date(t).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

/** Botón para releer la hoja + avisos: Modo offline (datos del dispositivo) o fallo de conexión con la hoja. */
export default function SheetStatus({ className = '', compact = false }) {
  const { loading, error, origin, refresh, updatedAt } = useDTIData();
  const online = useOnline();
  const fail = online && !!error && origin !== 'hoja';
  if (compact && online && !fail) return null; // en secciones: solo aparece si hay que avisar
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {!compact && (
        <button type="button" onClick={() => refresh()} disabled={loading || !online} aria-label="Actualizar datos desde la hoja de CORPTUR" title={online ? 'Actualizar' : 'Sin conexión'}
          className="glass-chip ring-focus tap inline-flex items-center gap-2 rounded-full px-4 text-sm font-semibold t-main transition hover:brightness-125 disabled:opacity-60">
          <RefreshCw size={16} className={loading && online ? 'animate-spin' : ''} aria-hidden="true" />{loading && online ? 'Actualizando…' : 'Actualizar'}
        </button>
      )}
      {!online && (
        <p role="status" className="inline-flex items-start gap-2 rounded-2xl px-3.5 py-2 text-sm t-main" style={{ background: 'rgb(217 160 67 / .14)', boxShadow: 'inset 0 0 0 1px rgb(217 160 67 / .35)' }}>
          <WifiOff size={16} className="mt-0.5 shrink-0 t-accent" aria-hidden="true" />
          <span><strong>Modo sin conexión.</strong> Estás viendo los datos guardados en tu dispositivo{updatedAt ? ` (actualizados el ${fecha(updatedAt)})` : ''}. Se actualizarán solos cuando vuelva la señal.</span>
        </p>
      )}
      {fail && <p role="status" className="inline-flex items-center gap-1.5 text-sm t-muted"><AlertTriangle size={15} className="t-accent" aria-hidden="true" />No fue posible conectar con la hoja: se muestra la última información guardada.</p>}
    </div>
  );
}

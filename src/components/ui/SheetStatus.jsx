import { AlertTriangle, HardDrive, RefreshCw, WifiOff } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';

const fecha = (t) => (t ? new Date(t).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

/**
 * Estado de los datos: botón para releer la hoja + avisos claros de
 * · Modo sin conexión (copia guardada en el dispositivo o respaldo incluido en la app),
 * · fallo de la hoja con red disponible (se muestra la última información guardada).
 * `compact`: solo aparece cuando hay algo que avisar.
 */
export default function SheetStatus({ className = '', compact = false }) {
  const { loading, error, refresh, updatedAt, offline, source } = useDTIData();
  const fail = !offline && !!error && source !== 'vivo';
  if (compact && !offline && !fail) return null;
  const local = source === 'respaldo'
    ? 'la información de respaldo incluida en la app'
    : `los datos guardados en tu dispositivo${updatedAt ? ` (actualizados el ${fecha(updatedAt)})` : ''}`;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {!compact && (
        <button type="button" onClick={() => refresh()} disabled={loading || offline} aria-label="Actualizar datos desde la hoja de CORPTUR" title={offline ? 'Sin conexión' : 'Actualizar'}
          className="glass-chip ring-focus tap inline-flex items-center gap-2 rounded-full px-4 text-sm font-semibold t-main transition hover:brightness-110 disabled:opacity-60">
          <RefreshCw size={16} className={loading && !offline ? 'animate-spin' : ''} aria-hidden="true" />{loading && !offline ? 'Actualizando…' : 'Actualizar'}
        </button>
      )}
      {offline && (
        <p role="status" className="inline-flex items-start gap-2 rounded-2xl px-3.5 py-2 text-sm t-main" style={{ background: 'rgb(var(--amb-accent-rgb) / .1)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-accent-rgb) / .35)' }}>
          {source === 'respaldo' ? <HardDrive size={16} className="mt-0.5 shrink-0 t-accent" aria-hidden="true" /> : <WifiOff size={16} className="mt-0.5 shrink-0 t-accent" aria-hidden="true" />}
          <span><strong>Modo sin conexión.</strong> Estás viendo {local}. Todo sigue funcionando; se actualizará solo cuando vuelva la señal.</span>
        </p>
      )}
      {fail && <p role="status" className="inline-flex items-center gap-1.5 text-sm t-muted"><AlertTriangle size={15} className="t-accent" aria-hidden="true" />No fue posible conectar con la hoja: se muestra {local}.</p>}
    </div>
  );
}

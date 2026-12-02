import { AlertTriangle, RefreshCw } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';

/** Botón discreto para releer la hoja + aviso si la conexión falla (se muestra la última versión guardada). */
export default function SheetStatus({ className = '', compact = false }) {
  const { loading, error, origin, refresh } = useDTIData();
  const fail = !!error && origin !== 'hoja';
  if (compact && !fail) return null; // en secciones: solo aparece si hay que avisar
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <button type="button" onClick={() => refresh()} disabled={loading} aria-label="Actualizar datos desde la hoja de CORPTUR" title="Actualizar"
        className="glass-chip ring-focus tap inline-flex items-center gap-2 rounded-full px-4 text-sm font-semibold t-main transition hover:brightness-125 disabled:opacity-60">
        <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden="true" />{loading ? 'Actualizando…' : 'Actualizar'}
      </button>
      {fail && <p role="status" className="inline-flex items-center gap-1.5 text-sm t-muted"><AlertTriangle size={15} className="t-accent" aria-hidden="true" />Sin conexión con la hoja: se muestra la última información guardada.</p>}
    </div>
  );
}

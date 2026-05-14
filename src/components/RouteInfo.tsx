import { Loader2 } from 'lucide-react';
import type { ORSRoute } from '@/lib/ors';
import type { RoutePoint } from '@/lib/types';

interface Props {
  startPoint: RoutePoint | null;
  endPoint: RoutePoint | null;
  route: ORSRoute | null;
  loading: boolean;
  error: string | null;
}

export default function RouteInfo({ startPoint, endPoint, route, loading, error }: Props) {
  const base =
    'bg-white/92 backdrop-blur-sm rounded-xl shadow-lg px-4 py-3 text-sm min-w-[220px] max-w-xs';

  if (loading) {
    return (
      <div className={base}>
        <div className="flex items-center gap-2 text-gray-600">
          <Loader2 className="h-4 w-4 animate-spin text-blue-500 shrink-0" />
          <span>Calcolo percorso…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={base}>
        <p className="font-semibold text-red-600 mb-0.5">Errore</p>
        <p className="text-xs text-red-500">{error}</p>
      </div>
    );
  }

  if (route) {
    const km = (route.distance / 1000).toFixed(1);
    const h = Math.floor(route.duration / 3600);
    const m = Math.round((route.duration % 3600) / 60);
    const duration = h > 0 ? `${h}h ${m}m` : `${m} min`;

    return (
      <div className={base}>
        <p className="font-semibold text-gray-800 mb-2">Percorso trovato</p>
        <div className="space-y-1.5 text-gray-700">
          <Row label="Distanza" value={`${km} km`} />
          <Row label="Durata" value={duration} />
          <Row label="Salita" value={`↑ ${Math.round(route.ascent)} m`} valueClass="text-green-600" />
          <Row label="Discesa" value={`↓ ${Math.round(route.descent)} m`} valueClass="text-red-500" />
        </div>
        <p className="text-[10px] text-gray-400 mt-2">3° click → nuovo percorso</p>
      </div>
    );
  }

  // Idle: guide the user through the two-click flow
  const step = !startPoint ? 1 : !endPoint ? 2 : 2;
  const hint =
    step === 1
      ? '1° click sulla mappa → partenza'
      : '2° click sulla mappa → arrivo';

  return (
    <div className={base}>
      <p className="font-medium text-gray-800 mb-1">Pianifica un percorso</p>
      <p className="text-xs text-gray-500 leading-relaxed">{hint}</p>
      {startPoint && !endPoint && (
        <p className="text-[10px] text-green-600 mt-1 font-medium">✓ Partenza selezionata</p>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  valueClass = 'text-gray-800',
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex justify-between gap-6">
      <span className="text-gray-500">{label}</span>
      <span className={`font-medium tabular-nums ${valueClass}`}>{value}</span>
    </div>
  );
}

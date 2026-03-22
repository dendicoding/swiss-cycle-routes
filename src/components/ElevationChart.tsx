import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface Props {
  data: { distance: number; elevation: number }[];
}

export default function ElevationChart({ data }: Props) {
  if (data.length === 0) return null;

  // Sample to max 200 points for performance
  const step = Math.max(1, Math.floor(data.length / 200));
  const sampled = data.filter((_, i) => i % step === 0);

  return (
    <div className="animate-fade-up">
      <h3 className="text-sm font-semibold mb-2 text-foreground">Profilo Altimetrico</h3>
      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sampled} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="elevGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(142, 50%, 42%)" stopOpacity={0.6} />
                <stop offset="100%" stopColor="hsl(142, 50%, 42%)" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="distance"
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}`}
              tick={{ fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10 }}
              tickFormatter={(v) => `${v}m`}
              axisLine={false}
              tickLine={false}
              domain={['dataMin - 50', 'dataMax + 50']}
            />
            <Tooltip
              formatter={(val: number) => [`${Math.round(val)} m`, 'Altitudine']}
              labelFormatter={(l) => `${(Number(l) / 1000).toFixed(1)} km`}
              contentStyle={{
                borderRadius: 8,
                border: 'none',
                boxShadow: '0 2px 12px rgba(0,0,0,0.1)',
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="elevation"
              stroke="hsl(142, 50%, 42%)"
              strokeWidth={2}
              fill="url(#elevGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

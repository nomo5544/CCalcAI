import React from 'react';

interface WeightPoint {
  date: string;
  weight: number;
}

export const WeightProgressChart: React.FC<{
  entries: WeightPoint[];
  targetWeight: number;
  darkMode: boolean;
}> = ({ entries, targetWeight, darkMode }) => {
  if (!entries || entries.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-slate-400">
        Додайте перший запис ваги для побудови графіка
      </div>
    );
  }

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
  const values = sorted.map((e) => e.weight).concat([targetWeight]);
  const minVal = Math.floor(Math.min(...values) - 1.5);
  const maxVal = Math.ceil(Math.max(...values) + 1.5);
  const range = Math.max(1, maxVal - minVal);

  const width = 560;
  const height = 190;
  const padX = 36;
  const padY = 22;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const points = sorted.map((entry, idx) => {
    const x = sorted.length === 1 ? padX + chartW / 2 : padX + (idx / (sorted.length - 1)) * chartW;
    const y = padY + chartH - ((entry.weight - minVal) / range) * chartH;
    return { x, y, ...entry };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${padY + chartH} L ${points.map((p) => `${p.x},${p.y}`).join(' L ')} L ${points[points.length - 1].x},${padY + chartH} Z`
      : '';

  const targetY = padY + chartH - ((targetWeight - minVal) / range) * chartH;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 min-w-[320px]">
        <defs>
          <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid */}
        {[0, 0.5, 1].map((t, i) => {
          const gy = padY + t * chartH;
          const label = (maxVal - t * range).toFixed(1);
          return (
            <g key={i}>
              <line
                x1={padX}
                y1={gy}
                x2={width - padX}
                y2={gy}
                stroke={darkMode ? '#1e293b' : '#e2e8f0'}
                strokeWidth="1"
              />
              <text
                x={4}
                y={gy + 4}
                fontSize="10"
                fill={darkMode ? '#64748b' : '#94a3b8'}
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Target Weight Dashed Line */}
        <line
          x1={padX}
          y1={targetY}
          x2={width - padX}
          y2={targetY}
          stroke="#14b8a6"
          strokeDasharray="5 5"
          strokeWidth="1.5"
        />
        <text
          x={width - padX - 4}
          y={Math.max(12, targetY - 5)}
          textAnchor="end"
          fontSize="10"
          fontWeight="bold"
          fill="#14b8a6"
        >
          Ціль: {targetWeight} кг
        </text>

        {areaPath && <path d={areaPath} fill="url(#weightAreaGrad)" />}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#10b981"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}

        {points.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r="5"
              fill="#10b981"
              stroke={darkMode ? '#0f172a' : '#ffffff'}
              strokeWidth="2"
            />
            <text
              x={p.x}
              y={p.y - 10}
              textAnchor="middle"
              fontSize="10"
              fontWeight="bold"
              fill={darkMode ? '#e2e8f0' : '#0f172a'}
            >
              {p.weight}
            </text>
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              fontSize="9"
              fill={darkMode ? '#64748b' : '#64748b'}
            >
              {p.date.slice(5)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const WeeklyCaloriesChart: React.FC<{
  days: { label: string; calories: number }[];
  target: number;
  darkMode: boolean;
}> = ({ days, target, darkMode }) => {
  const maxVal = Math.max(target * 1.2, ...days.map((d) => d.calories), 100);
  const width = 520;
  const height = 160;
  const padX = 24;
  const padY = 20;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;
  const targetY = padY + chartH - (target / maxVal) * chartH;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 min-w-[300px]">
        <line
          x1={padX}
          y1={targetY}
          x2={width - padX}
          y2={targetY}
          stroke="#f59e0b"
          strokeDasharray="4 4"
          strokeWidth="1.5"
        />
        <text x={width - padX} y={Math.max(11, targetY - 4)} textAnchor="end" fontSize="9" fill="#f59e0b" fontWeight="bold">
          Норма: {target} ккал
        </text>

        {days.map((day, i) => {
          const slotW = chartW / days.length;
          const barW = Math.min(34, slotW * 0.55);
          const barH = Math.max(4, (day.calories / maxVal) * chartH);
          const x = padX + i * slotW + (slotW - barW) / 2;
          const y = padY + chartH - barH;
          const isOver = day.calories > target;

          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="6"
                fill={day.calories === 0 ? (darkMode ? '#1e293b' : '#e2e8f0') : isOver ? '#f43f5e' : '#10b981'}
              />
              {day.calories > 0 && (
                <text
                  x={x + barW / 2}
                  y={Math.max(10, y - 4)}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="bold"
                  fill={darkMode ? '#cbd5e1' : '#334155'}
                >
                  {day.calories}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={height - 4}
                textAnchor="middle"
                fontSize="10"
                fill={darkMode ? '#64748b' : '#64748b'}
              >
                {day.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

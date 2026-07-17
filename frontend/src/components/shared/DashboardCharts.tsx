'use client';

import React from 'react';

interface PieChartProps {
  data: { label: string; value: number; color: string }[];
  title: string;
  totalLabel?: string;
  noDataLabel?: string;
}

export function CustomPieChart({ data, title, totalLabel = 'Total', noDataLabel = 'No data available' }: PieChartProps) {
  const total = data.reduce((acc, curr) => acc + curr.value, 0);
  let accumulatedPercent = 0;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col h-full text-left">
      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-5 border-b border-slate-100 pb-2">{title}</h3>
      {total === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-slate-400 font-semibold text-xs">
          {noDataLabel}
        </div>
      ) : (
        <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-8">
          <div className="relative w-36 h-36 flex-shrink-0">
            <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
              {data.map((item, idx) => {
                const percent = total > 0 ? (item.value / total) * 100 : 0;
                if (percent === 0) return null;
                const strokeDasharray = `${percent} ${100 - percent}`;
                const strokeDashoffset = 100 - accumulatedPercent;
                accumulatedPercent += percent;

                return (
                  <circle
                    key={idx}
                    cx="18"
                    cy="18"
                    r="15.915"
                    fill="transparent"
                    stroke={item.color}
                    strokeWidth="3.8"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-300 ease-out hover:stroke-[4.5] cursor-pointer"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-extrabold text-slate-800 tracking-tight">{total}</span>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{totalLabel}</span>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 w-full">
            {data.map((item, idx) => {
              const percent = total > 0 ? Math.round((item.value / total) * 100) : 0;
              return (
                <div key={idx} className="flex items-center justify-between text-xs border-b border-slate-50 pb-1.5 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded flex-shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-655 font-bold">{item.label}</span>
                  </div>
                  <span className="text-slate-800 font-extrabold">{item.value} <span className="text-[10px] text-slate-400 font-normal">({percent}%)</span></span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface BarChartProps {
  data: { label: string; value: number }[];
  title: string;
  noDataLabel?: string;
}

export function CustomBarChart({ data, title, noDataLabel = 'No active projects' }: BarChartProps) {
  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col h-full text-left">
      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-5 border-b border-slate-100 pb-2">{title}</h3>
      {data.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-slate-400 font-semibold text-xs">
          {noDataLabel}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-end pt-2">
          {/* Chart area with dashed horizontal gridlines */}
          <div className="relative flex items-end gap-3 md:gap-5 h-44 px-2 border-b border-slate-200 pb-2">
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40">
              <div className="border-t border-dashed border-slate-200 h-0 w-full" />
              <div className="border-t border-dashed border-slate-200 h-0 w-full" />
              <div className="border-t border-dashed border-slate-200 h-0 w-full" />
              <div className="border-t border-dashed border-slate-200 h-0 w-full" />
            </div>

            {data.map((item, idx) => {
              const heightPercent = (item.value / maxValue) * 100;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center group relative h-full justify-end z-10">
                  {/* Tooltip */}
                  <div className="absolute bottom-full mb-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow pointer-events-none whitespace-nowrap z-20">
                    {item.value} {item.value === 1 ? 'task' : 'tasks'}
                  </div>

                  {/* Flat Jira Style Bar */}
                  <div
                    style={{ height: `${Math.max(heightPercent, 4)}%` }}
                    className="w-full bg-blue-600 hover:bg-blue-500 transition-all duration-200 relative rounded-t-sm"
                  >
                    {item.value > 0 && (
                      <span className="absolute -top-5 left-1/2 transform -translate-x-1/2 text-[9px] font-extrabold text-slate-600">
                        {item.value}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {/* Legend labels */}
          <div className="flex gap-3 md:gap-5 px-2 mt-2.5">
            {data.map((item, idx) => (
              <div key={idx} className="flex-1 text-center text-[9px] text-slate-500 font-bold uppercase truncate" title={item.label}>
                {item.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface LineChartProps {
  data: { label: string; value: number }[];
  title: string;
  noDataLabel?: string;
}

export function CustomLineChart({ data, title, noDataLabel = 'No data available' }: LineChartProps) {
  const total = data.reduce((acc, curr) => acc + curr.value, 0);
  const maxValue = Math.max(...data.map(d => d.value), 1);

  // SVG dimensions
  const width = 500;
  const height = 150;
  const paddingX = 40;
  const paddingY = 20;

  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingY * 2;

  // Compute points coordinates
  const points = data.map((item, idx) => {
    const x = paddingX + (idx / (data.length - 1)) * chartWidth;
    const y = paddingY + chartHeight - (item.value / maxValue) * chartHeight;
    return { x, y, value: item.value, label: item.label };
  });

  const pathD = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaD = points.length > 0
    ? `${pathD} L ${points[points.length - 1].x} ${paddingY + chartHeight} L ${points[0].x} ${paddingY + chartHeight} Z`
    : '';

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col h-full text-left">
      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-5 border-b border-slate-100 pb-2">{title}</h3>
      {total === 0 && maxValue === 1 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 text-slate-400 font-semibold text-xs">
          {noDataLabel}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-end pt-2">
          <div className="relative w-full">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
              {/* Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                const y = paddingY + ratio * chartHeight;
                const valueLabel = Math.round(maxValue - ratio * maxValue);
                return (
                  <g key={i} className="opacity-45">
                    <line x1={paddingX} y1={y} x2={width - paddingX} y2={y} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
                    <text x={paddingX - 10} y={y + 3} textAnchor="end" className="text-[9px] fill-slate-400 font-bold">{valueLabel}</text>
                  </g>
                );
              })}

              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Area Fill */}
              {areaD && <path d={areaD} fill="url(#chartGradient)" />}

              {/* Path Line */}
              {pathD && <path d={pathD} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}

              {/* Points circles */}
              {points.map((p, idx) => (
                <g key={idx} className="group cursor-pointer">
                  <circle cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="#2563eb" strokeWidth="2" />
                  <title>{`${p.label}: ${p.value} completed`}</title>
                </g>
              ))}

              {/* X Axis Labels */}
              {points.map((p, idx) => (
                <text key={idx} x={p.x} y={height - 2} textAnchor="middle" className="text-[9px] fill-slate-500 font-bold uppercase">{p.label}</text>
              ))}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}

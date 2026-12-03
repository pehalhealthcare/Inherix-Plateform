"use client";

import React from "react";

export type PieChartSegment = {
  label: string;
  value: number;
  color: string;
};

interface PieChartProps {
  segments: PieChartSegment[];
  size?: number;
  strokeWidth?: number;
  centerText?: string;
  centerSubtext?: string;
  showLegend?: boolean;
}

export default function PieChart({
  segments,
  size = 180,
  strokeWidth = 24,
  centerText,
  centerSubtext,
  showLegend = true,
}: PieChartProps) {
  const total = segments.reduce((sum, seg) => sum + seg.value, 0);

  // If no data, show empty gray circle
  if (total === 0) {
    const center = size / 2;
    const radius = (size - strokeWidth) / 2;
    return (
      <div className="flex flex-col items-center justify-center p-2">
        <div className="relative" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={strokeWidth}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-2">
            <span className="text-sm font-bold text-slate-400">0</span>
            <span className="text-[10px] text-slate-400">No Items</span>
          </div>
        </div>
      </div>
    );
  }

  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;

  const segmentArcs = segments.map((seg) => {
    const percent = seg.value / total;
    const strokeDasharray = `${percent * circumference} ${circumference}`;
    const strokeDashoffset = -cumulativePercent * circumference;
    cumulativePercent += percent;

    return {
      ...seg,
      percent,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 justify-center p-2">
      {/* SVG Donut Chart */}
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 transform transition-all duration-500"
        >
          {segmentArcs.map((arc, i) => (
            <circle
              key={i}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeDasharray={arc.strokeDasharray}
              strokeDashoffset={arc.strokeDashoffset}
              className="transition-all duration-500 hover:opacity-90 cursor-pointer"
            />
          ))}
        </svg>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          {centerText ? (
            <span className="text-xl font-bold tracking-tight text-[#0F172A]">
              {centerText}
            </span>
          ) : (
            <span className="text-2xl font-extrabold tracking-tight text-[#163B8C]">
              {total}
            </span>
          )}
          {centerSubtext ? (
            <span className="text-[11px] font-medium text-slate-500">
              {centerSubtext}
            </span>
          ) : null}
        </div>
      </div>

      {/* Legend */}
      {showLegend && (
        <div className="flex flex-wrap sm:flex-col gap-2.5 min-w-[140px]">
          {segments.map((seg, idx) => {
            const pct = Math.round((seg.value / total) * 100);
            return (
              <div key={idx} className="flex items-center gap-2 text-xs">
                <span
                  className="h-3 w-3 rounded-full shrink-0 shadow-xs"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-700">{seg.label}:</span>
                <span className="font-bold text-slate-900">{seg.value} ({pct}%)</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

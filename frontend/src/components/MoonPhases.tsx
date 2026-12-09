import React from 'react';

const phases = [
  null,
  'M10 2A8 8 0 0 1 10 18A4 8 0 0 0 10 2Z',
  'M10 2A8 8 0 0 1 10 18Z',
  'M10 2A8 8 0 0 1 10 18A4 8 0 0 1 10 2Z',
  'full',
];

export const MoonPhases: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center justify-center gap-space-sm text-primary ${className}`} aria-hidden="true">
    {phases.map((d, i) => (
      <svg key={i} viewBox="0 0 20 20" className="w-4 h-4 opacity-60">
        <circle cx="10" cy="10" r="8" fill={d === 'full' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.2" />
        {d && d !== 'full' && <path d={d} fill="currentColor" />}
      </svg>
    ))}
  </div>
);

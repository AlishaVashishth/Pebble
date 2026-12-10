import React from 'react';

export interface LegendItem {
  label: string;
  swatchClass: string;
}

const DEFAULT_ITEMS: LegendItem[] = [
  { label: 'Active / Current', swatchClass: 'bg-[#6C5CFF]' },
  { label: 'Visited / Window', swatchClass: 'bg-[#3CC8FF]' },
  { label: 'Default', swatchClass: 'bg-[#E4E4E7] border border-black/15' },
];

interface VisualLegendProps {
  items?: LegendItem[];
  className?: string;
}

export const VisualLegend: React.FC<VisualLegendProps> = ({
  items = DEFAULT_ITEMS,
  className = '',
}) => {
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-4 px-3 py-1.5 rounded-xl bg-[#F7F7F8] border border-black/[0.06] text-[11px] font-medium text-[#44444C] ${className}`}
    >
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.swatchClass}`} />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
};

import React from 'react';
import { ShieldCheck, AlertTriangle, AlertOctagon, Info } from 'lucide-react';
import type { RiskLevel } from '../types';

interface RiskLabelProps {
  level: RiskLevel;
  showIcon?: boolean;
  compact?: boolean;
}

const STYLE_MAP: Record<
  RiskLevel,
  { color: string; bg: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Low: {
    color: 'text-[#0A8A68] dark:text-[#16C79A]',
    bg: 'bg-[#0DAD83]/12 dark:bg-[#16C79A]/14',
    icon: ShieldCheck,
  },
  Moderate: {
    color: 'text-[#A16207] dark:text-[#FACC15]',
    bg: 'bg-[#CA8A04]/12 dark:bg-[#EAB308]/14',
    icon: Info,
  },
  High: {
    color: 'text-[#C2410C] dark:text-[#FB923C]',
    bg: 'bg-[#EA580C]/12 dark:bg-[#F97316]/15',
    icon: AlertTriangle,
  },
  Severe: {
    color: 'text-[#B91C1C] dark:text-[#F87171]',
    bg: 'bg-[#DC2626]/12 dark:bg-[#EF4444]/16',
    icon: AlertOctagon,
  },
};

export const RiskLabel: React.FC<RiskLabelProps> = ({ level, showIcon = true, compact = false }) => {
  const cfg = STYLE_MAP[level];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0 rounded-md ${cfg.bg} ${cfg.color} ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      <span>{level} Risk</span>
    </span>
  );
};

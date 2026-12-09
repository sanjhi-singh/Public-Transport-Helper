import { AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import type { CrowdLevel } from '../data/transitData';
import type { TranslationDict } from '../data/translations';

interface CrowdBadgeProps {
  level: CrowdLevel;
  t: TranslationDict;
  compact?: boolean;
}

export function CrowdBadge({ level, t, compact = false }: CrowdBadgeProps) {
  const styles: Record<
    CrowdLevel,
    {
      label: string;
      classes: string;
      Icon: typeof CheckCircle2;
    }
  > = {
    'Less Crowded': {
      label: t.crowdLess,
      classes:
        'bg-emerald-50 text-emerald-800 border-emerald-200 bw:bg-black bw:text-white bw:border-white bw:border-solid',
      Icon: CheckCircle2,
    },
    Moderate: {
      label: t.crowdModerate,
      classes:
        'bg-amber-50 text-amber-800 border-amber-200 bw:bg-black bw:text-white bw:border-white bw:border-dashed',
      Icon: Users,
    },
    Crowded: {
      label: t.crowdHigh,
      classes:
        'bg-red-50 text-red-800 border-red-200 bw:bg-white bw:text-black bw:border-white bw-pattern-crowded bw:font-bold',
      Icon: AlertTriangle,
    },
  };

  const config = styles[level];
  const Icon = config.Icon;

  return (
    <span
      title={t.crowdDisclaimer}
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap shrink-0 ${config.classes} ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

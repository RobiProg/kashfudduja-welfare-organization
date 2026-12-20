import { cn } from '@/lib/utils';

type BadgeTone = 'emerald' | 'amber' | 'rose' | 'slate';

const TONE_MAP: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-700 border-amber-200/80',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80',
  slate: 'bg-slate-100 text-slate-600 border-slate-200/80',
};

const STATUS_TONE: Record<string, BadgeTone> = {
  ACTIVE: 'emerald',
  APPROVED: 'emerald',
  COMPLETED: 'emerald',
  PAID: 'emerald',
  PUBLISHED: 'emerald',
  ADMIN: 'emerald',
  PENDING: 'amber',
  PARTIAL: 'amber',
  UPCOMING: 'amber',
  DUE: 'rose',
  REJECTED: 'rose',
  SUSPENDED: 'rose',
  RESIGNED: 'rose',
  FAILED: 'rose',
  REVERSED: 'rose',
  CLOSED: 'slate',
  HIDDEN: 'slate',
  INACTIVE: 'slate',
  PRE_JOIN: 'slate',
  MEMBER: 'slate',
};

export function StatusBadge({
  status,
  label,
  tone,
  className,
}: {
  status: string;
  label?: string;
  tone?: BadgeTone;
  className?: string;
}) {
  const key = status.toUpperCase();
  const resolvedTone = tone ?? STATUS_TONE[key] ?? 'slate';
  const display =
    label ??
    status
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        TONE_MAP[resolvedTone],
        className
      )}
    >
      {display}
    </span>
  );
}

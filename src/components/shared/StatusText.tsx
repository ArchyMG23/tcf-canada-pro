import { CheckCircle2, AlertTriangle, XCircle, Clock, MinusCircle } from 'lucide-react';

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface StatusTextProps {
  tone: StatusTone;
  label: string;
  className?: string;
}

const TONE_MAP: Record<StatusTone, { color: string; Icon: typeof CheckCircle2 }> = {
  success: { color: 'text-[#15803D]', Icon: CheckCircle2 },
  warning: { color: 'text-[#B45309]', Icon: AlertTriangle },
  error: { color: 'text-[#B91C1C]', Icon: XCircle },
  info: { color: 'text-[#1D4ED8]', Icon: Clock },
  neutral: { color: 'text-[#475569]', Icon: MinusCircle },
};

/**
 * Dual-coded status indicator pairing icon and explicit text label.
 * Avoids static pill enclosures and hue-only state signaling.
 */
export function StatusText({ tone, label, className = '' }: StatusTextProps) {
  const { color, Icon } = TONE_MAP[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color} ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

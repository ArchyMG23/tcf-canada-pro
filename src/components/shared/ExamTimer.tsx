import { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Clock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface ExamTimerProps {
  label: string;
  initialSeconds: number;
  mode?: 'countdown' | 'elapsed';
  autoStart?: boolean;
  onComplete?: () => void;
  compact?: boolean;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function ExamTimer({
  label,
  initialSeconds,
  mode = 'countdown',
  autoStart = false,
  onComplete,
  compact = false,
}: ExamTimerProps) {
  const { t } = useLanguage();
  const [seconds, setSeconds] = useState(mode === 'countdown' ? initialSeconds : 0);
  const [running, setRunning] = useState(autoStart);

  useEffect(() => {
    setSeconds(mode === 'countdown' ? initialSeconds : 0);
    setRunning(autoStart);
  }, [initialSeconds, mode, autoStart]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((prev) => {
        if (mode === 'elapsed') return prev + 1;
        if (prev <= 1) {
          setRunning(false);
          if (onComplete) onComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, onComplete]);

  const isLow = mode === 'countdown' && seconds > 0 && seconds <= 60;
  const isFinished = mode === 'countdown' && seconds === 0;

  return (
    <div
      className={`flex items-center justify-between gap-4 rounded-lg border border-[#E2E7F0] bg-white ${
        compact ? 'px-3 py-2' : 'px-4 py-3'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Clock
          className={`w-4 h-4 shrink-0 ${
            isFinished ? 'text-[#B91C1C]' : isLow ? 'text-[#B45309]' : 'text-[#2563EB]'
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-[#64748B] whitespace-nowrap truncate">
            {label}
          </div>
          <div
            className={`font-mono tabular-nums font-semibold leading-tight ${
              compact ? 'text-base' : 'text-lg'
            } ${isFinished ? 'text-[#B91C1C]' : isLow ? 'text-[#B45309]' : 'text-[#0B162C]'}`}
          >
            {formatClock(seconds)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          aria-label={
            running
              ? t(`Mettre en pause : ${label}`, `Pause ${label}`)
              : t(`Démarrer : ${label}`, `Start ${label}`)
          }
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E7F0] text-[#0B162C] hover:bg-[#F4F6FA] transition-colors cursor-pointer"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSeconds(mode === 'countdown' ? initialSeconds : 0);
          }}
          aria-label={t(`Réinitialiser : ${label}`, `Reset ${label}`)}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E7F0] text-[#475569] hover:bg-[#F4F6FA] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

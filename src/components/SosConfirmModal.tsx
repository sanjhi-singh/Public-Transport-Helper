import { AlertTriangle, PhoneCall, X } from 'lucide-react';
import type { TranslationDict } from '../data/translations';

export interface DialTarget {
  serviceName: string;
  number: string;
}

interface SosConfirmModalProps {
  target: DialTarget;
  t: TranslationDict;
  onClose: () => void;
}

export function SosConfirmModal({ target, t, onClose }: SosConfirmModalProps) {
  const cleanTel = target.number.replace(/[^0-9+]/g, '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 bw:bg-black/90 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-confirm-title"
    >
      <div className="w-full sm:max-w-md bg-white bw:bg-black rounded-t-2xl sm:rounded-2xl border border-red-200 bw:border-2 bw:border-white shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 bg-red-600 bw:bg-black text-white border-b border-red-700 bw:border-white">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 id="sos-confirm-title" className="text-lg font-bold">
              {t.sosConfirmTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-white hover:bg-red-700 bw:hover:bg-white bw:hover:text-black transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-base font-semibold text-slate-900 bw:text-white leading-snug">
            {t.sosConfirmQuestionPrefix}{' '}
            <span className="text-red-700 bw:text-white underline">
              {target.serviceName} ({target.number})
            </span>
            ?
          </p>

          <p className="text-xs text-slate-600 bw:text-neutral-300 bg-slate-50 bw:bg-black border border-slate-200 bw:border-white rounded-xl p-3 leading-relaxed">
            {t.sosDisclaimer}
          </p>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm font-semibold text-slate-800 bw:text-white hover:bg-slate-50 bw:hover:bg-neutral-900 transition-colors"
            >
              {t.cancel}
            </button>

            <a
              href={`tel:${cleanTel}`}
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>
                {t.sosConfirmDial} ({target.number})
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

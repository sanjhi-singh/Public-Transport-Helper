import { useState } from 'react';
import { ShieldCheck, Star, X } from 'lucide-react';
import type { StopRecord } from '../data/transitData';
import type { TranslationDict } from '../data/translations';

const AVAILABLE_SAFETY_TAGS = [
  'Well-Lit & Guarded',
  'Clean Shelter',
  'CCTV',
  'Emergency Phone',
  'Tactile Paving / Ramp',
  'Clear Signage',
  'Needs Lighting',
];

export interface StopRatingSubmission {
  stopId: string;
  lightingScore: number;
  cleanlinessScore: number;
  safetyScore: number;
  tags: string[];
}

interface RateStopModalProps {
  stops: StopRecord[];
  initialStopId?: string;
  lockStopSelection?: boolean;
  t: TranslationDict;
  onClose: () => void;
  onSubmit: (submission: StopRatingSubmission) => void;
}

function StarRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <span className="text-xs sm:text-sm font-semibold text-slate-800 bw:text-white">
        {label}
      </span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`${label}: ${star} of 5`}
            onClick={() => onChange(star)}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 bw:border-white hover:border-blue-500 transition-colors"
          >
            <Star
              className={`w-4 h-4 ${
                star <= value
                  ? 'fill-amber-400 text-amber-500 bw:fill-white bw:text-white'
                  : 'text-slate-300 bw:text-neutral-700'
              }`}
            />
          </button>
        ))}
        <span className="ml-1.5 text-xs font-mono font-bold tabular-nums text-slate-700 bw:text-white w-8 text-right">
          {value}.0
        </span>
      </div>
    </div>
  );
}

export function RateStopModal({
  stops,
  initialStopId,
  lockStopSelection = false,
  t,
  onClose,
  onSubmit,
}: RateStopModalProps) {
  const [selectedStopId, setSelectedStopId] = useState<string>(
    initialStopId ?? stops[0]?.id ?? ''
  );
  const [lightingScore, setLightingScore] = useState<number>(5);
  const [cleanlinessScore, setCleanlinessScore] = useState<number>(4);
  const [safetyScore, setSafetyScore] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Well-Lit & Guarded']);

  const selectedStop = stops.find((s) => s.id === selectedStopId) ?? stops[0];

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStop) return;
    onSubmit({
      stopId: selectedStop.id,
      lightingScore,
      cleanlinessScore,
      safetyScore,
      tags: selectedTags,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 bw:bg-black/85 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-stop-title"
    >
      <div className="w-full sm:max-w-lg bg-white bw:bg-black rounded-t-2xl sm:rounded-2xl border border-slate-200 bw:border-2 bw:border-white shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bw:border-white bg-blue-900 bw:bg-black text-white">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-200 bw:text-white">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.rateModalTitle}</span>
            </div>
            <h2 id="rate-stop-title" className="text-lg font-bold mt-0.5">
              {selectedStop?.name}
            </h2>
            <p className="text-xs text-blue-100 bw:text-neutral-300 mt-0.5">
              {t.nearPrefix} {selectedStop?.landmark}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-blue-100 bw:text-white hover:text-white hover:bg-blue-800 bw:hover:bg-white bw:hover:text-black transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {!lockStopSelection && (
            <div>
              <label
                htmlFor="rate-stop-select"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1.5"
              >
                {t.selectStopLabel}
              </label>
              <select
                id="rate-stop-select"
                value={selectedStopId}
                onChange={(e) => setSelectedStopId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bw:border-white bg-white bw:bg-black text-sm font-medium text-slate-900 bw:text-white"
              >
                {stops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.landmark})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3 p-4 rounded-xl bg-slate-50 bw:bg-black border border-slate-200 bw:border-white">
            <StarRow
              label={t.lightingScoreLabel}
              value={lightingScore}
              onChange={setLightingScore}
            />
            <StarRow
              label={t.cleanlinessScoreLabel}
              value={cleanlinessScore}
              onChange={setCleanlinessScore}
            />
            <StarRow
              label={t.safetyScoreLabel}
              value={safetyScore}
              onChange={setSafetyScore}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 bw:text-white mb-2">
              {t.rateModalTags}
            </label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_SAFETY_TAGS.map((tag) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isSelected
                        ? 'bg-blue-900 text-white border-blue-900 bw:bg-white bw:text-black bw:border-white'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 bw:bg-black bw:text-white bw:border-neutral-600 bw:hover:border-white'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 bw:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-700 bw:text-white hover:bg-slate-100 bw:hover:bg-neutral-900 transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 bw:bg-white bw:text-black bw:hover:bg-neutral-200 transition-colors"
            >
              {t.submitRating}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

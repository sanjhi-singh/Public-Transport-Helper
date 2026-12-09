import { Accessibility, Bus, Shield, TrainFront, X } from 'lucide-react';
import type { TranslationDict } from '../data/translations';

interface FareGuideModalProps {
  t: TranslationDict;
  onClose: () => void;
}

export function FareGuideModal({ t, onClose }: FareGuideModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 bw:bg-black/85 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fare-guide-title"
    >
      <div className="w-full sm:max-w-lg bg-white bw:bg-black rounded-t-2xl sm:rounded-2xl border border-slate-200 bw:border-2 bw:border-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bw:border-white bg-blue-900 bw:bg-black text-white">
          <div>
            <h2 id="fare-guide-title" className="text-lg font-bold">
              {t.fareGuide}
            </h2>
            <p className="text-xs text-blue-100 bw:text-neutral-300 mt-0.5">
              Indian City Buses, Metro Rail, Suburban Local & Airport Fares (₹)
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

        <div className="p-5 space-y-4 text-sm text-slate-700 bw:text-white">
          <div className="flex items-start gap-3">
            <Bus className="w-5 h-5 text-blue-700 bw:text-white shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-slate-900 bw:text-white">
                City & Express Buses (DTC, BMTC, BEST)
              </h3>
              <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5 leading-relaxed">
                Standard AC city bus fares range from ₹10 to ₹45. Airport AC shuttles range from ₹50 (DTC 729) to ₹260 (BMTC Vayu Vajra KIA-9). Women riders get free Pink Ticket travel on Delhi DTC buses and Shakti Pass travel on non-AC BMTC city buses.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-3 border-t border-slate-100 bw:border-neutral-800">
            <TrainFront className="w-5 h-5 text-emerald-700 bw:text-white shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-slate-900 bw:text-white">
                Metro Rail & Mumbai Suburban Local
              </h3>
              <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5 leading-relaxed">
                Delhi Metro, Namma Metro, and Mumbai Metro 1 fares typically range ₹15–₹50 (10% discount via NCMC Smart Card / QR). Mumbai Western & Central Local second-class fares start at ₹10–₹20 (Airport Express Metro ₹60).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-3 border-t border-slate-100 bw:border-neutral-800">
            <Shield className="w-5 h-5 text-slate-800 bw:text-white shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-slate-900 bw:text-white">
                Night Safe Buses (Delhi N1, Bengaluru N-BLR)
              </h3>
              <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5 leading-relaxed">
                Operates nightly from 9:00 PM to 4:00 AM along well-lit railway terminals, ISBTs, and hospital hubs with onboard marshals/CCTV (₹15–₹30 flat fare).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-3 border-t border-slate-100 bw:border-neutral-800">
            <Accessibility className="w-5 h-5 text-emerald-700 bw:text-white shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-slate-900 bw:text-white">
                Accessibility & Schedule Notice
              </h3>
              <p className="text-xs text-slate-600 bw:text-neutral-300 mt-0.5 leading-relaxed">
                Metro stations provide elevators, tactile paving, and Women/Divyangjan coaches; low-floor AC buses feature boarding ramps. Crowd levels are labelled mock estimates from typical peak hours.
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 bw:bg-black border-t border-slate-200 bw:border-white flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-sm font-semibold transition-colors"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

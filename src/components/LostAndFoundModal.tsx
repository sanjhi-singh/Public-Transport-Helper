import { useState } from 'react';
import { Calendar, MapPin, PackageSearch, Phone, Plus, X } from 'lucide-react';
import type { LostFoundItem } from '../data/transitData';
import type { TranslationDict } from '../data/translations';

interface LostAndFoundModalProps {
  items: LostFoundItem[];
  t: TranslationDict;
  onClose: () => void;
  onAddItem: (item: Omit<LostFoundItem, 'id'>) => void;
}

export function LostAndFoundModal({
  items,
  t,
  onClose,
  onAddItem,
}: LostAndFoundModalProps) {
  const [filter, setFilter] = useState<'All' | 'Lost' | 'Found'>('All');
  const [status, setStatus] = useState<'Lost' | 'Found'>('Lost');
  const [itemName, setItemName] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('2026-12-08');
  const [contactInfo, setContactInfo] = useState('');

  const filteredItems = items.filter((item) =>
    filter === 'All' ? true : item.status === filter
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !location.trim() || !contactInfo.trim()) return;
    onAddItem({
      status,
      item_name: itemName.trim(),
      location: location.trim(),
      date: date || '2026-12-08',
      contact_info: contactInfo.trim(),
    });
    setItemName('');
    setLocation('');
    setContactInfo('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 bw:bg-black/85 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lost-found-title"
    >
      <div className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col bg-white bw:bg-black rounded-t-2xl sm:rounded-2xl border border-slate-200 bw:border-2 bw:border-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bw:border-white bg-blue-900 bw:bg-black text-white shrink-0">
          <div className="flex items-start gap-3">
            <PackageSearch className="w-5 h-5 text-emerald-400 bw:text-white shrink-0 mt-0.5" />
            <div>
              <h2 id="lost-found-title" className="text-lg font-bold">
                {t.lfTitle}
              </h2>
              <p className="text-xs text-blue-100 bw:text-neutral-300 mt-0.5">
                {t.lfSubtitle}
              </p>
            </div>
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

        <div className="overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Browse Reported Items */}
          <div className="md:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Filter Lost & Found items"
                className="inline-flex p-1 bg-slate-100 bw:bg-black bw:border bw:border-white rounded-xl"
              >
                {(['All', 'Lost', 'Found'] as const).map((tab) => {
                  const label =
                    tab === 'All'
                      ? t.lfFilterAll
                      : tab === 'Lost'
                      ? t.lfFilterLost
                      : t.lfFilterFound;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        filter === tab
                          ? 'bg-slate-900 text-white bw:bg-white bw:text-black'
                          : 'text-slate-600 hover:text-slate-900 bw:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-medium text-slate-500 bw:text-neutral-300 tabular-nums">
                {filteredItems.length}
              </span>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-6 text-center border border-slate-200 bw:border-white rounded-xl text-sm text-slate-500 bw:text-neutral-300">
                {t.lfEmpty}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 bw:divide-neutral-800 border border-slate-200 bw:border-white rounded-xl overflow-hidden">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-white bw:bg-black space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm font-bold text-slate-900 bw:text-white">
                        {item.item_name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 ${
                          item.status === 'Found'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 bw:bg-white bw:text-black bw:border-white'
                            : 'bg-amber-50 text-amber-800 border-amber-200 bw:bg-black bw:text-white bw:border-white bw:border-dashed'
                        }`}
                      >
                        {item.status === 'Found' ? t.lfFilterFound : t.lfFilterLost}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 bw:text-neutral-300">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.date}</span>
                      </span>
                    </div>

                    <p className="text-xs text-slate-700 bw:text-white inline-flex items-center gap-1.5 pt-0.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 bw:text-white shrink-0" />
                      <span>{item.contact_info}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Submit New Lost/Found Report */}
          <form
            onSubmit={handleSubmit}
            className="md:col-span-5 bg-slate-50 bw:bg-black border border-slate-200 bw:border-white rounded-xl p-4 space-y-3.5 self-start"
          >
            <h3 className="text-sm font-bold text-slate-900 bw:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700 bw:text-white" />
              <span>{t.lfReportTitle}</span>
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 bw:text-white mb-1">
                {t.lfStatusLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Lost', 'Found'] as const).map((typeOption) => (
                  <button
                    key={typeOption}
                    type="button"
                    onClick={() => setStatus(typeOption)}
                    className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-colors ${
                      status === typeOption
                        ? 'bg-slate-900 text-white border-slate-900 bw:bg-white bw:text-black bw:border-white'
                        : 'bg-white text-slate-700 border-slate-300 bw:bg-black bw:text-white bw:border-neutral-600'
                    }`}
                  >
                    {typeOption === 'Lost' ? t.lfFilterLost : t.lfFilterFound}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="lf-item-name"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
              >
                {t.lfItemLabel}
              </label>
              <input
                id="lf-item-name"
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={t.lfItemPlaceholder}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bw:border-white bg-white bw:bg-black text-xs text-slate-900 bw:text-white placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="lf-location"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
              >
                {t.lfLocationLabel}
              </label>
              <input
                id="lf-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t.lfLocationPlaceholder}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bw:border-white bg-white bw:bg-black text-xs text-slate-900 bw:text-white placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="lf-date"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
              >
                {t.lfDateLabel}
              </label>
              <input
                id="lf-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bw:border-white bg-white bw:bg-black text-xs text-slate-900 bw:text-white font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="lf-contact"
                className="block text-xs font-semibold text-slate-700 bw:text-white mb-1"
              >
                {t.lfContactLabel}
              </label>
              <input
                id="lf-contact"
                type="text"
                required
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder={t.lfContactPlaceholder}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bw:border-white bg-white bw:bg-black text-xs text-slate-900 bw:text-white placeholder:text-slate-400"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white bw:bg-white bw:text-black bw:hover:bg-neutral-200 text-xs font-semibold transition-colors"
            >
              {t.lfSubmitBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

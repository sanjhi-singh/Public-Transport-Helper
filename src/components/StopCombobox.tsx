import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, MapPin, Search, X } from 'lucide-react';
import type { StopRecord } from '../data/transitData';

interface StopComboboxProps {
  label: string;
  placeholder: string;
  nearPrefix: string;
  stops: StopRecord[];
  selectedStopId: string;
  onSelect: (stopId: string) => void;
  disabledStopId?: string;
}

export function StopCombobox({
  label,
  placeholder,
  nearPrefix,
  stops,
  selectedStopId,
  onSelect,
  disabledStopId,
}: StopComboboxProps) {
  const inputId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedStop = stops.find((s) => s.id === selectedStopId) ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredStops = stops.filter((stop) => {
    if (!normalizedQuery) return true;
    return (
      stop.name.toLowerCase().includes(normalizedQuery) ||
      stop.landmark.toLowerCase().includes(normalizedQuery) ||
      stop.zone.toLowerCase().includes(normalizedQuery)
    );
  });

  const handleOpen = () => {
    setIsOpen(true);
    setQuery('');
  };

  const handleSelectStop = (stopId: string) => {
    onSelect(stopId);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      <label
        htmlFor={inputId}
        className="block text-xs font-semibold text-slate-700 bw:text-white mb-1.5"
      >
        {label}
      </label>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 bw:text-white">
          {isOpen ? (
            <Search className="w-4 h-4" />
          ) : (
            <MapPin className="w-4 h-4 text-emerald-700 bw:text-white" />
          )}
        </div>

        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          value={isOpen ? query : selectedStop ? selectedStop.name : ''}
          placeholder={selectedStop && isOpen ? selectedStop.name : placeholder}
          onFocus={handleOpen}
          onClick={handleOpen}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
              setQuery('');
            }
            if (e.key === 'Enter' && isOpen && filteredStops.length > 0) {
              const firstAvailable = filteredStops.find((s) => s.id !== disabledStopId);
              if (firstAvailable) {
                e.preventDefault();
                handleSelectStop(firstAvailable.id);
              }
            }
          }}
          className="w-full min-h-[44px] pl-9 pr-10 py-2.5 bg-white bw:bg-black border border-slate-300 bw:border-white rounded-xl text-sm font-medium text-slate-900 bw:text-white placeholder:text-slate-400 bw:placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-700 bw:focus:ring-white/40 bw:focus:border-white transition-colors"
        />

        <div className="absolute inset-y-0 right-1 flex items-center">
          {isOpen && query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 bw:text-white hover:text-slate-700 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={`Toggle ${label}`}
              onClick={() => (isOpen ? setIsOpen(false) : handleOpen())}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 bw:text-white hover:text-slate-800 rounded-lg"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {selectedStop && (
        <p className="mt-1.5 text-xs text-slate-500 bw:text-neutral-300 truncate">
          {selectedStop.zone} · {selectedStop.stop_type} · {nearPrefix} {selectedStop.landmark}
        </p>
      )}

      {isOpen && (
        <div
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1.5 max-h-72 overflow-y-auto bg-white bw:bg-black border border-slate-200 bw:border-white rounded-xl shadow-xl divide-y divide-slate-100 bw:divide-neutral-800"
        >
          {filteredStops.length === 0 ? (
            <div className="px-4 py-5 text-sm text-slate-500 bw:text-neutral-300 text-center">
              “{query}”
            </div>
          ) : (
            filteredStops.map((stop) => {
              const isDisabled = stop.id === disabledStopId;
              const isSelected = stop.id === selectedStopId;
              return (
                <button
                  key={stop.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={isDisabled}
                  onClick={() => handleSelectStop(stop.id)}
                  className={`w-full text-left px-3.5 py-2.5 min-h-[48px] flex items-start justify-between gap-3 transition-colors ${
                    isDisabled
                      ? 'opacity-45 cursor-not-allowed bg-slate-50 bw:bg-neutral-900'
                      : isSelected
                      ? 'bg-emerald-50/90 text-slate-900 bw:bg-white bw:text-black'
                      : 'hover:bg-slate-50 text-slate-900 bw:text-white bw:hover:bg-neutral-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{stop.name}</div>
                    <div
                      className={`text-xs truncate mt-0.5 ${
                        isSelected
                          ? 'text-slate-600 bw:text-neutral-800'
                          : 'text-slate-500 bw:text-neutral-300'
                      }`}
                    >
                      {stop.landmark}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-medium shrink-0 mt-0.5 text-right ${
                      isSelected
                        ? 'text-slate-600 bw:text-black'
                        : 'text-slate-500 bw:text-neutral-300'
                    }`}
                  >
                    {stop.stop_type}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { ALL_DISTRICTS, normalizeForSearch, toTitleCase } from '../data/limaDistricts';

interface DistrictAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function DistrictAutocomplete({
  value,
  onChange,
  placeholder = 'Escribe el distrito (ej: Miraflores, Callao, Asia...)',
}: DistrictAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = normalizeForSearch(value);
    if (!q) return ALL_DISTRICTS.slice(0, 12);
    const startsWith = ALL_DISTRICTS.filter((d) =>
      normalizeForSearch(d.name).startsWith(q)
    );
    const contains = ALL_DISTRICTS.filter(
      (d) =>
        !normalizeForSearch(d.name).startsWith(q) &&
        (normalizeForSearch(d.name).includes(q) ||
          normalizeForSearch(d.zone).includes(q))
    );
    return [...startsWith, ...contains].slice(0, 20);
  }, [value]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(toTitleCase(e.target.value));
            setIsOpen(true);
          }}
          onBlur={() => {
            if (value.trim()) {
              onChange(toTitleCase(value.trim()));
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]/10 transition"
        />
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1">
          {suggestions.map((item) => (
            <li key={`${item.zone}-${item.name}`}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(item.name);
                  setIsOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs hover:bg-slate-100 flex items-center justify-between gap-2"
              >
                <span className="font-medium text-slate-900">{item.name}</span>
                <span className="text-[10px] text-slate-500">{item.zone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

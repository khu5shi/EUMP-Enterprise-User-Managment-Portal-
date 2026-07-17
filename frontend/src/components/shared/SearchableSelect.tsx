'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search } from 'lucide-react';

interface Option {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  label?: string;
  placeholder: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export default function SearchableSelect({
  label,
  placeholder,
  options,
  value,
  onChange,
  error,
  disabled = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => o.value === value);

  const filteredOptions = options.filter((o) =>
    o.label.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearch('');
  };

  return (
    <div className="w-full flex flex-col gap-1.5 relative text-left" ref={containerRef}>
      {label && (
        <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen(!isOpen)}
          className={`w-full flex items-center justify-between bg-white border ${
            error ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-350 focus:ring-blue-500/20'
          } hover:border-slate-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors rounded-xl px-4 py-3 text-slate-800 text-sm outline-none`}
        >
          <span className={selectedOption ? 'text-slate-850 font-medium' : 'text-slate-400'}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        </button>

        {isOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-250 rounded-xl shadow-2xl z-50 flex flex-col max-h-60 overflow-hidden">
            <div className="flex items-center border-b border-slate-200 px-3 py-2.5 gap-2 bg-slate-50">
              <Search className="w-4 h-4 text-slate-450 shrink-0" />
              <input
                type="text"
                placeholder="Type to search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent outline-none text-slate-800 text-xs placeholder-slate-450"
              />
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => handleSelect(o.value)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors text-slate-850 text-xs font-semibold ${
                      o.value === value ? 'bg-blue-50/50 text-blue-700' : ''
                    }`}
                  >
                    {o.label}
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-slate-450">
                  No results found.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {error && <span className="text-xs text-red-500 mt-0.5">{error}</span>}
    </div>
  );
}

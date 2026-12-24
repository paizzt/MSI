import { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import Fuse from 'fuse.js';
import { Building2, Check, CheckCircle2, MapPin, Plus, Search, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';

const normalizeText = (value) =>
    String(value || '')
        .toLowerCase()
        .replace(/[.,/_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

export const normalizeOutletTypeCode = (value) => {
    const raw = String(value || '').trim().toUpperCase();
    if (!raw) return '';
    if (raw === 'RS' || raw.includes('RUMAH SAKIT') || raw.startsWith('RS ')) return 'RS';
    if (raw.includes('DINKES') || raw.includes('DINAS KESEHATAN')) return 'DINKES';
    if (raw.includes('KLINIK')) return 'KLINIK';
    if (raw.includes('APOTEK')) return 'APOTEK';
    if (raw.includes('LAINNYA')) return 'LAINNYA';
    return raw;
};

export const mapMasterTypeToMarketingLabel = (value) => {
    const code = normalizeOutletTypeCode(value);
    switch (code) {
        case 'RS':
            return 'RS (Rumah Sakit)';
        case 'DINKES':
            return 'Dinas Kesehatan (DINKES)';
        case 'KLINIK':
            return 'Klinik';
        case 'APOTEK':
            return 'Apotek';
        case 'LAINNYA':
            return 'Lainnya';
        default:
            return '';
    }
};

function HighlightedText({ text, query }) {
    const safeText = String(text || '');
    const tokens = normalizeText(query)
        .split(' ')
        .filter((t) => t.length >= 2);

    if (tokens.length === 0) {
        return <>{safeText}</>;
    }

    const escaped = tokens
        .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .sort((a, b) => b.length - a.length);
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = safeText.split(regex);

    return (
        <>
            {parts.map((part, idx) => {
                const isMatch = tokens.some((t) => part.toLowerCase() === t);
                return isMatch ? (
                    <span key={idx} className="font-bold text-blue-700 underline decoration-blue-600/40 underline-offset-2">
                        {part}
                    </span>
                ) : (
                    <span key={idx}>{part}</span>
                );
            })}
        </>
    );
}

export default function OutletSuggestInput({
    id = 'marketing-outlet-name',
    value = '',
    selectedOutletId = '',
    outlets = [],
    preferredType = '',
    onChangeText,
    onSelectOutlet,
    onClear,
    placeholder = 'Ketik nama outlet (mis. RSUD Labuang Baji)...',
    disabled = false,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const menuRef = useRef(null);
    const listRef = useRef(null);

    const safeValue = String(value ?? '');
    const preferredCode = useMemo(() => normalizeOutletTypeCode(preferredType), [preferredType]);

    const indexedOutlets = useMemo(() => {
        const list = Array.isArray(outlets) ? outlets : [];
        return list
            .filter((o) => o && o.name)
            .map((outlet) => {
                const city = outlet.marketing_area?.name || outlet.city || '';
                const province = outlet.marketing_area?.province || '';
                const typeCode = normalizeOutletTypeCode(outlet.type);
                const aliases = Array.isArray(outlet.mappings)
                    ? outlet.mappings.map((m) => String(m?.raw_name || '').trim()).filter(Boolean)
                    : [];
                const normName = normalizeText(outlet.name);
                const normCity = normalizeText(city);
                const normAliases = aliases.map((a) => normalizeText(a));
                const combined = [normName, normCity, ...normAliases].filter(Boolean).join(' ');

                return {
                    outlet,
                    id: outlet.id,
                    name: String(outlet.name),
                    city,
                    province,
                    typeCode,
                    aliases,
                    aliasText: aliases.join(' '),
                    normName,
                    normCity,
                    normAliases,
                    combined,
                };
            });
    }, [outlets]);

    const fuse = useMemo(() => {
        return new Fuse(indexedOutlets, {
            keys: [
                { name: 'name', weight: 0.7 },
                { name: 'aliasText', weight: 0.2 },
                { name: 'city', weight: 0.1 },
            ],
            threshold: 0.3,
            ignoreLocation: true,
            minMatchCharLength: 2,
        });
    }, [indexedOutlets]);

    const linkedEntry = useMemo(() => {
        if (!selectedOutletId) return null;
        return indexedOutlets.find((item) => String(item.id) === String(selectedOutletId)) || null;
    }, [indexedOutlets, selectedOutletId]);

    const { suggestions, hasExactMatch } = useMemo(() => {
        const q = normalizeText(safeValue);
        const preferredMatches = (item) => (preferredCode && item.typeCode === preferredCode ? 0 : 1);

        if (!q) {
            const sorted = [...indexedOutlets].sort((a, b) => {
                const prefDiff = preferredMatches(a) - preferredMatches(b);
                if (prefDiff !== 0) return prefDiff;
                return a.name.localeCompare(b.name, 'id');
            });
            return {
                suggestions: sorted.slice(0, 10),
                hasExactMatch: true,
            };
        }

        const tokens = q.split(' ').filter(Boolean);
        const exactMatchFound = indexedOutlets.some(
            (item) => item.normName === q || item.normAliases.includes(q)
        );

        const directScored = [];
        const seenIds = new Set();

        for (const item of indexedOutlets) {
            let rank = null;
            if (item.normName === q || item.normAliases.includes(q)) {
                rank = 0;
            } else if (item.normName.startsWith(q)) {
                rank = 1;
            } else if (item.normName.includes(q)) {
                rank = 2;
            } else if (item.normAliases.some((a) => a.includes(q))) {
                rank = 3;
            } else if (tokens.length > 0 && tokens.every((tok) => item.combined.includes(tok))) {
                rank = 4;
            }

            if (rank !== null) {
                directScored.push({ item, rank, pref: preferredMatches(item) });
                seenIds.add(item.id);
            }
        }

        directScored.sort((a, b) => {
            if (a.rank !== b.rank) return a.rank - b.rank;
            if (a.pref !== b.pref) return a.pref - b.pref;
            return a.item.name.localeCompare(b.item.name, 'id');
        });

        const results = directScored.map((entry) => entry.item);

        if (results.length < 8 && q.length >= 2) {
            const fuzzyMatches = fuse.search(safeValue.trim(), { limit: 10 });
            for (const match of fuzzyMatches) {
                if (!seenIds.has(match.item.id)) {
                    seenIds.add(match.item.id);
                    results.push(match.item);
                }
                if (results.length >= 8) break;
            }
        }

        return {
            suggestions: results.slice(0, 8),
            hasExactMatch: exactMatchFound,
        };
    }, [indexedOutlets, safeValue, preferredCode, fuse]);

    const { style: menuStyle, maxHeight, ready } = useFloatingDropdown({
        isOpen,
        triggerRef: containerRef,
        preferredMaxHeight: 300,
        gap: 6,
    });

    useEffect(() => {
        if (!isOpen) return;
        setHighlightedIndex(0);
    }, [isOpen, safeValue, suggestions.length]);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideMouseDown = (event) => {
            const target = event.target;
            if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            setIsOpen(false);
        };

        const handleEscapeCapture = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setIsOpen(false);
                inputRef.current?.blur();
            }
        };

        document.addEventListener('mousedown', handleOutsideMouseDown);
        window.addEventListener('keydown', handleEscapeCapture, true);
        return () => {
            document.removeEventListener('mousedown', handleOutsideMouseDown);
            window.removeEventListener('keydown', handleEscapeCapture, true);
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || !listRef.current) return;
        const activeEl = listRef.current.children[highlightedIndex];
        if (activeEl && typeof activeEl.scrollIntoView === 'function') {
            activeEl.scrollIntoView({ block: 'nearest' });
        }
    }, [highlightedIndex, isOpen]);

    const handlePickOutlet = (entry) => {
        if (!entry) return;
        onSelectOutlet?.(entry.outlet);
        setIsOpen(false);
    };

    const handleTextChange = (event) => {
        const nextVal = event.target.value;
        onChangeText?.(nextVal);
        if (!isOpen) setIsOpen(true);
    };

    const handleKeyDown = (event) => {
        if (disabled) return;

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (suggestions.length > 0) {
                setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
            }
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (suggestions.length > 0) {
                setHighlightedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
            }
        } else if (event.key === 'Enter' && isOpen) {
            event.preventDefault();
            if (suggestions.length > 0 && highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
                handlePickOutlet(suggestions[highlightedIndex]);
            } else {
                setIsOpen(false);
            }
        } else if (event.key === 'Tab') {
            setIsOpen(false);
        }
    };

    const trimmedQuery = safeValue.trim();
    const showInlineSimilarChips =
        !isOpen && !linkedEntry && trimmedQuery.length >= 2 && suggestions.length > 0;

    return (
        <div className="relative min-w-0">
            <div
                ref={containerRef}
                className={`relative flex items-center w-full min-h-[44px] rounded-xl border bg-white transition-all duration-150 ${
                    disabled
                        ? 'bg-slate-100 border-slate-200 cursor-not-allowed opacity-75'
                        : isOpen
                            ? 'border-blue-600 ring-2 ring-blue-100 shadow-sm'
                            : 'border-slate-300 hover:border-slate-400 shadow-sm focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100'
                }`}
            >
                <Search className="w-4 h-4 text-slate-500 ml-3.5 shrink-0 pointer-events-none" aria-hidden="true" />
                <input
                    ref={inputRef}
                    id={id}
                    type="text"
                    autoComplete="off"
                    disabled={disabled}
                    value={safeValue}
                    placeholder={placeholder}
                    role="combobox"
                    aria-expanded={isOpen}
                    aria-autocomplete="list"
                    aria-controls={`${id}-listbox`}
                    style={{ boxShadow: 'none' }}
                    onFocus={() => {
                        if (!disabled) setIsOpen(true);
                    }}
                    onChange={handleTextChange}
                    onKeyDown={handleKeyDown}
                    className="w-full min-w-0 border-none bg-transparent py-2.5 pl-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                />

                {safeValue && !disabled && (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                            onClear?.();
                            setIsOpen(true);
                            inputRef.current?.focus();
                        }}
                        aria-label="Hapus nama outlet"
                        className="absolute right-1.5 inset-y-0 my-auto w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>

            {linkedEntry && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Terhubung Data Outlet
                    </span>
                    {linkedEntry.typeCode && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                            {linkedEntry.typeCode}
                        </span>
                    )}
                    {linkedEntry.city && (
                        <span className="inline-flex items-center gap-1 text-slate-600 truncate">
                            <MapPin className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
                            {linkedEntry.city}
                        </span>
                    )}
                </div>
            )}

            {showInlineSimilarChips && (
                <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                        Outlet mirip di Data Outlet (klik untuk pilih)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {suggestions.slice(0, 4).map((entry) => (
                            <button
                                key={entry.id}
                                type="button"
                                onClick={() => handlePickOutlet(entry)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-white border border-slate-300 hover:border-blue-600 hover:text-blue-700 text-xs font-semibold text-slate-800 transition-colors cursor-pointer max-w-full"
                            >
                                <span className="truncate">{entry.name}</span>
                                {entry.city && (
                                    <span className="text-[11px] font-normal text-slate-500 shrink-0">
                                        ({entry.city})
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[120] rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden animate-dropdown-enter"
                    >
                        <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                {trimmedQuery
                                    ? `Outlet mirip (${suggestions.length})`
                                    : `Data Outlet (${indexedOutlets.length})`}
                            </span>
                            {trimmedQuery && (
                                <span className="text-[11px] font-medium text-slate-500 truncate max-w-[180px]">
                                    Klik untuk isi otomatis
                                </span>
                            )}
                        </div>

                        <div
                            ref={listRef}
                            id={`${id}-listbox`}
                            role="listbox"
                            style={{ maxHeight: `${maxHeight}px` }}
                            className="overflow-y-auto py-1 custom-scrollbar"
                        >
                            {suggestions.length > 0 ? (
                                suggestions.map((entry, idx) => {
                                    const isSelected = String(entry.id) === String(selectedOutletId);
                                    const isHighlighted = idx === highlightedIndex;
                                    return (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            role="option"
                                            aria-selected={isSelected}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handlePickOutlet(entry)}
                                            className={`w-full text-left flex items-start justify-between gap-2.5 px-3.5 py-2.5 min-h-[44px] transition-colors cursor-pointer ${
                                                isSelected
                                                    ? 'bg-slate-100 text-slate-900'
                                                    : isHighlighted
                                                        ? 'bg-slate-50 text-slate-900'
                                                        : 'bg-white text-slate-800 hover:bg-slate-50'
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-semibold text-slate-900 leading-snug break-words">
                                                    <HighlightedText text={entry.name} query={trimmedQuery} />
                                                </div>
                                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                                                    {entry.city && (
                                                        <span className="inline-flex items-center gap-1">
                                                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                                                            {entry.city}
                                                            {entry.province ? `, ${entry.province}` : ''}
                                                        </span>
                                                    )}
                                                    {entry.outlet.pic_name && (
                                                        <span className="truncate">
                                                            PIC: {entry.outlet.pic_name}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                                                {entry.typeCode && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700">
                                                        {entry.typeCode}
                                                    </span>
                                                )}
                                                {isSelected && (
                                                    <Check className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                                )}
                                            </div>
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="px-4 py-4 text-center">
                                    <Building2 className="w-6 h-6 text-slate-400 mx-auto mb-1.5" aria-hidden="true" />
                                    <p className="text-xs font-medium text-slate-600">
                                        {indexedOutlets.length === 0
                                            ? 'Belum ada data outlet tersimpan.'
                                            : 'Tidak ditemukan outlet yang mirip.'}
                                    </p>
                                </div>
                            )}

                            {trimmedQuery && !hasExactMatch && (
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => setIsOpen(false)}
                                    className="w-full text-left flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-blue-700 bg-slate-50 hover:bg-slate-100 border-t border-slate-200 cursor-pointer transition-colors"
                                >
                                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span className="truncate">
                                        Gunakan sebagai outlet baru: &quot;{trimmedQuery}&quot;
                                    </span>
                                </button>
                            )}
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}

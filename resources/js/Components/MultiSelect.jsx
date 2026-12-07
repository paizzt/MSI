import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { ChevronDown, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';

export default function MultiSelect({
    value = [],
    onChange,
    options = [],
    placeholder = 'Pilih...',
    className = '',
    icon: Icon,
    disabled = false,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const containerRef = useRef(null);
    const menuRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);

    const normalizedValues = useMemo(() => {
        const raw = Array.isArray(value)
            ? value
            : (value ? String(value).split(',') : []);
        const seen = new Set();
        const result = [];
        for (const item of raw) {
            const str = String(item ?? '').trim();
            if (str !== '' && !seen.has(str)) {
                seen.add(str);
                result.push(str);
            }
        }
        return result;
    }, [value]);

    const optionMap = useMemo(() => {
        const map = new Map();
        for (const opt of options) {
            if (opt === null || opt === undefined) continue;
            const key = String(opt.value ?? '');
            if (key !== '') {
                map.set(key, { value: key, label: String(opt.label ?? key) });
            }
        }
        return map;
    }, [options]);

    const selectedOptions = useMemo(() => {
        return normalizedValues.map((val) => optionMap.get(val) || { value: val, label: val });
    }, [normalizedValues, optionMap]);

    const availableOptions = useMemo(() => {
        const query = search.trim().toLowerCase();
        return options
            .filter((opt) => opt !== null && opt !== undefined && String(opt.value ?? '') !== '')
            .map((opt) => ({ value: String(opt.value), label: String(opt.label ?? opt.value) }))
            .filter((opt) => !normalizedValues.includes(opt.value))
            .filter((opt) => (query === '' ? true : opt.label.toLowerCase().includes(query)));
    }, [options, normalizedValues, search]);

    const { style: menuStyle, maxHeight, ready } = useFloatingDropdown({
        isOpen,
        triggerRef: containerRef,
        minWidth: 220,
        preferredMaxHeight: 280,
        gap: 6,
    });

    useEffect(() => {
        setHighlightedIndex(0);
    }, [search, availableOptions.length]);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideClick = (event) => {
            const target = event.target;
            if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            setIsOpen(false);
            setSearch('');
        };

        const handleEscapeCapture = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setIsOpen(false);
                setSearch('');
                inputRef.current?.blur();
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('keydown', handleEscapeCapture, true);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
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

    const handleAddOption = (optValue) => {
        const strVal = String(optValue);
        if (normalizedValues.includes(strVal)) return;
        onChange?.([...normalizedValues, strVal]);
        setSearch('');
        setHighlightedIndex(0);
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleRemoveOption = (optValue, event) => {
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        const strVal = String(optValue);
        onChange?.(normalizedValues.filter((v) => v !== strVal));
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleKeyDown = (e) => {
        if (disabled) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (availableOptions.length > 0) {
                setHighlightedIndex((prev) => (prev + 1) % availableOptions.length);
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (availableOptions.length > 0) {
                setHighlightedIndex((prev) => (prev - 1 + availableOptions.length) % availableOptions.length);
            }
        } else if (e.key === 'Enter') {
            if (isOpen && availableOptions.length > 0) {
                e.preventDefault();
                const target = availableOptions[highlightedIndex] || availableOptions[0];
                if (target) handleAddOption(target.value);
            }
        } else if (e.key === 'Backspace' && search === '' && normalizedValues.length > 0) {
            e.preventDefault();
            const lastVal = normalizedValues[normalizedValues.length - 1];
            handleRemoveOption(lastVal);
        }
    };

    const handleContainerClick = () => {
        if (disabled) return;
        setIsOpen(true);
        inputRef.current?.focus();
    };

    const handleCaretClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (disabled) return;
        if (isOpen) {
            setIsOpen(false);
            setSearch('');
        } else {
            setIsOpen(true);
            inputRef.current?.focus();
        }
    };

    const listMaxHeight = selectedOptions.length > 0 ? Math.max(100, maxHeight - 40) : maxHeight;

    return (
        <div className={`relative w-full ${className}`}>
            {/* Selection Input Container */}
            <div
                ref={containerRef}
                onClick={handleContainerClick}
                className={`relative flex items-center w-full min-h-[42px] border rounded-xl px-2.5 py-1.5 pr-9 transition-all duration-150 ${
                    disabled
                        ? 'bg-gray-100 border-gray-200 cursor-not-allowed opacity-75'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm cursor-text'
                            : 'bg-white border-gray-300 hover:border-gray-400 shadow-sm cursor-text'
                }`}
            >
                {Icon && (
                    <span
                        className={`mr-2 shrink-0 flex items-center transition-colors duration-150 ${
                            isOpen ? 'text-blue-600' : 'text-gray-400'
                        }`}
                    >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                )}

                <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                    {selectedOptions.map((opt) => (
                        <span
                            key={opt.value}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gray-100 border border-gray-300 text-gray-800 text-xs font-semibold leading-tight max-w-full"
                        >
                            <span className="truncate max-w-[170px] sm:max-w-[210px]" title={opt.label}>
                                {opt.label}
                            </span>
                            {!disabled && (
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={(e) => handleRemoveOption(opt.value, e)}
                                    aria-label={`Hapus ${opt.label}`}
                                    className="inline-flex items-center justify-center text-gray-500 hover:text-red-600 rounded cursor-pointer shrink-0 transition-colors"
                                >
                                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>
                            )}
                        </span>
                    ))}

                    <input
                        ref={inputRef}
                        type="text"
                        disabled={disabled}
                        value={search}
                        onFocus={() => {
                            if (!disabled) setIsOpen(true);
                        }}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            if (!isOpen) setIsOpen(true);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder={selectedOptions.length === 0 ? placeholder : ''}
                        aria-label={placeholder}
                        aria-expanded={isOpen}
                        aria-autocomplete="list"
                        style={{ boxShadow: 'none' }}
                        className="flex-1 min-w-[64px] border-0 bg-transparent p-0 py-0.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-0"
                    />
                </div>

                {/* Dropdown Caret Button */}
                <button
                    type="button"
                    tabIndex={-1}
                    disabled={disabled}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleCaretClick}
                    aria-label={isOpen ? 'Tutup daftar pilihan' : 'Buka daftar pilihan'}
                    className="absolute right-0 top-0 bottom-0 w-9 flex items-center justify-center cursor-pointer"
                >
                    <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-blue-600' : 'text-gray-500'
                        }`}
                        aria-hidden="true"
                    />
                </button>
            </div>

            {/* Portaled Floating Options List */}
            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[120] bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden animate-dropdown-enter"
                    >
                        <div
                            ref={listRef}
                            role="listbox"
                            aria-multiselectable="true"
                            style={{ maxHeight: `${listMaxHeight}px` }}
                            className="overflow-y-auto py-1 custom-scrollbar divide-y divide-gray-100"
                        >
                            {availableOptions.length > 0 ? (
                                availableOptions.map((option, idx) => {
                                    const isHighlighted = idx === highlightedIndex;
                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            role="option"
                                            aria-selected={false}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleAddOption(option.value)}
                                            className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors cursor-pointer block ${
                                                isHighlighted
                                                    ? 'bg-gray-100 text-blue-700 font-medium'
                                                    : 'bg-white text-gray-800 hover:bg-gray-100'
                                            }`}
                                        >
                                            <span className="block truncate">{option.label}</span>
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="px-3.5 py-3 text-sm text-gray-500 text-center bg-white">
                                    {search.trim() !== ''
                                        ? 'Tidak ada pilihan yang cocok.'
                                        : 'Semua pilihan sudah terpilih.'}
                                </div>
                            )}
                        </div>

                        {selectedOptions.length > 0 && (
                            <div className="px-3.5 py-2 bg-gray-50 border-t border-gray-200 flex items-center justify-between gap-2 text-xs">
                                <span className="text-gray-600 font-semibold">
                                    {selectedOptions.length} terpilih
                                </span>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                        onChange?.([]);
                                        setSearch('');
                                    }}
                                    className="font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                                >
                                    Hapus semua
                                </button>
                            </div>
                        )}
                    </div>
                </Portal>
            )}
        </div>
    );
}

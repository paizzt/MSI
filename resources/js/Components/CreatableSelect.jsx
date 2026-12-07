import { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';

export default function CreatableSelect({
    value = '',
    onChange,
    options = [],
    placeholder = 'Cari atau ketik baru...',
    className = '',
    disabled = false,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const menuRef = useRef(null);
    const listRef = useRef(null);

    const safeValue = String(value ?? '');

    const normalizedOptions = useMemo(() => {
        const list = Array.isArray(options) ? options : [];
        return list.map((opt) =>
            typeof opt === 'string'
                ? { label: opt, value: opt }
                : { label: String(opt?.label ?? opt?.value ?? ''), value: String(opt?.value ?? '') }
        );
    }, [options]);

    const filteredOptions = useMemo(() => {
        const q = safeValue.trim().toLowerCase();
        if (!q) return normalizedOptions;
        return normalizedOptions.filter((option) => option.label.toLowerCase().includes(q));
    }, [normalizedOptions, safeValue]);

    const hasExactMatch = useMemo(() => {
        const q = safeValue.trim().toLowerCase();
        if (!q) return true;
        return normalizedOptions.some((opt) => opt.label.trim().toLowerCase() === q);
    }, [normalizedOptions, safeValue]);

    const { style: menuStyle, maxHeight, ready } = useFloatingDropdown({
        isOpen,
        triggerRef: containerRef,
        preferredMaxHeight: 260,
        gap: 6,
    });

    useEffect(() => {
        if (!isOpen) return;
        setHighlightedIndex(0);
    }, [isOpen, safeValue, filteredOptions.length]);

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

    const handleSelectValue = (val) => {
        onChange?.(val);
        setIsOpen(false);
    };

    const handleKeyDown = (event) => {
        if (disabled) return;

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (filteredOptions.length > 0) {
                setHighlightedIndex((prev) => (prev + 1) % filteredOptions.length);
            }
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!isOpen) {
                setIsOpen(true);
                return;
            }
            if (filteredOptions.length > 0) {
                setHighlightedIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
            }
        } else if (event.key === 'Enter' && isOpen) {
            event.preventDefault();
            if (filteredOptions.length > 0) {
                handleSelectValue(filteredOptions[highlightedIndex]?.value ?? filteredOptions[0].value);
            } else if (safeValue.trim() !== '') {
                handleSelectValue(safeValue.trim());
            }
        }
    };

    return (
        <div className={`relative ${className}`}>
            <div
                ref={containerRef}
                onClick={() => {
                    if (disabled) return;
                    setIsOpen(true);
                    inputRef.current?.focus();
                }}
                className={`relative flex items-center w-full min-h-[42px] overflow-hidden rounded-xl border transition-all duration-150 ${
                    disabled
                        ? 'bg-gray-100 border-gray-200 cursor-not-allowed opacity-75'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm cursor-text'
                            : 'bg-white border-gray-300 hover:border-gray-400 shadow-sm cursor-text focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100'
                }`}
            >
                <input
                    ref={inputRef}
                    type="text"
                    disabled={disabled}
                    value={safeValue}
                    placeholder={placeholder}
                    aria-expanded={isOpen}
                    aria-autocomplete="list"
                    style={{ boxShadow: 'none' }}
                    onFocus={() => {
                        if (!disabled) setIsOpen(true);
                    }}
                    onChange={(event) => {
                        onChange?.(event.target.value);
                        if (!isOpen) setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    className={`w-full border-none bg-transparent py-2.5 pl-3.5 text-sm leading-5 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-0 ${
                        safeValue ? 'pr-14 font-medium' : 'pr-9 font-normal'
                    }`}
                />

                {safeValue && !disabled && (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                            e.stopPropagation();
                            onChange?.('');
                            inputRef.current?.focus();
                        }}
                        aria-label="Hapus teks"
                        className="absolute right-8 inset-y-0 flex items-center px-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                )}

                <button
                    type="button"
                    tabIndex={-1}
                    disabled={disabled}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (disabled) return;
                        setIsOpen((prev) => !prev);
                        if (!isOpen) inputRef.current?.focus();
                    }}
                    aria-label={isOpen ? 'Tutup pilihan' : 'Buka pilihan'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 cursor-pointer"
                >
                    <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-blue-600' : 'text-gray-500'
                        }`}
                        aria-hidden="true"
                    />
                </button>
            </div>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[120] rounded-xl bg-white border border-gray-200 shadow-xl overflow-hidden animate-dropdown-enter"
                    >
                        <div
                            ref={listRef}
                            role="listbox"
                            style={{ maxHeight: `${maxHeight}px` }}
                            className="overflow-y-auto py-1 custom-scrollbar"
                        >
                            {!hasExactMatch && safeValue.trim() !== '' && (
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleSelectValue(safeValue.trim())}
                                    className="w-full text-left flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-blue-700 bg-gray-50 hover:bg-gray-100 border-b border-gray-200 cursor-pointer transition-colors"
                                >
                                    <Plus className="w-4 h-4 shrink-0" />
                                    <span className="truncate">Gunakan &quot;{safeValue.trim()}&quot;</span>
                                </button>
                            )}

                            {filteredOptions.length === 0 && safeValue.trim() === '' ? (
                                <div className="px-3.5 py-3 text-sm text-gray-500 text-center">
                                    Ketik nilai baru atau pilih dari daftar.
                                </div>
                            ) : (
                                filteredOptions.map((option, idx) => {
                                    const isSelected = String(option.value) === safeValue;
                                    const isHighlighted = idx === highlightedIndex;
                                    return (
                                        <button
                                            key={`${option.value}-${idx}`}
                                            type="button"
                                            role="option"
                                            aria-selected={isSelected}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleSelectValue(option.value)}
                                            className={`w-full text-left flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                                                isSelected
                                                    ? 'bg-gray-100 text-blue-700 font-semibold'
                                                    : isHighlighted
                                                        ? 'bg-gray-100 text-gray-900 font-medium'
                                                        : 'bg-white text-gray-800 hover:bg-gray-100'
                                            }`}
                                        >
                                            <span className="block truncate">{option.label}</span>
                                            {isSelected && (
                                                <Check className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                            )}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}

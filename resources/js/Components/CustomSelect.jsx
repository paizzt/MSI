import { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';

export default function CustomSelect({
    value,
    onChange,
    options = [],
    placeholder = 'Pilih...',
    className = '',
    buttonClassName = '',
    icon: Icon,
    compact = false,
    disabled = false,
    searchable,
    size = 'md',
    minMenuWidth = 0,
    align = 'left',
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const triggerRef = useRef(null);
    const menuRef = useRef(null);
    const listRef = useRef(null);
    const searchInputRef = useRef(null);

    const safeOptions = useMemo(() => (Array.isArray(options) ? options : []), [options]);

    const selectedOption = useMemo(() => {
        const vClean = String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return (
            safeOptions.find((opt) => String(opt.value) === String(value)) ||
            safeOptions.find((opt) => {
                const oClean = String(opt.value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
                return oClean && vClean && oClean === vClean;
            }) ||
            safeOptions.find((opt) => {
                const oClean = String(opt.value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
                const isNumeric = /^\d+$/.test(vClean) || /^\d+$/.test(oClean);
                return !isNumeric && oClean && vClean.length >= 3 && (oClean.includes(vClean) || vClean.includes(oClean));
            }) ||
            null
        );
    }, [safeOptions, value]);

    const showSearch = searchable !== undefined ? Boolean(searchable) : safeOptions.length > 8;

    const filteredOptions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return safeOptions;
        return safeOptions.filter((opt) => String(opt.label ?? '').toLowerCase().includes(q));
    }, [safeOptions, query]);

    const { style: menuStyle, maxHeight, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: minMenuWidth,
        preferredMaxHeight: showSearch ? 300 : 260,
        gap: 6,
        align,
    });

    const closeMenu = () => {
        setIsOpen(false);
        setQuery('');
    };

    const handleSelect = (option) => {
        if (!option || option.disabled) return;
        onChange?.(option.value);
        closeMenu();
    };

    useEffect(() => {
        if (!isOpen) return;

        const selectedIdx = filteredOptions.findIndex(
            (opt) => selectedOption && String(opt.value) === String(selectedOption.value)
        );
        setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
    }, [isOpen, query, filteredOptions.length]);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideMouseDown = (event) => {
            const target = event.target;
            if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            closeMenu();
        };

        const handleEscapeCapture = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
                triggerRef.current?.focus();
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
        } else if (event.key === 'Enter') {
            if (isOpen && filteredOptions.length > 0) {
                event.preventDefault();
                handleSelect(filteredOptions[highlightedIndex] || filteredOptions[0]);
            }
        } else if (event.key === ' ' && event.target === triggerRef.current) {
            event.preventDefault();
            setIsOpen((prev) => !prev);
        }
    };

    const isSm = size === 'sm';
    const sizeClasses = isSm ? 'min-h-[36px] py-1.5 text-xs' : 'min-h-[42px] py-2.5 text-sm';
    const paddingClasses = compact
        ? 'md:pl-0 md:pr-0 md:group-hover:pl-3.5 md:group-hover:pr-9 pl-3.5 pr-9'
        : Icon
            ? (isSm ? 'pl-8 pr-8' : 'pl-10 pr-9')
            : (isSm ? 'pl-3 pr-8' : 'pl-3.5 pr-9');

    const listMaxHeight = showSearch ? Math.max(100, maxHeight - 50) : maxHeight;

    return (
        <div className={`relative ${className}`}>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                onClick={() => {
                    if (disabled) return;
                    setIsOpen((prev) => {
                        if (prev) setQuery('');
                        return !prev;
                    });
                }}
                onKeyDown={handleKeyDown}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className={twMerge(
                    'relative w-full flex items-center text-left rounded-xl border transition-all duration-150 focus:outline-none',
                    sizeClasses,
                    paddingClasses,
                    disabled
                        ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed opacity-75'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm cursor-pointer'
                            : 'bg-white border-gray-300 hover:border-gray-400 shadow-sm cursor-pointer focus:border-blue-600 focus:ring-2 focus:ring-blue-100',
                    buttonClassName
                )}
            >
                {Icon && (
                    <span
                        className={`pointer-events-none absolute inset-y-0 flex items-center transition-colors duration-150 ${
                            isOpen ? 'text-blue-600' : 'text-gray-400'
                        } ${
                            compact
                                ? 'md:left-1/2 md:-translate-x-1/2 md:pl-0 md:group-hover:left-0 md:group-hover:translate-x-0 md:group-hover:pl-3 left-0 pl-3'
                                : (isSm ? 'left-0 pl-2.5' : 'left-0 pl-3')
                        }`}
                    >
                        <Icon className={isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
                    </span>
                )}

                <span
                    className={`block truncate flex-1 ${
                        !selectedOption
                            ? 'text-gray-400 font-normal'
                            : buttonClassName
                                ? 'font-semibold'
                                : 'text-gray-900 font-medium'
                    } ${compact ? 'md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200' : ''}`}
                >
                    {selectedOption ? selectedOption.label : placeholder}
                </span>

                <span
                    className={`pointer-events-none absolute inset-y-0 right-0 flex items-center ${
                        isSm ? 'pr-2.5' : 'pr-3'
                    } ${compact ? 'md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200' : ''}`}
                >
                    <ChevronDown
                        className={`${isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-blue-600' : 'text-gray-500'
                        }`}
                        aria-hidden="true"
                    />
                </span>
            </button>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        style={menuStyle}
                        className="z-[120] rounded-xl bg-white border border-gray-200 shadow-xl overflow-hidden animate-dropdown-enter"
                    >
                        {showSearch && (
                            <div className="p-2 border-b border-gray-100 bg-gray-50">
                                <div className="relative flex items-center">
                                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 pointer-events-none" />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        placeholder="Cari pilihan..."
                                        className="w-full pl-8 pr-7 py-1.5 text-xs sm:text-sm bg-white border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                                    />
                                    {query && (
                                        <button
                                            type="button"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => setQuery('')}
                                            className="absolute right-2 p-0.5 text-gray-400 hover:text-gray-700 rounded cursor-pointer"
                                            aria-label="Hapus pencarian"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        <div
                            ref={listRef}
                            role="listbox"
                            style={{ maxHeight: `${listMaxHeight}px` }}
                            className="overflow-y-auto py-1 custom-scrollbar"
                        >
                            {filteredOptions.length === 0 ? (
                                <div className="px-3.5 py-3 text-xs sm:text-sm text-gray-500 text-center">
                                    {query.trim() !== '' ? 'Pilihan tidak ditemukan.' : 'Tidak ada pilihan tersedia.'}
                                </div>
                            ) : (
                                filteredOptions.map((option, idx) => {
                                    const isSelected = selectedOption && String(option.value) === String(selectedOption.value);
                                    const isHighlighted = idx === highlightedIndex;
                                    return (
                                        <button
                                            key={`${option.value}-${idx}`}
                                            type="button"
                                            role="option"
                                            aria-selected={Boolean(isSelected)}
                                            disabled={Boolean(option.disabled)}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleSelect(option)}
                                            className={`w-full text-left flex items-center justify-between gap-2 px-3.5 transition-colors ${
                                                isSm ? 'py-2 text-xs' : 'py-2.5 text-sm'
                                            } ${
                                                option.disabled
                                                    ? 'text-gray-400 cursor-not-allowed bg-white'
                                                    : isSelected
                                                        ? 'bg-gray-100 text-blue-700 font-semibold cursor-pointer'
                                                        : isHighlighted
                                                            ? 'bg-gray-100 text-gray-900 font-medium cursor-pointer'
                                                            : 'bg-white text-gray-800 hover:bg-gray-100 cursor-pointer'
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

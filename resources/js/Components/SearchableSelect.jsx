import { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { Check, ChevronDown, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';

export default function SearchableSelect({
    value,
    onChange,
    options = [],
    placeholder = 'Cari atau pilih...',
    className = '',
    icon: Icon,
    compact = false,
    disabled = false,
    size = 'md',
    minMenuWidth = 0,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(0);

    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const menuRef = useRef(null);
    const listRef = useRef(null);

    const safeOptions = useMemo(() => (Array.isArray(options) ? options : []), [options]);

    const selectedOption = useMemo(
        () => safeOptions.find((o) => String(o.value) === String(value)) || null,
        [safeOptions, value]
    );

    const filteredOptions = useMemo(() => {
        if (!isTyping || query.trim() === '') return safeOptions;
        const normalizedQuery = query.toLowerCase().replace(/\s+/g, '');
        return safeOptions.filter((option) =>
            String(option.label ?? '')
                .toLowerCase()
                .replace(/\s+/g, '')
                .includes(normalizedQuery)
        );
    }, [safeOptions, query, isTyping]);

    const { style: menuStyle, maxHeight, ready } = useFloatingDropdown({
        isOpen,
        triggerRef: containerRef,
        minWidth: minMenuWidth,
        preferredMaxHeight: 270,
        gap: 6,
    });

    const closeMenu = () => {
        setIsOpen(false);
        setIsTyping(false);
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
            if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            closeMenu();
        };

        const handleEscapeCapture = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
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
        }
    };

    const isSm = size === 'sm';
    const hasSearchText = isTyping && query !== '';
    const displayValue = isTyping ? query : (selectedOption ? selectedOption.label : '');

    return (
        <div className={`relative ${className}`}>
            <div
                ref={containerRef}
                onClick={() => {
                    if (disabled) return;
                    setIsOpen(true);
                    inputRef.current?.focus();
                }}
                className={`relative flex items-center w-full overflow-hidden rounded-xl border transition-all duration-150 ${
                    isSm ? 'min-h-[36px]' : 'min-h-[42px]'
                } ${
                    disabled
                        ? 'bg-gray-100 border-gray-200 cursor-not-allowed opacity-75'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm cursor-text'
                            : 'bg-white border-gray-300 hover:border-gray-400 shadow-sm cursor-text focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100'
                }`}
            >
                {Icon && (
                    <span
                        className={`pointer-events-none absolute inset-y-0 flex items-center z-20 transition-colors duration-150 ${
                            isOpen ? 'text-blue-600' : 'text-gray-400'
                        } ${
                            compact
                                ? 'md:left-1/2 md:-translate-x-1/2 md:pl-0 md:group-hover:left-0 md:group-hover:translate-x-0 md:group-hover:pl-3 left-0 pl-3'
                                : 'left-0 pl-3'
                        }`}
                    >
                        <Icon className={isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
                    </span>
                )}

                <input
                    ref={inputRef}
                    type="text"
                    disabled={disabled}
                    value={displayValue}
                    placeholder={placeholder}
                    aria-expanded={isOpen}
                    aria-autocomplete="list"
                    style={{ boxShadow: 'none' }}
                    onFocus={() => {
                        if (!disabled) setIsOpen(true);
                    }}
                    onChange={(event) => {
                        setIsTyping(true);
                        setQuery(event.target.value);
                        if (!isOpen) setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    className={`w-full border-none bg-transparent leading-5 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-0 truncate ${
                        isSm ? 'py-1.5 text-xs' : 'py-2.5 text-sm'
                    } ${selectedOption && !isTyping ? 'font-medium' : 'font-normal'} ${
                        compact
                            ? 'md:px-0 md:group-hover:pl-10 md:group-hover:pr-9 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200 relative z-10'
                            : ''
                    } ${Icon ? 'pl-10' : 'pl-3.5'} ${hasSearchText ? 'pr-14' : 'pr-9'}`}
                />

                {hasSearchText && !disabled && (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => {
                            e.stopPropagation();
                            setQuery('');
                            setIsTyping(false);
                            inputRef.current?.focus();
                        }}
                        aria-label="Hapus pencarian"
                        className="absolute right-8 inset-y-0 flex items-center px-1 text-gray-400 hover:text-gray-700 cursor-pointer z-20"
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
                        if (isOpen) {
                            closeMenu();
                        } else {
                            setIsOpen(true);
                            inputRef.current?.focus();
                        }
                    }}
                    aria-label={isOpen ? 'Tutup pilihan' : 'Buka pilihan'}
                    className={`absolute inset-y-0 right-0 flex items-center pr-3 z-20 cursor-pointer ${
                        compact
                            ? 'md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200 pointer-events-none md:group-hover:pointer-events-auto'
                            : ''
                    }`}
                >
                    <ChevronDown
                        className={`${isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} transition-transform duration-200 ${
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
                            {filteredOptions.length === 0 ? (
                                <div className="px-3.5 py-3 text-xs sm:text-sm text-gray-500 text-center">
                                    {isTyping && query.trim() !== ''
                                        ? 'Pencarian tidak ditemukan.'
                                        : 'Tidak ada pilihan tersedia.'}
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

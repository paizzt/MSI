import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';
import {
    MONTH_NAMES_ID,
    parseIsoMonth,
    toIsoMonth,
    getTodayMonthIso,
    formatIndonesianMonth,
} from '@/Utils/indonesianCalendar';

export default function CustomMonthPicker({
    value = '',
    onChange,
    placeholder = 'Pilih Bulan',
    clearLabel = 'Semua Bulan',
    id,
    ariaLabel,
    disabled = false,
    clearable = true,
    compact = false,
    className = '',
    inputClassName = '',
}) {
    const [isOpen, setIsOpen] = useState(false);

    const parsedValue = useMemo(() => parseIsoMonth(value), [value]);
    const todayParsed = useMemo(() => parseIsoMonth(getTodayMonthIso()), []);
    const [viewYear, setViewYear] = useState(parsedValue?.year ?? todayParsed.year);

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    const { style: baseMenuStyle, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: 288,
        preferredMaxHeight: 340,
        gap: 6,
    });

    const popoverStyle = useMemo(() => {
        if (!ready) return baseMenuStyle;
        const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
        const targetW = Math.min(296, viewportW - 16);
        const parsedLeft = parseFloat(baseMenuStyle.left || '8');
        const clampedLeft = Math.max(8, Math.min(parsedLeft, viewportW - targetW - 8));
        return {
            ...baseMenuStyle,
            width: `${targetW}px`,
            left: `${Math.round(clampedLeft)}px`,
        };
    }, [baseMenuStyle, ready]);

    useEffect(() => {
        if (!isOpen) return;
        setViewYear(parsedValue?.year ?? todayParsed.year);
    }, [isOpen, parsedValue, todayParsed]);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutsideMouseDown = (event) => {
            const target = event.target;
            if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            setIsOpen(false);
        };

        const handleEscapeCapture = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideMouseDown);
        window.addEventListener('keydown', handleEscapeCapture, true);
        return () => {
            document.removeEventListener('mousedown', handleOutsideMouseDown);
            window.removeEventListener('keydown', handleEscapeCapture, true);
        };
    }, [isOpen]);

    const displayText = useMemo(
        () => (parsedValue ? formatIndonesianMonth(value) : ''),
        [parsedValue, value]
    );

    const handlePickMonth = (monthIdx) => {
        onChange?.(toIsoMonth(viewYear, monthIdx));
        setIsOpen(false);
    };

    const handlePickCurrentMonth = () => {
        onChange?.(getTodayMonthIso());
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e?.stopPropagation?.();
        onChange?.('');
        setIsOpen(false);
    };

    const showClearBtn = Boolean(displayText) && clearable && !disabled;

    return (
        <div className={`w-full relative min-w-0 ${className}`}>
            <div
                ref={triggerRef}
                className={`relative flex items-center w-full ${
                    compact ? 'min-h-[34px] rounded-lg' : 'min-h-[44px] rounded-xl'
                } border transition-colors ${
                    disabled
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm'
                            : compact
                                ? 'bg-slate-50 border-slate-200 hover:border-slate-300'
                                : 'bg-white border-slate-300 hover:border-slate-400 shadow-sm'
                } ${inputClassName}`}
            >
                <button
                    id={id}
                    type="button"
                    disabled={disabled}
                    aria-label={ariaLabel || placeholder}
                    aria-expanded={isOpen}
                    aria-haspopup="dialog"
                    onClick={() => {
                        if (!disabled) setIsOpen((prev) => !prev);
                    }}
                    className={`w-full min-w-0 flex items-center justify-between gap-1.5 ${
                        compact
                            ? `pl-2.5 ${showClearBtn ? 'pr-12' : 'pr-7'} py-1.5 text-xs`
                            : `pl-3.5 ${showClearBtn ? 'pr-16' : 'pr-9'} py-2.5 text-sm`
                    } text-left focus:outline-none ${
                        disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                >
                    <span
                        className={`block truncate ${
                            displayText
                                ? compact
                                    ? 'text-slate-800 font-semibold'
                                    : 'text-slate-900 font-medium'
                                : 'text-slate-500 font-normal'
                        }`}
                    >
                        {displayText || placeholder}
                    </span>
                </button>

                {showClearBtn && (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleClear}
                        aria-label="Hapus pilihan bulan"
                        className="absolute right-8 inset-y-0 my-auto w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                )}

                <span
                    className={`pointer-events-none absolute inset-y-0 right-0 flex items-center ${
                        compact ? 'pr-2' : 'pr-3'
                    } ${
                        isOpen ? 'text-blue-600' : 'text-slate-500'
                    }`}
                >
                    <Calendar className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} aria-hidden="true" />
                </span>
            </div>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        role="dialog"
                        aria-label="Kalender pilih bulan"
                        style={popoverStyle}
                        className="z-[140] rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden animate-dropdown-enter select-none"
                    >
                        <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => setViewYear((prev) => prev - 1)}
                                aria-label="Tahun sebelumnya"
                                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white hover:border hover:border-slate-200 cursor-pointer"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-sm font-bold text-slate-900 tabular-nums">{viewYear}</span>
                            <button
                                type="button"
                                onClick={() => setViewYear((prev) => prev + 1)}
                                aria-label="Tahun berikutnya"
                                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white hover:border hover:border-slate-200 cursor-pointer"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 grid grid-cols-3 gap-2">
                            {MONTH_NAMES_ID.map((monthName, idx) => {
                                const isSelected =
                                    parsedValue && parsedValue.year === viewYear && parsedValue.month === idx;
                                const isThisMonth =
                                    todayParsed.year === viewYear && todayParsed.month === idx;

                                return (
                                    <button
                                        key={monthName}
                                        type="button"
                                        onClick={() => handlePickMonth(idx)}
                                        className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                            isSelected
                                                ? 'bg-blue-600 text-white shadow-sm'
                                                : isThisMonth
                                                    ? 'border border-blue-600 text-blue-700 bg-white hover:bg-slate-100'
                                                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-blue-600 hover:text-blue-700'
                                        }`}
                                    >
                                        {monthName}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={handlePickCurrentMonth}
                                className="px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-blue-700 hover:bg-slate-200 transition-colors cursor-pointer"
                            >
                                Bulan Ini
                            </button>
                            <div className="flex items-center gap-1.5">
                                {showClearBtn && (
                                    <button
                                        type="button"
                                        onClick={handleClear}
                                        className="px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-red-700 hover:bg-slate-200 transition-colors cursor-pointer"
                                    >
                                        {clearLabel}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}

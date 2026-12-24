import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';
import {
    MONTH_NAMES_ID,
    MONTH_SHORT_ID,
    DAY_SHORT_ID,
    parseIsoDate,
    getTodayIso,
    formatIndonesianDate,
    buildCalendarCells,
    addMonths,
    isDateOutOfBounds,
} from '@/Utils/indonesianCalendar';

export default function CustomDatePicker({
    value = '',
    onChange,
    placeholder = 'Pilih Tanggal',
    displayFormat = 'DD MMM YYYY',
    id,
    name,
    ariaLabel,
    required = false,
    disabled = false,
    readOnly = false,
    clearable = true,
    compact = false,
    className = '',
    inputClassName = '',
    minDate = '',
    maxDate = '',
}) {
    const isInteractive = !disabled;
    const [isOpen, setIsOpen] = useState(false);
    const [panelView, setPanelView] = useState('days'); // 'days' | 'months' | 'years'

    const parsedValue = useMemo(() => parseIsoDate(value), [value]);
    const todayParsed = useMemo(() => parseIsoDate(getTodayIso()), []);

    const [viewYear, setViewYear] = useState(parsedValue?.year ?? todayParsed.year);
    const [viewMonth, setViewMonth] = useState(parsedValue?.month ?? todayParsed.month);
    const [yearPageStart, setYearPageStart] = useState(
        Math.floor((parsedValue?.year ?? todayParsed.year) / 12) * 12
    );

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    const { style: baseMenuStyle, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: 304,
        preferredMaxHeight: 390,
        gap: 6,
    });

    const popoverStyle = useMemo(() => {
        if (!ready) return baseMenuStyle;
        const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
        const targetW = Math.min(312, viewportW - 16);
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
        const base = parsedValue || todayParsed;
        setViewYear(base.year);
        setViewMonth(base.month);
        setYearPageStart(Math.floor(base.year / 12) * 12);
        setPanelView('days');
    }, [isOpen]);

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

    const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);
    const formattedValue = useMemo(
        () => (parsedValue ? formatIndonesianDate(value, displayFormat) : ''),
        [parsedValue, value, displayFormat]
    );

    const handleSelectDate = (iso) => {
        if (isDateOutOfBounds(iso, minDate, maxDate)) return;
        onChange?.(iso);
        setIsOpen(false);
    };

    const handleSelectToday = () => {
        const todayIso = getTodayIso();
        if (isDateOutOfBounds(todayIso, minDate, maxDate)) return;
        onChange?.(todayIso);
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e?.stopPropagation?.();
        onChange?.('');
        setIsOpen(false);
    };

    const handleStepMonth = (delta) => {
        const next = addMonths(viewYear, viewMonth, delta);
        setViewYear(next.year);
        setViewMonth(next.month);
    };

    const showClearBtn = Boolean(formattedValue) && clearable && !required && isInteractive && !readOnly;

    return (
        <div className={`w-full relative min-w-0 ${className}`}>
            {required && (
                <input
                    tabIndex={-1}
                    aria-hidden="true"
                    required
                    value={value || ''}
                    onChange={() => {}}
                    className="absolute bottom-0 left-1/2 w-0 h-0 opacity-0 pointer-events-none"
                />
            )}

            <div
                ref={triggerRef}
                className={`relative flex items-center w-full rounded-xl border transition-colors ${
                    compact ? 'min-h-[38px] rounded-lg' : 'min-h-[44px]'
                } ${
                    !isInteractive
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm'
                            : 'bg-white border-slate-300 hover:border-slate-400 shadow-sm'
                } ${inputClassName}`}
            >
                <button
                    id={id}
                    name={name}
                    type="button"
                    disabled={!isInteractive}
                    aria-label={ariaLabel || placeholder}
                    aria-expanded={isOpen}
                    aria-haspopup="dialog"
                    onClick={() => {
                        if (!isInteractive) return;
                        setIsOpen((prev) => !prev);
                    }}
                    className={`w-full min-w-0 flex items-center justify-between gap-2 text-left focus:outline-none ${
                        compact ? 'px-2.5 py-1.5 text-xs' : 'pl-3.5 pr-9 py-2.5 text-sm'
                    } ${showClearBtn ? (compact ? 'pr-12' : 'pr-16') : compact ? 'pr-7' : 'pr-9'} ${
                        isInteractive ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                >
                    <span
                        className={`block truncate tabular-nums ${
                            formattedValue ? 'text-slate-900 font-medium' : 'text-slate-400 font-normal'
                        }`}
                    >
                        {formattedValue || placeholder}
                    </span>
                </button>

                {showClearBtn && (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleClear}
                        aria-label="Hapus tanggal"
                        className={`absolute inset-y-0 my-auto flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer ${
                            compact ? 'right-6 w-6 h-6' : 'right-8 w-7 h-7'
                        }`}
                    >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                )}

                <span
                    className={`pointer-events-none absolute inset-y-0 right-0 flex items-center ${
                        compact ? 'pr-2' : 'pr-3'
                    } ${isOpen ? 'text-blue-600' : 'text-slate-500'}`}
                >
                    <Calendar className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} aria-hidden="true" />
                </span>
            </div>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        role="dialog"
                        aria-label="Kalender pilih tanggal"
                        style={popoverStyle}
                        className="z-[140] rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden animate-dropdown-enter select-none"
                    >
                        {/* Header Bulan & Tahun */}
                        <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    if (panelView === 'years') {
                                        setYearPageStart((prev) => prev - 12);
                                    } else if (panelView === 'months') {
                                        setViewYear((prev) => prev - 1);
                                    } else {
                                        handleStepMonth(-1);
                                    }
                                }}
                                aria-label="Sebelumnya"
                                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white hover:border hover:border-slate-200 transition-colors cursor-pointer shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>

                            <div className="flex items-center gap-1 min-w-0">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPanelView((prev) => (prev === 'months' ? 'days' : 'months'))
                                    }
                                    className={`px-2.5 py-1.5 rounded-lg text-sm font-bold transition-colors cursor-pointer truncate ${
                                        panelView === 'months'
                                            ? 'bg-blue-600 text-white'
                                            : 'text-slate-900 hover:bg-slate-200'
                                    }`}
                                >
                                    {MONTH_NAMES_ID[viewMonth]}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setYearPageStart(Math.floor(viewYear / 12) * 12);
                                        setPanelView((prev) => (prev === 'years' ? 'days' : 'years'));
                                    }}
                                    className={`px-2 py-1.5 rounded-lg text-sm font-bold tabular-nums transition-colors cursor-pointer ${
                                        panelView === 'years'
                                            ? 'bg-blue-600 text-white'
                                            : 'text-slate-900 hover:bg-slate-200'
                                    }`}
                                >
                                    {viewYear}
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    if (panelView === 'years') {
                                        setYearPageStart((prev) => prev + 12);
                                    } else if (panelView === 'months') {
                                        setViewYear((prev) => prev + 1);
                                    } else {
                                        handleStepMonth(1);
                                    }
                                }}
                                aria-label="Berikutnya"
                                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-700 hover:bg-white hover:border hover:border-slate-200 transition-colors cursor-pointer shrink-0"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Isi Kalender */}
                        <div className="p-3">
                            {panelView === 'days' && (
                                <>
                                    <div className="grid grid-cols-7 mb-1.5">
                                        {DAY_SHORT_ID.map((dayLabel, idx) => (
                                            <div
                                                key={dayLabel}
                                                className={`text-center text-[11px] font-bold uppercase py-1 ${
                                                    idx === 6 ? 'text-red-600' : 'text-slate-500'
                                                }`}
                                            >
                                                {dayLabel}
                                            </div>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-7 gap-0.5">
                                        {cells.map((cell) => {
                                            const isSelected = Boolean(value) && cell.iso === String(value).slice(0, 10);
                                            const isDisabled = isDateOutOfBounds(cell.iso, minDate, maxDate);

                                            return (
                                                <button
                                                    key={cell.iso}
                                                    type="button"
                                                    disabled={isDisabled}
                                                    onClick={() => handleSelectDate(cell.iso)}
                                                    className={`h-9 w-full rounded-lg text-xs sm:text-sm tabular-nums flex items-center justify-center transition-colors ${
                                                        isDisabled
                                                            ? 'text-slate-300 cursor-not-allowed'
                                                            : isSelected
                                                                ? 'bg-blue-600 text-white font-bold shadow-sm cursor-pointer'
                                                                : cell.isToday
                                                                    ? 'border border-blue-600 text-blue-700 font-bold hover:bg-slate-100 cursor-pointer'
                                                                    : !cell.inCurrentMonth
                                                                        ? 'text-slate-400 hover:bg-slate-100 cursor-pointer'
                                                                        : cell.isSunday
                                                                            ? 'text-red-600 font-medium hover:bg-slate-100 cursor-pointer'
                                                                            : 'text-slate-800 font-medium hover:bg-slate-100 cursor-pointer'
                                                    }`}
                                                >
                                                    {cell.day}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </>
                            )}

                            {panelView === 'months' && (
                                <div className="grid grid-cols-3 gap-2 py-1">
                                    {MONTH_SHORT_ID.map((label, mIdx) => {
                                        const isCurrent = mIdx === viewMonth;
                                        return (
                                            <button
                                                key={label}
                                                type="button"
                                                onClick={() => {
                                                    setViewMonth(mIdx);
                                                    setPanelView('days');
                                                }}
                                                className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                                    isCurrent
                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                        : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-blue-600 hover:text-blue-700'
                                                }`}
                                            >
                                                {MONTH_NAMES_ID[mIdx]}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {panelView === 'years' && (
                                <div className="grid grid-cols-3 gap-2 py-1">
                                    {Array.from({ length: 12 }, (_, i) => yearPageStart + i).map((yr) => {
                                        const isCurrent = yr === viewYear;
                                        return (
                                            <button
                                                key={yr}
                                                type="button"
                                                onClick={() => {
                                                    setViewYear(yr);
                                                    setPanelView('months');
                                                }}
                                                className={`min-h-[40px] rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                                    isCurrent
                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                        : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-blue-600 hover:text-blue-700'
                                                }`}
                                            >
                                                {yr}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Footer Aksi */}
                        <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={handleSelectToday}
                                className="px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-blue-700 hover:bg-slate-200 transition-colors cursor-pointer"
                            >
                                Hari Ini
                            </button>
                            <div className="flex items-center gap-1.5">
                                {showClearBtn && (
                                    <button
                                        type="button"
                                        onClick={handleClear}
                                        className="px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-red-700 hover:bg-slate-200 transition-colors cursor-pointer"
                                    >
                                        Hapus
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

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Portal } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import useFloatingDropdown from '@/Hooks/useFloatingDropdown';
import {
    MONTH_NAMES_ID,
    DAY_SHORT_ID,
    parseIsoDate,
    toIsoDate,
    getTodayIso,
    shiftIsoDays,
    formatIndonesianDate,
    buildCalendarCells,
    addMonths,
} from '@/Utils/indonesianCalendar';

export default function CustomDateRangePicker({
    value = {},
    onChange,
    placeholder = 'Pilih Rentang Tanggal...',
    showShortcuts = true,
    showFooter = false,
    displayFormat = 'DD MMM YYYY',
    separator = 's/d',
    disabled = false,
    inputClassName = '',
}) {
    const startDateRaw = value?.startDate || value?.start_date || '';
    const endDateRaw = value?.endDate || value?.end_date || '';
    const startIso = useMemo(() => (parseIsoDate(startDateRaw) ? String(startDateRaw).slice(0, 10) : ''), [startDateRaw]);
    const endIso = useMemo(() => (parseIsoDate(endDateRaw) ? String(endDateRaw).slice(0, 10) : ''), [endDateRaw]);

    const [isOpen, setIsOpen] = useState(false);
    const [draftStart, setDraftStart] = useState(startIso);
    const [draftEnd, setDraftEnd] = useState(endIso);
    const [hoverIso, setHoverIso] = useState('');

    const todayParsed = useMemo(() => parseIsoDate(getTodayIso()), []);
    const [leftYear, setLeftYear] = useState(todayParsed.year);
    const [leftMonth, setLeftMonth] = useState(todayParsed.month);
    const [isDesktop, setIsDesktop] = useState(
        typeof window !== 'undefined' ? window.innerWidth >= 640 : true
    );

    const triggerRef = useRef(null);
    const menuRef = useRef(null);

    useEffect(() => {
        const onResize = () => setIsDesktop(window.innerWidth >= 640);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        setDraftStart(startIso);
        setDraftEnd(endIso);
        setHoverIso('');
        const anchor = parseIsoDate(startIso) || todayParsed;
        setLeftYear(anchor.year);
        setLeftMonth(anchor.month);
    }, [isOpen, startIso, endIso, todayParsed]);

    const preferredWidth = useMemo(() => {
        if (!isDesktop) return 316;
        return showShortcuts ? 710 : 560;
    }, [isDesktop, showShortcuts]);

    const { style: baseMenuStyle, ready } = useFloatingDropdown({
        isOpen,
        triggerRef,
        minWidth: preferredWidth,
        preferredMaxHeight: 460,
        gap: 6,
    });

    const popoverStyle = useMemo(() => {
        if (!ready) return baseMenuStyle;
        const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1024;
        const targetW = Math.min(preferredWidth, viewportW - 16);
        const parsedLeft = parseFloat(baseMenuStyle.left || '8');
        const clampedLeft = Math.max(8, Math.min(parsedLeft, viewportW - targetW - 8));
        return {
            ...baseMenuStyle,
            width: `${targetW}px`,
            left: `${Math.round(clampedLeft)}px`,
        };
    }, [baseMenuStyle, ready, preferredWidth]);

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

    const emitRange = (nextStart, nextEnd) => {
        if (!onChange) return;
        onChange({
            startDate: nextStart || null,
            endDate: nextEnd || null,
            start_date: nextStart || null,
            end_date: nextEnd || null,
        });
    };

    const handleDayClick = (iso) => {
        if (!draftStart || (draftStart && draftEnd)) {
            setDraftStart(iso);
            setDraftEnd('');
            return;
        }
        const finalStart = iso < draftStart ? iso : draftStart;
        const finalEnd = iso < draftStart ? draftStart : iso;
        setDraftStart(finalStart);
        setDraftEnd(finalEnd);
        if (!showFooter) {
            emitRange(finalStart, finalEnd);
            setIsOpen(false);
        }
    };

    const handleShortcut = (s, e) => {
        setDraftStart(s);
        setDraftEnd(e);
        emitRange(s, e);
        setIsOpen(false);
    };

    const handleApply = () => {
        if (draftStart) {
            emitRange(draftStart, draftEnd || draftStart);
        } else {
            emitRange(null, null);
        }
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e?.stopPropagation?.();
        setDraftStart('');
        setDraftEnd('');
        emitRange(null, null);
        setIsOpen(false);
    };

    const rightPanel = useMemo(() => addMonths(leftYear, leftMonth, 1), [leftYear, leftMonth]);
    const leftCells = useMemo(() => buildCalendarCells(leftYear, leftMonth), [leftYear, leftMonth]);
    const rightCells = useMemo(
        () => buildCalendarCells(rightPanel.year, rightPanel.month),
        [rightPanel.year, rightPanel.month]
    );

    const previewRange = useMemo(() => {
        if (draftStart && draftEnd) return { start: draftStart, end: draftEnd };
        if (draftStart && hoverIso) {
            return hoverIso < draftStart
                ? { start: hoverIso, end: draftStart }
                : { start: draftStart, end: hoverIso };
        }
        return { start: draftStart, end: draftStart };
    }, [draftStart, draftEnd, hoverIso]);

    const displayLabel = useMemo(() => {
        if (!startIso && !endIso) return '';
        const sText = startIso ? formatIndonesianDate(startIso, displayFormat) : '';
        const eText = endIso ? formatIndonesianDate(endIso, displayFormat) : sText;
        if (!sText) return '';
        if (sText === eText) return sText;
        return `${sText} ${separator} ${eText}`;
    }, [startIso, endIso, displayFormat, separator]);

    const shortcuts = useMemo(() => {
        const today = getTodayIso();
        const t = parseIsoDate(today);
        const startCurrentMonth = toIsoDate(t.year, t.month, 1);
        const endCurrentMonth = toIsoDate(t.year, t.month, new Date(t.year, t.month + 1, 0).getDate());
        const prev = addMonths(t.year, t.month, -1);
        const startPrevMonth = toIsoDate(prev.year, prev.month, 1);
        const endPrevMonth = toIsoDate(prev.year, prev.month, new Date(prev.year, prev.month + 1, 0).getDate());

        return [
            { label: 'Hari Ini', start: today, end: today },
            { label: 'Kemarin', start: shiftIsoDays(today, -1), end: shiftIsoDays(today, -1) },
            { label: '7 Hari Terakhir', start: shiftIsoDays(today, -6), end: today },
            { label: '30 Hari Terakhir', start: shiftIsoDays(today, -29), end: today },
            { label: 'Bulan Ini', start: startCurrentMonth, end: endCurrentMonth },
            { label: 'Bulan Lalu', start: startPrevMonth, end: endPrevMonth },
        ];
    }, []);

    const renderMonthGrid = (yr, mo, cells, showPrev, showNext) => (
        <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1 mb-2">
                {showPrev ? (
                    <button
                        type="button"
                        onClick={() => {
                            const prev = addMonths(leftYear, leftMonth, -1);
                            setLeftYear(prev.year);
                            setLeftMonth(prev.month);
                        }}
                        aria-label="Bulan sebelumnya"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                ) : (
                    <span className="w-8 h-8 shrink-0" />
                )}

                <span className="text-sm font-bold text-slate-900 truncate">
                    {MONTH_NAMES_ID[mo]} <span className="tabular-nums">{yr}</span>
                </span>

                {showNext ? (
                    <button
                        type="button"
                        onClick={() => {
                            const next = addMonths(leftYear, leftMonth, 1);
                            setLeftYear(next.year);
                            setLeftMonth(next.month);
                        }}
                        aria-label="Bulan berikutnya"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>
                ) : (
                    <span className="w-8 h-8 shrink-0" />
                )}
            </div>

            <div className="grid grid-cols-7 mb-1">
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

            <div className="grid grid-cols-7 gap-y-0.5">
                {cells.map((cell) => {
                    const isStart = Boolean(previewRange.start) && cell.iso === previewRange.start;
                    const isEnd = Boolean(previewRange.end) && cell.iso === previewRange.end;
                    const isBetween =
                        Boolean(previewRange.start && previewRange.end) &&
                        cell.iso > previewRange.start &&
                        cell.iso < previewRange.end;

                    return (
                        <button
                            key={cell.iso}
                            type="button"
                            onMouseEnter={() => {
                                if (draftStart && !draftEnd) setHoverIso(cell.iso);
                            }}
                            onClick={() => handleDayClick(cell.iso)}
                            className={`h-9 w-full text-xs sm:text-sm tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                                isStart || isEnd
                                    ? 'bg-blue-600 text-white font-bold rounded-lg shadow-sm'
                                    : isBetween
                                        ? 'bg-slate-100 text-slate-900 font-semibold'
                                        : cell.isToday
                                            ? 'border border-blue-600 text-blue-700 font-bold rounded-lg hover:bg-slate-100'
                                            : !cell.inCurrentMonth
                                                ? 'text-slate-400 rounded-lg hover:bg-slate-100'
                                                : cell.isSunday
                                                    ? 'text-red-600 font-medium rounded-lg hover:bg-slate-100'
                                                    : 'text-slate-800 font-medium rounded-lg hover:bg-slate-100'
                            }`}
                        >
                            {cell.day}
                        </button>
                    );
                })}
            </div>
        </div>
    );

    return (
        <div className="w-full relative min-w-0">
            <div
                ref={triggerRef}
                className={`relative flex items-center w-full min-h-[44px] rounded-xl border transition-colors ${
                    disabled
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : isOpen
                            ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-sm'
                            : 'bg-white border-slate-300 hover:border-slate-400 shadow-sm'
                } ${inputClassName}`}
            >
                <button
                    type="button"
                    disabled={disabled}
                    aria-label={placeholder}
                    aria-expanded={isOpen}
                    aria-haspopup="dialog"
                    onClick={() => {
                        if (!disabled) setIsOpen((prev) => !prev);
                    }}
                    className={`w-full min-w-0 flex items-center justify-between gap-2 pl-3.5 ${
                        displayLabel && !disabled ? 'pr-16' : 'pr-9'
                    } py-2.5 text-sm text-left focus:outline-none ${
                        disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                    }`}
                >
                    <span
                        className={`block truncate tabular-nums ${
                            displayLabel ? 'text-slate-900 font-medium' : 'text-slate-400 font-normal'
                        }`}
                    >
                        {displayLabel || placeholder}
                    </span>
                </button>

                {displayLabel && !disabled && (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleClear}
                        aria-label="Hapus rentang tanggal"
                        className="absolute right-8 inset-y-0 my-auto w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                )}

                <span
                    className={`pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 ${
                        isOpen ? 'text-blue-600' : 'text-slate-500'
                    }`}
                >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                </span>
            </div>

            {isOpen && ready && (
                <Portal>
                    <div
                        ref={menuRef}
                        role="dialog"
                        aria-label="Kalender pilih rentang tanggal"
                        style={popoverStyle}
                        className="z-[140] rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden animate-dropdown-enter select-none max-h-[85vh] overflow-y-auto custom-scrollbar"
                    >
                        <div className="flex flex-col sm:flex-row">
                            {showShortcuts && (
                                <div className="sm:w-40 p-2.5 bg-slate-50 border-b sm:border-b-0 sm:border-r border-slate-200 shrink-0">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                                        Pintasan
                                    </p>
                                    <div className="grid grid-cols-2 sm:grid-cols-1 gap-1">
                                        {shortcuts.map((sc) => (
                                            <button
                                                key={sc.label}
                                                type="button"
                                                onClick={() => handleShortcut(sc.start, sc.end)}
                                                className="w-full text-left px-2.5 py-2 min-h-[36px] rounded-lg text-xs font-semibold text-slate-700 hover:bg-white hover:text-blue-700 transition-colors cursor-pointer"
                                            >
                                                {sc.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex-1 p-3 min-w-0">
                                <div className={`grid gap-4 ${isDesktop ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                    {renderMonthGrid(leftYear, leftMonth, leftCells, true, !isDesktop)}
                                    {isDesktop &&
                                        renderMonthGrid(
                                            rightPanel.year,
                                            rightPanel.month,
                                            rightCells,
                                            false,
                                            true
                                        )}
                                </div>
                            </div>
                        </div>

                        <div className="px-3.5 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-600 tabular-nums">
                                {!draftStart
                                    ? 'Pilih tanggal mulai'
                                    : !draftEnd
                                        ? `Mulai: ${formatIndonesianDate(draftStart, displayFormat)} (pilih tanggal selesai)`
                                        : `${formatIndonesianDate(draftStart, displayFormat)} ${separator} ${formatIndonesianDate(draftEnd, displayFormat)}`}
                            </span>
                            <div className="flex items-center gap-1.5">
                                {(draftStart || startIso) && (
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
                                    Batal
                                </button>
                                {(showFooter || (draftStart && !draftEnd)) && (
                                    <button
                                        type="button"
                                        onClick={handleApply}
                                        className="px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer"
                                    >
                                        Terapkan
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </Portal>
            )}
        </div>
    );
}

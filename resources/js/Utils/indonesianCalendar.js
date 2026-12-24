export const MONTH_NAMES_ID = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

export const MONTH_SHORT_ID = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
];

// Mulai dari Senin (standar kalender operasional Indonesia)
export const DAY_SHORT_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const pad2 = (n) => String(n).padStart(2, '0');

export function parseIsoDate(raw) {
    if (!raw) return null;
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
        return {
            year: raw.getFullYear(),
            month: raw.getMonth(),
            day: raw.getDate(),
        };
    }
    const match = String(raw)
        .trim()
        .match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (month < 0 || month > 11 || day < 1 || day > 31) return null;
    const probe = new Date(year, month, day);
    if (
        probe.getFullYear() !== year ||
        probe.getMonth() !== month ||
        probe.getDate() !== day
    ) {
        return null;
    }
    return { year, month, day };
}

export function parseIsoMonth(raw) {
    if (!raw) return null;
    const match = String(raw)
        .trim()
        .match(/^(\d{4})-(\d{2})/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    if (month < 0 || month > 11) return null;
    return { year, month };
}

export function toIsoDate(year, month, day) {
    return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

export function toIsoMonth(year, month) {
    return `${year}-${pad2(month + 1)}`;
}

export function getTodayIso() {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getTodayMonthIso() {
    const now = new Date();
    return toIsoMonth(now.getFullYear(), now.getMonth());
}

export function shiftIsoDays(isoStr, deltaDays) {
    const parsed = parseIsoDate(isoStr);
    if (!parsed) return '';
    const d = new Date(parsed.year, parsed.month, parsed.day + deltaDays);
    return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addMonths(year, month, delta) {
    const d = new Date(year, month + delta, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
}

export function formatIndonesianDate(isoStr, format = 'DD MMM YYYY') {
    const parsed = parseIsoDate(isoStr);
    if (!parsed) return '';
    const dd = pad2(parsed.day);
    const mm = pad2(parsed.month + 1);
    const yyyy = String(parsed.year);
    const mmm = MONTH_SHORT_ID[parsed.month];
    const mmmm = MONTH_NAMES_ID[parsed.month];

    switch (format) {
        case 'DD/MM/YYYY':
            return `${dd}/${mm}/${yyyy}`;
        case 'DD MMMM YYYY':
            return `${dd} ${mmmm} ${yyyy}`;
        case 'YYYY-MM-DD':
            return `${yyyy}-${mm}-${dd}`;
        case 'DD MMM YYYY':
        default:
            return `${dd} ${mmm} ${yyyy}`;
    }
}

export function formatIndonesianMonth(ymStr, short = false) {
    const parsed = parseIsoMonth(ymStr);
    if (!parsed) return '';
    const monthLabel = short ? MONTH_SHORT_ID[parsed.month] : MONTH_NAMES_ID[parsed.month];
    return `${monthLabel} ${parsed.year}`;
}

export function buildCalendarCells(year, month) {
    const todayIso = getTodayIso();
    const firstDayJs = new Date(year, month, 1).getDay(); // 0=Min, 1=Sen, ..., 6=Sab
    const leadingCount = (firstDayJs + 6) % 7; // 0 untuk Senin, 6 untuk Minggu
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prev = addMonths(year, month, -1);
    const daysInPrevMonth = new Date(prev.year, prev.month + 1, 0).getDate();
    const next = addMonths(year, month, 1);

    const cells = [];

    for (let i = leadingCount - 1; i >= 0; i--) {
        const day = daysInPrevMonth - i;
        const iso = toIsoDate(prev.year, prev.month, day);
        const colIdx = cells.length % 7;
        cells.push({
            iso,
            day,
            inCurrentMonth: false,
            isToday: iso === todayIso,
            isSunday: colIdx === 6,
        });
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const iso = toIsoDate(year, month, day);
        const colIdx = cells.length % 7;
        cells.push({
            iso,
            day,
            inCurrentMonth: true,
            isToday: iso === todayIso,
            isSunday: colIdx === 6,
        });
    }

    let nextDay = 1;
    while (cells.length < 42) {
        const iso = toIsoDate(next.year, next.month, nextDay);
        const colIdx = cells.length % 7;
        cells.push({
            iso,
            day: nextDay,
            inCurrentMonth: false,
            isToday: iso === todayIso,
            isSunday: colIdx === 6,
        });
        nextDay += 1;
    }

    return cells;
}

export function isDateOutOfBounds(iso, minDate, maxDate) {
    if (!iso) return false;
    if (minDate && iso < minDate) return true;
    if (maxDate && iso > maxDate) return true;
    return false;
}

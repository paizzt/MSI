export const formatRp = (val) => {
    const num = Number(val || 0);
    if (!Number.isFinite(num)) return 'Rp 0';
    const abs = Math.round(Math.abs(num));
    const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${num < 0 ? '-' : ''}Rp ${formatted}`;
};

export const formatNumber = (val) => {
    const num = Number(val);
    if (val === null || val === undefined || val === '' || !Number.isFinite(num)) return '-';
    return num.toLocaleString('id-ID', { maximumFractionDigits: 2 });
};

export const formatDateId = (dateStr) => {
    if (!dateStr) return '-';
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length !== 3) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (mIdx < 0 || mIdx > 11 || Number.isNaN(day)) return dateStr;
    return `${String(day).padStart(2, '0')} ${months[mIdx]} ${parts[0]}`;
};

export const normalizePartyName = (name) => {
    return String(name || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
};

export const parseNumericInput = (val) => {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const cleaned = String(val).replace(/[^0-9-]/g, '');
    const parsed = parseInt(cleaned, 10);
    return Number.isFinite(parsed) ? parsed : 0;
};

export const SECTION_META = {
    '01': { code: '01', short: 'Trading Cash', title: '01 Trading Cash' },
    '02': { code: '02', short: 'Hutang Penyedia', title: '02 Pembayaran Hutang Penyedia' },
    '03': { code: '03', short: 'Hutang Ekspedisi', title: '03 Pembayaran Hutang Ekspedisi' },
    '04': { code: '04', short: 'Operasional', title: '04 Kebutuhan Operasional' },
    '05': { code: '05', short: 'Pengajuan CN', title: '05 Pengajuan CN' },
    '06': { code: '06', short: 'Pabrikan', title: '06 Pengeluaran Pabrikan' },
};

export const STATUS_META = {
    pending: {
        label: 'Belum',
        className: 'border border-slate-300 bg-white text-slate-700',
    },
    partial: {
        label: 'Sebagian',
        className: 'border border-amber-700 bg-white text-amber-800',
    },
    approved: {
        label: 'Approve',
        className: 'border border-emerald-700 bg-white text-emerald-800',
    },
};

export const todayIso = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

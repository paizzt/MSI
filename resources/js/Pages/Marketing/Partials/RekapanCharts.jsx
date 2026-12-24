import React, { useMemo } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Tooltip,
    Filler,
    Legend,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Tooltip,
    Filler,
    Legend
);

export const formatCompactRp = (val) => {
    const n = Number(val) || 0;
    if (n >= 1_000_000_000) {
        return 'Rp ' + (n / 1_000_000_000).toFixed(2).replace('.', ',') + ' M';
    }
    if (n >= 1_000_000) {
        return 'Rp ' + (n / 1_000_000).toFixed(1).replace('.', ',') + ' jt';
    }
    if (n >= 1_000) {
        return 'Rp ' + Math.round(n / 1_000) + ' rb';
    }
    return 'Rp ' + Math.round(n);
};

export const formatFullRp = (val) => {
    const n = Number(val) || 0;
    return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(n));
};

export function SalesTrendLineChart({ data = [], heightClass = 'h-44', title = 'Tren Omzet (7 Hari Terakhir)' }) {
    const labels = data.map((d) => d.label);
    const values = data.map((d) => Number(d.omzet) || 0);
    const maxVal = Math.max(0, ...values);
    const latestVal = values.length > 0 ? values[values.length - 1] : 0;

    const chartData = useMemo(
        () => ({
            labels,
            datasets: [
                {
                    label: 'Omzet',
                    data: values,
                    borderColor: '#1F6E43',
                    backgroundColor: 'rgba(31, 110, 67, 0.12)',
                    borderWidth: 2.5,
                    tension: 0.32,
                    fill: true,
                    pointRadius: 3.5,
                    pointHoverRadius: 5,
                    pointBackgroundColor: '#ffffff',
                    pointBorderColor: '#1F6E43',
                    pointBorderWidth: 2,
                },
            ],
        }),
        [labels, values]
    );

    const options = useMemo(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#0F172A',
                    padding: 10,
                    titleFont: { size: 12, weight: 'bold' },
                    bodyFont: { size: 12 },
                    callbacks: {
                        label: (ctx) => ` ${formatFullRp(ctx.parsed.y)}`,
                    },
                },
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#64748B', font: { size: 11, weight: '600' } },
                },
                y: {
                    beginAtZero: true,
                    suggestedMax: maxVal > 0 ? maxVal * 1.15 : 1000000,
                    grid: { color: '#E2E8F0' },
                    border: { display: false },
                    ticks: {
                        color: '#64748B',
                        font: { size: 10 },
                        maxTicksLimit: 5,
                        callback: (val) => {
                            if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)} M`;
                            if (val >= 1_000_000) return `${Math.round(val / 1_000_000)} jt`;
                            if (val >= 1_000) return `${Math.round(val / 1_000)} rb`;
                            return String(val);
                        },
                    },
                },
            },
        }),
        [maxVal]
    );

    return (
        <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-2.5">
                <h4 className="text-sm font-bold text-slate-900">{title}</h4>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-blue-600 text-white text-xs font-bold tabular-nums shrink-0">
                    {formatCompactRp(latestVal)}
                </span>
            </div>
            <div className={`relative w-full ${heightClass}`}>
                <Line data={chartData} options={options} />
            </div>
        </div>
    );
}

export function MonthlyOmzetBarChart({ data = [], heightClass = 'h-48' }) {
    const labels = data.map((d) => d.label);
    const values = data.map((d) => Number(d.omzet) || 0);
    const maxVal = Math.max(0, ...values);

    const chartData = useMemo(
        () => ({
            labels,
            datasets: [
                {
                    label: 'Omzet Bulanan',
                    data: values,
                    backgroundColor: values.map((_, idx) =>
                        idx === values.length - 1 ? '#1F6E43' : '#19699B'
                    ),
                    borderRadius: 6,
                    maxBarThickness: 32,
                },
            ],
        }),
        [labels, values]
    );

    const options = useMemo(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#0F172A',
                    padding: 10,
                    callbacks: {
                        title: (items) => data[items[0]?.dataIndex]?.full_label || items[0]?.label || '',
                        label: (ctx) => ` ${formatFullRp(ctx.parsed.y)}`,
                    },
                },
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#475569', font: { size: 11, weight: '600' } },
                },
                y: {
                    beginAtZero: true,
                    suggestedMax: maxVal > 0 ? maxVal * 1.18 : 1000000,
                    grid: { color: '#E2E8F0' },
                    border: { display: false },
                    ticks: {
                        color: '#64748B',
                        font: { size: 10 },
                        maxTicksLimit: 5,
                        callback: (val) => {
                            if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)} M`;
                            if (val >= 1_000_000) return `${Math.round(val / 1_000_000)} jt`;
                            if (val >= 1_000) return `${Math.round(val / 1_000)} rb`;
                            return String(val);
                        },
                    },
                },
            },
        }),
        [data, maxVal]
    );

    return (
        <div className="min-w-0">
            <h4 className="text-sm font-bold text-slate-900 mb-2.5">Tren Omzet Bulanan</h4>
            <div className={`relative w-full ${heightClass}`}>
                <Bar data={chartData} options={options} />
            </div>
        </div>
    );
}

export function AchievementGaugeChart({
    title = 'Pencapaian Bulanan',
    pct = 0,
    realized = 0,
    target = 0,
    semi = false,
}) {
    const safePct = Math.max(0, Number(pct) || 0);
    const clampedFill = Math.min(100, safePct);
    const remainder = Math.max(0, 100 - clampedFill);

    const chartData = useMemo(
        () => ({
            labels: ['Tercapai', 'Sisa Target'],
            datasets: [
                {
                    data: [clampedFill, remainder === 0 && clampedFill === 0 ? 100 : remainder],
                    backgroundColor: ['#1F6E43', '#E2E8F0'],
                    borderWidth: 0,
                    hoverOffset: 0,
                },
            ],
        }),
        [clampedFill, remainder]
    );

    const options = useMemo(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            cutout: semi ? '74%' : '76%',
            rotation: semi ? -90 : 0,
            circumference: semi ? 180 : 360,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
            },
        }),
        [semi]
    );

    return (
        <div className="flex flex-col h-full justify-between min-w-0">
            <h4 className="text-sm font-bold text-slate-900 mb-2">{title}</h4>
            <div className={`relative mx-auto w-full max-w-[200px] ${semi ? 'h-32' : 'h-40'}`}>
                <Doughnut data={chartData} options={options} />
                <div
                    className={`absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-3 text-center ${
                        semi ? 'pt-10' : ''
                    }`}
                >
                    <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums leading-none">
                        {safePct}%
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600 tabular-nums mt-1 leading-tight">
                        {formatCompactRp(realized)}
                    </span>
                    {target > 0 && (
                        <span className="text-[10px] text-slate-500 tabular-nums leading-tight">
                            / {formatCompactRp(target)}
                        </span>
                    )}
                </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-100 text-center text-xs text-slate-600 tabular-nums">
                {target > 0 ? (
                    <>
                        Realisasi <strong className="text-slate-900">{formatFullRp(realized)}</strong> dari{' '}
                        <strong className="text-slate-800">{formatFullRp(target)}</strong>
                    </>
                ) : (
                    <>
                        Realisasi <strong className="text-slate-900">{formatFullRp(realized)}</strong>
                    </>
                )}
            </div>
        </div>
    );
}

export function ActivityCompositionChart({ composition }) {
    const items = [
        { label: 'Kunjungan', value: Number(composition?.kunjungan || 0), color: '#0D281D' },
        { label: 'Follow Up', value: Number(composition?.follow_up || 0), color: '#1F6E43' },
        { label: 'Penawaran', value: Number(composition?.penawaran || 0), color: '#19699B' },
        { label: 'Transaksi / Tagih', value: Number(composition?.transaksi || 0), color: '#64748B' },
    ];
    const total = items.reduce((sum, i) => sum + i.value, 0);

    const chartData = useMemo(
        () => ({
            labels: items.map((i) => i.label),
            datasets: [
                {
                    data: total > 0 ? items.map((i) => i.value) : [1],
                    backgroundColor: total > 0 ? items.map((i) => i.color) : ['#E2E8F0'],
                    borderWidth: 2,
                    borderColor: '#FFFFFF',
                },
            ],
        }),
        [composition, total]
    );

    const options = useMemo(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            cutout: '68%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: total > 0,
                    backgroundColor: '#0F172A',
                    callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${ctx.parsed}`,
                    },
                },
            },
        }),
        [total]
    );

    return (
        <div className="flex flex-col h-full min-w-0">
            <h4 className="text-sm font-bold text-slate-900 mb-3">Komposisi Aktivitas</h4>
            <div className="flex items-center gap-4 flex-1 min-w-0">
                <div className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0">
                    <Doughnut data={chartData} options={options} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                        <span className="text-[10px] font-semibold uppercase text-slate-500">Total</span>
                        <span className="text-lg font-black text-slate-900 tabular-nums leading-tight">{total}</span>
                        <span className="text-[10px] text-slate-500">Aktivitas</span>
                    </div>
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                    {items.map((item) => {
                        const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
                        return (
                            <div key={item.label} className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: item.color }}
                                    />
                                    <span className="text-slate-700 font-medium truncate">{item.label}</span>
                                </div>
                                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                    {item.value} <span className="text-slate-500 font-normal">({pct}%)</span>
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

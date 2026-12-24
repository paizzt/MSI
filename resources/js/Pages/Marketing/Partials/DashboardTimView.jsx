import React, { useState } from 'react';
import {
    AchievementGaugeChart,
    MonthlyOmzetBarChart,
    formatCompactRp,
    formatFullRp,
} from './RekapanCharts';
import {
    Award,
    Building2,
    Check,
    FileCheck2,
    MapPin,
    Plus,
    Target,
    Trash2,
    TrendingUp,
    UserPlus,
    Wallet,
} from 'lucide-react';

export default function DashboardTimView({
    team,
    salesEvaluation = [],
    managementNotes = [],
    canEvaluate = false,
    onSelectSalesForIndividu,
    onAddNote,
    onToggleNote,
    onDeleteNote,
}) {
    const [newNoteText, setNewNoteText] = useState('');

    const handleSubmitNote = (e) => {
        e.preventDefault();
        if (!newNoteText.trim()) return;
        onAddNote(newNoteText.trim(), () => setNewNoteText(''));
    };

    const teamKpis = [
        {
            label: 'Total Omzet',
            value: formatFullRp(team?.total_omzet || 0),
            sub: `${team?.team_pct || 0}% dari target`,
            icon: Wallet,
        },
        {
            label: 'Target Tim',
            value: formatFullRp(team?.total_target || 0),
            sub: 'Target sales aktif',
            icon: Target,
        },
        {
            label: 'Hari Ini',
            value: formatFullRp(team?.realisasi_hari_ini || 0),
            sub: 'Omzet / PO hari ini',
            icon: TrendingUp,
        },
        {
            label: 'Transaksi',
            value: String(team?.total_transactions || 0),
            sub: 'Faktur & PO terbit',
            icon: FileCheck2,
        },
        {
            label: 'Kunjungan',
            value: String(team?.total_visits || 0),
            sub: 'Kunjungan outlet',
            icon: Building2,
        },
        {
            label: 'Outlet Baru',
            value: String(team?.new_outlets || 0),
            sub: 'Prospek periode ini',
            icon: UserPlus,
        },
    ];

    const contributions = team?.contributions || [];
    const maxContribution = Math.max(1, ...contributions.map((c) => Number(c.omzet) || 0));
    const topAreas = team?.top_areas || [];

    return (
        <div className="space-y-5 min-w-0">
            {/* 6 KPI Cards Tim */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
                {teamKpis.map((tile) => {
                    const Icon = tile.icon;
                    return (
                        <div
                            key={tile.label}
                            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 min-w-0"
                        >
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 leading-tight">
                                    {tile.label}
                                </span>
                                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                    <Icon className="w-4 h-4" aria-hidden="true" />
                                </div>
                            </div>
                            <div className="text-base sm:text-lg font-black text-slate-900 tabular-nums truncate">
                                {tile.value}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1 truncate tabular-nums">
                                {tile.sub}
                            </p>
                        </div>
                    );
                })}
            </div>

            {/* 4-Column Analytics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0">
                    <MonthlyOmzetBarChart data={team?.trend_6_months || []} heightClass="h-48" />
                </div>

                <div className="xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0">
                    <AchievementGaugeChart
                        title="Pencapaian Target Tim"
                        pct={team?.team_pct || 0}
                        realized={team?.total_omzet || 0}
                        target={team?.total_target || 0}
                        semi={false}
                    />
                </div>

                {/* Kontribusi Omzet per Person */}
                <div className="xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0 flex flex-col">
                    <h4 className="text-sm font-bold text-slate-900 mb-3">
                        Kontribusi Omzet per Sales
                    </h4>
                    {contributions.length === 0 ? (
                        <div className="text-xs text-slate-500 py-8 text-center my-auto">
                            Belum ada data kontribusi sales.
                        </div>
                    ) : (
                        <div className="space-y-3 my-auto">
                            {contributions.map((c) => {
                                const widthPct = c.omzet > 0 ? Math.max(8, Math.round((c.omzet / maxContribution) * 100)) : 0;
                                return (
                                    <div key={c.user_id} className="space-y-1">
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                            <span className="font-semibold text-slate-800 truncate">{c.name}</span>
                                            <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                                {formatCompactRp(c.omzet)} ({c.share_pct}%)
                                            </span>
                                        </div>
                                        <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-blue-600"
                                                style={{ width: `${widthPct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Top 5 Wilayah Omzet & Kunjungan */}
                <div className="xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0 flex flex-col">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <h4 className="text-sm font-bold text-slate-900">
                            Top 5 Wilayah Aktivitas
                        </h4>
                        <MapPin className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                    </div>
                    {topAreas.length === 0 ? (
                        <div className="text-xs text-slate-500 py-8 text-center my-auto">
                            Belum ada sebaran wilayah tercatat pada periode ini.
                        </div>
                    ) : (
                        <div className="space-y-2.5 my-auto">
                            {topAreas.map((area, idx) => (
                                <div
                                    key={area.name}
                                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="w-6 h-6 rounded-md bg-slate-900 text-white font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                                            {idx + 1}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="font-bold text-slate-900 truncate">{area.name}</div>
                                            <div className="text-[11px] text-slate-500 tabular-nums">
                                                {area.visits} Kunjungan
                                            </div>
                                        </div>
                                    </div>
                                    <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                        {formatCompactRp(area.omzet)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom 2-Column Row: Peringkat Kinerja Tim + Catatan & Aksi Manajemen */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Peringkat Kinerja Tim */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Award className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                            <h4 className="text-sm font-bold text-slate-900">
                                Peringkat Kinerja Tim
                            </h4>
                        </div>
                        <span className="text-xs text-slate-500">Klik nama sales untuk lihat detail individu</span>
                    </div>

                    <div className="p-4 sm:p-0 overflow-x-auto">
                        <table className="block md:table w-full text-xs sm:text-sm text-left">
                            <thead className="hidden md:table-header-group bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider">
                                <tr>
                                    <th className="px-4 py-3 w-12 text-center">Rank</th>
                                    <th className="px-4 py-3">Nama Sales</th>
                                    <th className="px-4 py-3 text-right">Omzet (Rp)</th>
                                    <th className="px-4 py-3 text-center">% Target</th>
                                    <th className="px-4 py-3 text-center">Transaksi</th>
                                    <th className="px-4 py-3 text-center">Kunjungan</th>
                                    <th className="px-4 py-3 text-center">Outlet Baru</th>
                                    <th className="px-4 py-3 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="block md:table-row-group divide-y divide-transparent md:divide-slate-200">
                                {salesEvaluation.length > 0 ? (
                                    salesEvaluation.map((row, idx) => {
                                        const isOnTrack = row.status_kinerja === 'On Track';
                                        return (
                                            <tr
                                                key={row.user_id}
                                                className="block md:table-row mb-3 md:mb-0 bg-white border border-slate-200 md:border-0 rounded-2xl md:rounded-none p-3.5 md:p-0 hover:bg-slate-50"
                                            >
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3 md:text-center">
                                                    <span
                                                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold tabular-nums ${
                                                            idx === 0
                                                                ? 'bg-blue-600 text-white'
                                                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                                                        }`}
                                                    >
                                                        {idx + 1}
                                                    </span>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => onSelectSalesForIndividu(row.user_id)}
                                                        className="font-bold text-slate-900 hover:text-blue-700 hover:underline text-left cursor-pointer"
                                                    >
                                                        {row.name}
                                                    </button>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3 md:text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                    {formatFullRp(row.omzet)}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3 md:text-center font-bold tabular-nums text-slate-800">
                                                    {row.target_pct}%
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3 md:text-center tabular-nums text-slate-700">
                                                    <span className="md:hidden text-slate-500 mr-1">Transaksi:</span>
                                                    {row.transactions}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3 md:text-center tabular-nums text-slate-700">
                                                    <span className="md:hidden text-slate-500 mr-1">Kunjungan:</span>
                                                    {row.total_visits}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1 md:py-3 md:text-center tabular-nums text-slate-700">
                                                    <span className="md:hidden text-slate-500 mr-1">Outlet Baru:</span>
                                                    {row.new_outlets}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 pt-1.5 pb-0 md:py-3 md:text-center">
                                                    <span
                                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${
                                                            isOnTrack
                                                                ? 'bg-emerald-700 text-white'
                                                                : 'bg-amber-700 text-white'
                                                        }`}
                                                    >
                                                        {row.status_kinerja}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr className="block md:table-row">
                                        <td colSpan="8" className="block md:table-cell px-4 py-8 text-center text-slate-500 text-sm">
                                            Belum ada data kinerja tim pada periode ini.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Catatan & Aksi Manajemen */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-w-0">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                        <h4 className="text-sm font-bold text-slate-900">
                            Catatan & Aksi Manajemen
                        </h4>
                    </div>

                    <div className="p-4 space-y-3 flex-1">
                        {canEvaluate && (
                            <form onSubmit={handleSubmitNote} className="flex gap-2">
                                <input
                                    type="text"
                                    value={newNoteText}
                                    onChange={(e) => setNewNoteText(e.target.value)}
                                    placeholder="Tulis aksi / arahan manajemen..."
                                    className="flex-1 min-w-0 min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                                />
                                <button
                                    type="submit"
                                    aria-label="Tambah catatan manajemen"
                                    className="min-w-[42px] min-h-[42px] px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer shrink-0"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </form>
                        )}

                        {managementNotes.length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500">
                                Belum ada catatan aksi manajemen untuk bulan ini.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {managementNotes.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-white"
                                    >
                                        <button
                                            type="button"
                                            disabled={!canEvaluate}
                                            onClick={() => onToggleNote(item)}
                                            aria-label={item.is_done ? 'Tandai belum selesai' : 'Tandai selesai'}
                                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                                item.is_done
                                                    ? 'bg-emerald-700 border-emerald-700 text-white'
                                                    : 'bg-white border-slate-300 hover:border-blue-600'
                                            } ${canEvaluate ? 'cursor-pointer' : 'cursor-default'}`}
                                        >
                                            {item.is_done && <Check className="w-3.5 h-3.5" />}
                                        </button>
                                        <div className="min-w-0 flex-1">
                                            <p
                                                className={`text-xs leading-relaxed break-words ${
                                                    item.is_done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                                                }`}
                                            >
                                                {item.note}
                                            </p>
                                            <span className="text-[10px] text-slate-400">{item.author_name}</span>
                                        </div>
                                        {canEvaluate && (
                                            <button
                                                type="button"
                                                onClick={() => onDeleteNote(item)}
                                                aria-label="Hapus catatan"
                                                className="p-1 text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

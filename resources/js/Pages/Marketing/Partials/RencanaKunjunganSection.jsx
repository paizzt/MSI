import React, { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import CustomDatePicker from '@/Components/CustomDatePicker';
import {
    formatIndonesianDate,
    shiftIsoDays,
    MONTH_NAMES_ID,
    parseIsoDate,
} from '@/Utils/indonesianCalendar';
import { formatCompactRp, formatFullRp } from './RekapanCharts';
import {
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    MapPin,
    Plane,
    Plus,
    Trash2,
} from 'lucide-react';

const DAY_NAMES_FULL_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const formatFullWeekdayId = (iso) => {
    const p = parseIsoDate(iso);
    if (!p) return iso || '-';
    const d = new Date(p.year, p.month, p.day);
    return `${DAY_NAMES_FULL_ID[d.getDay()]}, ${p.day} ${MONTH_NAMES_ID[p.month]} ${p.year}`;
};

const ucStatusBadgeClass = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('approv') || s.includes('setuju') || s.includes('selesai') || s.includes('cair')) {
        return 'bg-emerald-700 text-white';
    }
    if (s.includes('tolak') || s.includes('reject')) {
        return 'bg-red-700 text-white';
    }
    return 'bg-amber-700 text-white';
};

export default function RencanaKunjunganSection({
    planDate,
    onChangePlanDate,
    visitPlans = [],
    onOpenAddPlan,
    onTogglePlan,
    onDeletePlan,
    ucRequests = [],
    areaBreakdown = [],
    individu,
    initialSubTab = 'rencana',
}) {
    const [subTab, setSubTab] = useState(initialSubTab);

    useEffect(() => {
        setSubTab(initialSubTab || 'rencana');
    }, [initialSubTab]);

    const completedCount = visitPlans.filter((p) => p.is_completed).length;
    const totalAreaTarget = areaBreakdown.reduce((sum, a) => sum + (Number(a.target) || 0), 0);
    const totalAreaRealisasi = areaBreakdown.reduce((sum, a) => sum + (Number(a.realisasi) || 0), 0);
    const totalAreaPct = totalAreaTarget > 0 ? Math.min(999, Math.round((totalAreaRealisasi / totalAreaTarget) * 100)) : 0;

    const showPlanCard = subTab === 'rencana';
    const showUcCard = subTab === 'rencana' || subTab === 'luar_kota' || subTab === 'riwayat';
    const showAreaCard = subTab === 'rencana' || subTab === 'riwayat';

    return (
        <div className="space-y-4 sm:space-y-5 min-w-0">
            {/* Sub-Tab 3 Bagian (Sesuai tampilan Rencana & Perjalanan Kerja di Mobile) */}
            <div className="grid grid-cols-3 gap-2">
                {[
                    { key: 'rencana', label: 'Rencana Kunjungan', icon: Calendar },
                    { key: 'luar_kota', label: 'Pengajuan Luar Kota', icon: Plane },
                    { key: 'riwayat', label: 'Riwayat & Target', icon: ClipboardList },
                ].map((item) => {
                    const Icon = item.icon;
                    const active = subTab === item.key;
                    return (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => setSubTab(item.key)}
                            className={`flex items-center justify-center gap-1.5 min-h-[46px] px-2 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-bold leading-tight text-center transition-colors cursor-pointer ${
                                active
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <Icon className="w-4 h-4 shrink-0 hidden sm:inline" aria-hidden="true" />
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* 1. Rencana Kunjungan (Plan) */}
            {showPlanCard && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                                <Calendar className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                                    Rencana Kunjungan<span className="hidden sm:inline"> (Plan)</span>
                                </h3>
                                <p className="text-[11px] sm:text-xs text-slate-600 tabular-nums mt-0.5">
                                    {completedCount} dari {visitPlans.length} selesai
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={onOpenAddPlan}
                            className="inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span className="sm:hidden">Rencana</span>
                            <span className="hidden sm:inline">Buat Rencana</span>
                        </button>
                    </div>

                    {/* Date Stepper */}
                    <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => onChangePlanDate(shiftIsoDays(planDate, -1))}
                            aria-label="Hari sebelumnya"
                            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>

                        <div className="flex-1 max-w-xs mx-auto">
                            <CustomDatePicker
                                value={planDate}
                                onChange={(val) => val && onChangePlanDate(val)}
                                displayFormat="DD MMMM YYYY"
                                clearable={false}
                                ariaLabel="Pilih tanggal rencana kunjungan"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => onChangePlanDate(shiftIsoDays(planDate, 1))}
                            aria-label="Hari berikutnya"
                            className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Timeline List */}
                    <div className="p-3.5 sm:p-6">
                        {visitPlans.length === 0 ? (
                            <div className="text-center py-7 border border-dashed border-slate-300 rounded-xl bg-slate-50 px-4">
                                <MapPin className="w-7 h-7 text-slate-400 mx-auto mb-2" aria-hidden="true" />
                                <p className="text-xs sm:text-sm font-semibold text-slate-700">
                                    Belum ada rencana kunjungan untuk tanggal ini.
                                </p>
                                <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
                                    Ketuk tombol Buat Rencana untuk menjadwalkan kunjungan outlet harian Anda.
                                </p>
                            </div>
                        ) : (
                            <div className="relative space-y-2.5 sm:space-y-3">
                                {visitPlans.map((plan, idx) => (
                                    <div
                                        key={plan.id}
                                        className={`relative flex items-start gap-2.5 sm:gap-3 p-3 sm:p-3.5 rounded-xl border transition-colors ${
                                            plan.is_completed
                                                ? 'bg-slate-50 border-slate-200'
                                                : 'bg-white border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        {/* Pin + Jam + Garis Timeline Vertikal */}
                                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pt-0.5 relative">
                                            <div className="relative flex flex-col items-center">
                                                <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 text-blue-600 flex items-center justify-center z-10">
                                                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                                                </span>
                                                {idx < visitPlans.length - 1 && (
                                                    <span
                                                        aria-hidden="true"
                                                        className="w-0.5 h-6 bg-slate-200 mt-1 hidden sm:block"
                                                    />
                                                )}
                                            </div>
                                            <span className="text-xs sm:text-sm font-bold text-slate-800 tabular-nums w-11">
                                                {plan.plan_time || '09:00'}
                                            </span>
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div
                                                className={`text-xs sm:text-sm font-bold leading-snug break-words ${
                                                    plan.is_completed ? 'line-through text-slate-500' : 'text-slate-900'
                                                }`}
                                            >
                                                {plan.outlet_name}
                                                {plan.city ? (
                                                    <span className="font-normal text-slate-500"> · {plan.city}</span>
                                                ) : null}
                                            </div>
                                            {plan.purpose && (
                                                <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 break-words">
                                                    {plan.purpose}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => onTogglePlan(plan)}
                                                aria-label={plan.is_completed ? 'Tandai belum selesai' : 'Tandai selesai'}
                                                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                                                    plan.is_completed
                                                        ? 'bg-emerald-700 border-emerald-700 text-white'
                                                        : 'bg-white border-slate-300 text-slate-400 hover:border-blue-600 hover:text-blue-600'
                                                }`}
                                            >
                                                <Check className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => onDeletePlan(plan)}
                                                aria-label="Hapus rencana"
                                                className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:border-red-600 hover:text-red-700 text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* 2. Pengajuan Perjalanan Luar Kota (UC) & Wilayah Kerja */}
            <div className={`grid grid-cols-1 ${showUcCard && showAreaCard ? 'lg:grid-cols-2' : ''} gap-4 sm:gap-5`}>
                {/* Pengajuan Perjalanan Luar Kota (Terhubung ke Pengajuan UC) */}
                {showUcCard && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <Plane className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <h4 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                                    Pengajuan Perjalanan Luar Kota
                                </h4>
                            </div>
                            <Link
                                href={route('requests.uc.index')}
                                className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shrink-0 whitespace-nowrap"
                            >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                Ajukan
                            </Link>
                        </div>

                        <div className="p-3.5 sm:p-5 flex-1">
                            {ucRequests.length === 0 ? (
                                <div className="text-center py-6 text-xs sm:text-sm text-slate-500">
                                    Belum ada riwayat pengajuan perjalanan luar kota (UC).
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {ucRequests.map((uc) => (
                                        <div
                                            key={uc.id}
                                            className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-white"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div className="font-bold text-xs sm:text-sm text-slate-900 break-words">
                                                    {uc.destination_city || 'Perjalanan Dinas'}
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${ucStatusBadgeClass(uc.status)}`}>
                                                    {uc.status}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                                                <div className="tabular-nums">
                                                    <span className="text-slate-500">Rencana: </span>
                                                    <strong className="text-slate-800">
                                                        {formatIndonesianDate(uc.departure_date)}
                                                        {uc.return_date && uc.return_date !== uc.departure_date
                                                            ? ` s/d ${formatIndonesianDate(uc.return_date)}`
                                                            : ''}{' '}
                                                        ({uc.estimated_days} hari)
                                                    </strong>
                                                </div>
                                                <div className="tabular-nums">
                                                    <span className="text-slate-500">Estimasi Biaya: </span>
                                                    <strong className="text-slate-900">{formatFullRp(uc.estimated_cost)}</strong>
                                                </div>
                                            </div>

                                            {uc.description && (
                                                <p className="text-xs text-slate-600 line-clamp-2 break-words">
                                                    Tujuan: {uc.description}
                                                </p>
                                            )}

                                            <div className="pt-1 flex justify-end">
                                                <Link
                                                    href={route('requests.uc.history')}
                                                    className="inline-flex items-center justify-center min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
                                                >
                                                    Lihat Detail
                                                </Link>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Wilayah Kerja & Target */}
                {showAreaCard && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <MapPin className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <h4 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                                    Wilayah Kerja & Target
                                </h4>
                            </div>
                            <span className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                                {areaBreakdown.length} Wilayah
                            </span>
                        </div>

                        <div className="p-3.5 sm:p-5 flex-1">
                            {areaBreakdown.length === 0 ? (
                                <div className="text-center py-6 text-xs sm:text-sm text-slate-500">
                                    Wilayah kerja sales belum ditetapkan di Data Pengguna.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs sm:text-sm text-left">
                                        <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                                            <tr>
                                                <th className="px-2.5 sm:px-3 py-2">Wilayah</th>
                                                <th className="px-2 sm:px-3 py-2 text-right">Target</th>
                                                <th className="px-2 sm:px-3 py-2 text-right">Realisasi</th>
                                                <th className="px-2 sm:px-3 py-2 text-right">Capai</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {areaBreakdown.map((area) => (
                                                <tr key={area.id} className="hover:bg-slate-50">
                                                    <td className="px-2.5 sm:px-3 py-2.5">
                                                        <div className="font-bold text-slate-900 leading-snug">{area.name}</div>
                                                        <div className="text-[10px] sm:text-[11px] text-slate-500">
                                                            {area.visits} Kunjungan
                                                            {area.province ? ` · ${area.province}` : ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-2 sm:px-3 py-2.5 text-right font-medium text-slate-700 tabular-nums whitespace-nowrap">
                                                        <span className="sm:hidden">{formatCompactRp(area.target)}</span>
                                                        <span className="hidden sm:inline">{formatFullRp(area.target)}</span>
                                                    </td>
                                                    <td className="px-2 sm:px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                        <span className="sm:hidden">{formatCompactRp(area.realisasi)}</span>
                                                        <span className="hidden sm:inline">{formatFullRp(area.realisasi)}</span>
                                                    </td>
                                                    <td className="px-2 sm:px-3 py-2.5 text-right tabular-nums">
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-bold">
                                                            {area.pct}%
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900">
                                            <tr>
                                                <td className="px-2.5 sm:px-3 py-2.5 text-xs">Total Wilayah Saya</td>
                                                <td className="px-2 sm:px-3 py-2.5 text-right tabular-nums whitespace-nowrap text-xs">
                                                    <span className="sm:hidden">{formatCompactRp(totalAreaTarget)}</span>
                                                    <span className="hidden sm:inline">{formatFullRp(totalAreaTarget)}</span>
                                                </td>
                                                <td className="px-2 sm:px-3 py-2.5 text-right tabular-nums whitespace-nowrap text-xs text-emerald-700">
                                                    <span className="sm:hidden">{formatCompactRp(totalAreaRealisasi)}</span>
                                                    <span className="hidden sm:inline">{formatFullRp(totalAreaRealisasi)}</span>
                                                </td>
                                                <td className="px-2 sm:px-3 py-2.5 text-right tabular-nums">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold">
                                                        {totalAreaPct}%
                                                    </span>
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

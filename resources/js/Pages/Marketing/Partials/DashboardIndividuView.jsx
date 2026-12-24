import React from 'react';
import {
    AchievementGaugeChart,
    ActivityCompositionChart,
    SalesTrendLineChart,
    formatCompactRp,
    formatFullRp,
} from './RekapanCharts';
import CustomMonthPicker from '@/Components/CustomMonthPicker';
import { formatIndonesianDate } from '@/Utils/indonesianCalendar';
import {
    AlertTriangle,
    Building2,
    CalendarCheck,
    Check,
    ChevronRight,
    Clock,
    Edit3,
    FileCheck2,
    MapPin,
    Plus,
    ShoppingCart,
    Target,
    TrendingUp,
    UserPlus,
    Users,
    Wallet,
} from 'lucide-react';

export default function DashboardIndividuView({
    individu,
    dashboard,
    trend7Days = [],
    todayPlans = [],
    agenda = { overdue: [], today: [], upcoming: [] },
    selectedMonth = '',
    onChangeMonth,
    onTogglePlan,
    onOpenAddPlan,
    onOpenMonitor,
    onGoToTab,
    statusChipClass,
}) {
    const priorityFollowUps = [...(agenda.overdue || []), ...(agenda.today || [])].slice(0, 6);
    const activities = individu?.recent_activities || [];

    const mobileDailyTiles = [
        {
            label: 'Penjualan Hari Ini',
            value: formatCompactRp(individu?.omzet_today || 0),
            fullTitle: formatFullRp(individu?.omzet_today || 0),
            icon: ShoppingCart,
            iconClass: 'text-emerald-700',
        },
        {
            label: 'Kunjungan Hari Ini',
            value: `${individu?.visits_today || 0} Outlet`,
            fullTitle: `${individu?.visits_today || 0} Outlet dikunjungi hari ini`,
            icon: Users,
            iconClass: 'text-[#19699B]',
        },
        {
            label: 'Transaksi Hari Ini',
            value: String(individu?.transactions_today || 0),
            fullTitle: `${individu?.transactions_today || 0} transaksi hari ini`,
            icon: FileCheck2,
            iconClass: 'text-slate-700',
        },
        {
            label: 'Pelanggan Baru',
            value: String(individu?.new_outlets_today || 0),
            fullTitle: `${individu?.new_outlets_today || 0} pelanggan baru hari ini`,
            icon: UserPlus,
            iconClass: 'text-amber-700',
        },
    ];

    const kpiTiles = [
        {
            label: 'Omzet Hari Ini',
            value: formatFullRp(individu?.omzet_today || 0),
            sub: individu?.target_daily > 0 ? `${individu.daily_pct}% vs target` : 'Realisasi hari ini',
            icon: Wallet,
        },
        {
            label: 'Target Harian',
            value: formatFullRp(individu?.target_daily || 0),
            sub: `Sisa ${dashboard?.remaining_days ?? 0} hari`,
            icon: Target,
        },
        {
            label: 'Transaksi',
            value: String(individu?.transactions_period || 0),
            sub: `${individu?.transactions_today || 0} hari ini`,
            icon: FileCheck2,
        },
        {
            label: 'Kunjungan',
            value: `${individu?.visits_period || 0} Outlet`,
            sub: `${individu?.visits_today || 0} hari ini`,
            icon: Building2,
        },
        {
            label: 'Outlet Baru',
            value: String(individu?.new_outlets_period || 0),
            sub: `${individu?.new_outlets_today || 0} hari ini`,
            icon: UserPlus,
        },
        {
            label: 'Follow Up',
            value: String(individu?.follow_up_active || 0),
            sub: `${agenda.overdue?.length || 0} lewat jadwal`,
            icon: CalendarCheck,
        },
    ];

    return (
        <div className="min-w-0">
            {/* ===================================================================== */}
            {/* TAMPILAN MOBILE (< md): SIMPEL, RINGKAS & NYAMAN 1 TANGAN            */}
            {/* ===================================================================== */}
            <div className="md:hidden space-y-3 min-w-0">
                {/* 1. Pencapaian Bulan Ini + Pemilih Periode Langsung */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <TrendingUp className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                            <h4 className="text-sm font-bold text-slate-900 truncate">
                                Pencapaian Bulan Ini
                            </h4>
                        </div>
                        <div className="w-[144px] shrink-0">
                            <CustomMonthPicker
                                value={selectedMonth || dashboard?.selected_month || ''}
                                onChange={(val) => val && onChangeMonth?.(val)}
                                clearable={false}
                                compact={true}
                                placeholder={dashboard?.period_label || 'Pilih Bulan'}
                                ariaLabel="Pilih Periode Bulan"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mb-3">
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium text-slate-500">Target Penjualan</p>
                            <p className="text-[15px] font-black text-slate-900 tabular-nums mt-0.5 truncate">
                                {formatFullRp(individu?.target_monthly || 0)}
                            </p>
                        </div>
                        <div className="min-w-0 border-l border-slate-200 pl-3">
                            <p className="text-[11px] font-medium text-slate-500">Realisasi</p>
                            <p className="text-[15px] font-black text-emerald-700 tabular-nums mt-0.5 truncate">
                                {formatFullRp(individu?.omzet_period || 0)}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                style={{ width: `${Math.min(100, individu?.month_pct || 0)}%` }}
                            />
                        </div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-bold tabular-nums shrink-0">
                            {individu?.month_pct || 0}%
                        </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
                        <span className="truncate">
                            Sisa Target: <strong className="text-slate-900">{formatFullRp(individu?.remaining_target || 0)}</strong>
                        </span>
                        <span className="shrink-0">
                            Sisa Hari: <strong className="text-slate-900">{dashboard?.remaining_days ?? 0} hari</strong>
                        </span>
                    </div>
                </div>

                {/* 2. Empat Ringkasan Harian dalam 1 Baris */}
                <div className="grid grid-cols-4 gap-2">
                    {mobileDailyTiles.map((tile) => {
                        const Icon = tile.icon;
                        return (
                            <div
                                key={tile.label}
                                title={tile.fullTitle}
                                className="bg-white rounded-xl border border-slate-200 shadow-sm px-1.5 py-2.5 flex flex-col items-center justify-between text-center min-w-0"
                            >
                                <div className={`w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center mb-1.5 ${tile.iconClass}`}>
                                    <Icon className="w-4 h-4" aria-hidden="true" />
                                </div>
                                <span className="text-[10px] font-semibold text-slate-600 leading-tight mb-1">
                                    {tile.label}
                                </span>
                                <span className="text-xs font-black text-slate-900 tabular-nums leading-tight truncate max-w-full">
                                    {tile.value}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {/* 3. Grafik Tren Penjualan (7 Hari Terakhir) */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 min-w-0">
                    <SalesTrendLineChart
                        title="Tren Penjualan (7 Hari Terakhir)"
                        data={trend7Days}
                        heightClass="h-40"
                    />
                </div>

                {/* 4. Rencana Hari Ini & Tindak Lanjut (2 Kolom Berdampingan) */}
                <div className="grid grid-cols-2 gap-2.5">
                    {/* Rencana Hari Ini */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 flex flex-col min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-2">
                            <div className="flex items-center gap-1 min-w-0">
                                <CalendarCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                                <h4 className="text-xs font-bold text-slate-900 truncate">Rencana Hari Ini</h4>
                            </div>
                            <button
                                type="button"
                                onClick={onOpenAddPlan}
                                aria-label="Tambah rencana hari ini"
                                className="w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </div>

                        {todayPlans.length === 0 ? (
                            <div className="py-4 text-center text-[11px] text-slate-500 my-auto">
                                Belum ada rencana.
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                {todayPlans.slice(0, 5).map((plan) => (
                                    <button
                                        key={plan.id}
                                        type="button"
                                        onClick={() => onTogglePlan(plan)}
                                        className="w-full text-left flex items-start gap-2 py-1 min-h-[32px] cursor-pointer"
                                    >
                                        <span
                                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                                plan.is_completed
                                                    ? 'bg-emerald-700 border-emerald-700 text-white'
                                                    : 'bg-white border-slate-300'
                                            }`}
                                        >
                                            {plan.is_completed && <Check className="w-3 h-3" />}
                                        </span>
                                        <span
                                            className={`text-[11px] font-medium leading-snug line-clamp-2 ${
                                                plan.is_completed ? 'line-through text-slate-400' : 'text-slate-800'
                                            }`}
                                        >
                                            {plan.outlet_name}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Tindak Lanjut (Follow Up) */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 flex flex-col min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-2">
                            <div className="flex items-center gap-1 min-w-0">
                                <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                                <h4 className="text-xs font-bold text-slate-900 truncate">Tindak Lanjut</h4>
                            </div>
                            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold tabular-nums shrink-0">
                                {priorityFollowUps.length}
                            </span>
                        </div>

                        {priorityFollowUps.length === 0 ? (
                            <div className="py-4 text-center text-[11px] text-slate-500 my-auto">
                                Tidak ada follow up mendesak.
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {priorityFollowUps.slice(0, 4).map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onOpenMonitor(item)}
                                        className="w-full text-left flex items-start gap-1.5 min-h-[32px] cursor-pointer"
                                    >
                                        <span
                                            className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                                                item.overdue_days > 0 ? 'bg-red-600' : 'bg-blue-600'
                                            }`}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[11px] font-bold text-slate-900 leading-snug truncate">
                                                {item.outlet_name}
                                            </div>
                                            <div className="text-[10px] text-slate-500 leading-tight line-clamp-1">
                                                {item.follow_up_plan || item.monitoring_notes || item.status_label}
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* 5. Wilayah Kerja Saya */}
                <button
                    type="button"
                    onClick={() => onGoToTab('rencana', 'riwayat')}
                    className="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-600 shadow-sm px-3.5 py-3 min-h-[56px] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 text-blue-600 flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900">
                                Wilayah Kerja Saya
                            </div>
                            <div className="text-[11px] text-slate-600 truncate mt-0.5">
                                {individu?.area_summary || 'Belum diatur di Data Pengguna'}
                            </div>
                        </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
            </div>

            {/* ===================================================================== */}
            {/* TAMPILAN LAPTOP / DESKTOP (>= md): ANALITIK & DATA LENGKAP            */}
            {/* ===================================================================== */}
            <div className="hidden md:block space-y-5 min-w-0">
                {/* Pencapaian Bulan Ini */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                            <h4 className="text-sm sm:text-base font-bold text-slate-900">
                                Pencapaian Bulan Ini
                            </h4>
                        </div>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                            {dashboard?.period_label || 'Bulan Ini'}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-3">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-500">Target Penjualan</p>
                            <p className="text-base sm:text-xl font-black text-slate-900 tabular-nums mt-0.5 truncate">
                                {formatFullRp(individu?.target_monthly || 0)}
                            </p>
                        </div>
                        <div className="min-w-0 border-l border-slate-200 pl-4">
                            <p className="text-xs font-medium text-slate-500">Realisasi</p>
                            <p className="text-base sm:text-xl font-black text-emerald-700 tabular-nums mt-0.5 truncate">
                                {formatFullRp(individu?.omzet_period || 0)}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex-1 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                style={{ width: `${Math.min(100, individu?.month_pct || 0)}%` }}
                            />
                        </div>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-blue-600 text-white text-xs font-bold tabular-nums shrink-0">
                            {individu?.month_pct || 0}%
                        </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                        <span>
                            Sisa Target: <strong className="text-slate-900">{formatFullRp(individu?.remaining_target || 0)}</strong>
                        </span>
                        <span>
                            Sisa Hari: <strong className="text-slate-900">{dashboard?.remaining_days ?? 0} hari</strong>
                        </span>
                    </div>
                </div>

                {/* 6 KPI Cards */}
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
                    {kpiTiles.map((tile) => {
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

                {/* Row Grafik Analitik: Gauge Bulanan + Tren 7 Hari + Komposisi Aktivitas */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0">
                        <AchievementGaugeChart
                            title="Pencapaian Bulanan"
                            pct={individu?.month_pct || 0}
                            realized={individu?.omzet_period || 0}
                            target={individu?.target_monthly || 0}
                            semi={true}
                        />
                    </div>

                    <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0">
                        <SalesTrendLineChart data={trend7Days} heightClass="h-44 sm:h-48" />
                    </div>

                    <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 min-w-0">
                        <ActivityCompositionChart composition={individu?.activity_composition} />
                    </div>
                </div>

                {/* Row Rencana Hari Ini & Tindak Lanjut (Follow Up) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Rencana Hari Ini */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <CalendarCheck className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <h4 className="text-sm font-bold text-slate-900 truncate">
                                    Rencana Hari Ini ({formatIndonesianDate(dashboard?.today)})
                                </h4>
                            </div>
                            <button
                                type="button"
                                onClick={onOpenAddPlan}
                                className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                            >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                Rencana
                            </button>
                        </div>

                        <div className="p-4 flex-1">
                            {todayPlans.length === 0 ? (
                                <div className="text-center py-6 text-xs text-slate-500">
                                    Belum ada rencana kunjungan hari ini.{' '}
                                    <button
                                        type="button"
                                        onClick={onOpenAddPlan}
                                        className="font-semibold text-blue-700 hover:underline cursor-pointer"
                                    >
                                        Buat rencana sekarang
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {todayPlans.map((plan) => (
                                        <button
                                            key={plan.id}
                                            type="button"
                                            onClick={() => onTogglePlan(plan)}
                                            className="w-full text-left flex items-start gap-2.5 p-2.5 min-h-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                                        >
                                            <span
                                                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                                    plan.is_completed
                                                        ? 'bg-emerald-700 border-emerald-700 text-white'
                                                        : 'bg-white border-slate-300'
                                                }`}
                                            >
                                                {plan.is_completed && <Check className="w-3.5 h-3.5" />}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div
                                                    className={`text-xs sm:text-sm font-semibold leading-snug break-words ${
                                                        plan.is_completed ? 'line-through text-slate-400' : 'text-slate-900'
                                                    }`}
                                                >
                                                    <span className="tabular-nums text-slate-500 mr-1.5">{plan.plan_time}</span>
                                                    {plan.outlet_name}
                                                </div>
                                                {plan.purpose && (
                                                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                                        {plan.purpose}
                                                    </div>
                                                )}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Tindak Lanjut (Follow Up / PO / Janji Bayar) */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <h4 className="text-sm font-bold text-slate-900 truncate">
                                    Tindak Lanjut (Follow Up & Prioritas)
                                </h4>
                            </div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-600 text-white text-xs font-bold tabular-nums shrink-0">
                                {priorityFollowUps.length}
                            </span>
                        </div>

                        <div className="p-4 flex-1">
                            {priorityFollowUps.length === 0 ? (
                                <div className="text-center py-6 text-xs text-slate-500">
                                    Tidak ada follow up mendesak atau terlambat hari ini.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {priorityFollowUps.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                                        {item.outlet_name}
                                                    </span>
                                                    {item.overdue_days > 0 && (
                                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold tabular-nums">
                                                            <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                                                            Lewat {item.overdue_days}h
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-slate-600 truncate mt-0.5">
                                                    {item.follow_up_plan || item.monitoring_notes || item.visit_result || item.status_label}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => onOpenMonitor(item)}
                                                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                                            >
                                                Update
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Row Aktivitas Periode + Pencapaian KPI Bulanan & Wilayah Kerja */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-slate-900">
                                Aktivitas Kunjungan Periode Ini
                            </h4>
                            <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                {activities.length} Terbaru
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-xs sm:text-sm text-left">
                                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-2.5 w-10">No</th>
                                        <th className="px-4 py-2.5">Nama Outlet</th>
                                        <th className="px-4 py-2.5">Jenis</th>
                                        <th className="px-4 py-2.5">Wilayah</th>
                                        <th className="px-4 py-2.5 text-center">Hasil</th>
                                        <th className="px-4 py-2.5 text-right">Nilai (Rp)</th>
                                        <th className="px-4 py-2.5">Tindak Lanjut</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {activities.length > 0 ? (
                                        activities.map((act, idx) => {
                                            const nominal =
                                                act.result_category === 'penagihan'
                                                    ? act.billing_amount
                                                    : act.actual_value > 0
                                                        ? act.actual_value
                                                        : act.estimated_value;
                                            return (
                                                <tr
                                                    key={act.id}
                                                    onClick={() => onOpenMonitor(act)}
                                                    className="bg-white hover:bg-slate-50 cursor-pointer transition-colors"
                                                >
                                                    <td className="px-4 py-2.5 text-slate-500 tabular-nums">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <div className="font-bold text-slate-900">{act.outlet_name}</div>
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-700">
                                                        {act.visit_type || 'Kunjungan'}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-600">
                                                        {act.outlet_city || '-'}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-center">
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${statusChipClass(act)}`}>
                                                            {act.status_label}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                                        {nominal > 0 ? formatFullRp(nominal) : '-'}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-xs text-slate-600">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="truncate max-w-[180px]">
                                                                {act.due_date ? formatIndonesianDate(act.due_date) : (act.follow_up_plan || '-')}
                                                            </span>
                                                            <Edit3 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan="7" className="px-4 py-8 text-center text-slate-500 text-xs sm:text-sm">
                                                Belum ada aktivitas kunjungan tercatat pada periode ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Right Column: Pencapaian KPI Bulanan + Wilayah Kerja Saya */}
                    <div className="lg:col-span-4 space-y-4 min-w-0">
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
                            <h4 className="text-sm font-bold text-slate-900 mb-3.5">
                                Pencapaian KPI Bulanan
                            </h4>
                            <div className="space-y-3.5">
                                {(individu?.kpi_bars || []).map((bar) => (
                                    <div key={bar.label} className="space-y-1">
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                            <span className="font-semibold text-slate-700">{bar.label}</span>
                                            <span className="font-bold text-slate-900 tabular-nums">
                                                {bar.pct}%
                                            </span>
                                        </div>
                                        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                                style={{ width: `${Math.min(100, bar.pct)}%` }}
                                            />
                                        </div>
                                        <div className="text-[11px] text-slate-500 tabular-nums">
                                            {bar.detail}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => onGoToTab('rencana', 'riwayat')}
                            className="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-600 shadow-sm p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 text-blue-600 flex items-center justify-center shrink-0">
                                    <MapPin className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Wilayah Kerja Saya
                                    </div>
                                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate mt-0.5">
                                        {individu?.area_summary || 'Belum diatur'}
                                    </div>
                                </div>
                            </div>
                            <span className="text-xs font-semibold text-blue-700 shrink-0">Detail</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

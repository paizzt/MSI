import React, { useEffect, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import CustomSelect from '@/Components/CustomSelect';
import TextInput from '@/Components/TextInput';
import Pagination from '@/Components/Pagination';
import ExportDropdown from '@/Components/ExportDropdown';
import {
    computeDireksiRecordMetrics,
    formatRupiah,
    getDireksiSectionCounts,
    getDireksiStatusMeta,
} from '@/Utils/direksiFormat';
import { promptDeleteDireksi } from '@/Utils/direksiActions';
import {
    Calendar,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    Edit,
    Eye,
    FileText,
    Landmark,
    Plus,
    Search,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

function shortStatusLabel(status) {
    if (status === 'approved') return 'Approve';
    if (status === 'partial') return 'Sebagian';
    return 'Belum';
}

export default function Index({
    auth,
    requests,
    summary,
    companies = [],
    viewMode = 'pengajuan',
    canManagePembanding = false,
    canAccessPurchase = false,
    canAccessMarketingSupport = false,
    pembandingCount = 0,
    draftCounts = { purchase: 0, marketing_support: 0, total: 0 },
    filters = {},
}) {
    const currentAuth = auth || usePage().props.auth;
    const isRiwayat = viewMode === 'riwayat';
    const listRouteName = isRiwayat ? 'direksi.riwayat' : 'direksi.pengajuan';
    const detailRouteName = isRiwayat ? 'direksi.riwayat.show' : 'direksi.show';

    const canDownloadPdf =
        currentAuth?.can_download_pdf !== undefined
            ? Boolean(currentAuth.can_download_pdf)
            : currentAuth?.active_feature_names
              ? currentAuth.active_feature_names.some(
                    (n) => typeof n === 'string' && n.toLowerCase().trim() === 'unduh pdf'
                )
              : true;

    const defaultTab = isRiwayat ? 'recent' : 'all';
    const [activeTab, setActiveTab] = useState(filters.tab || defaultTab);
    const [search, setSearch] = useState(filters.search || '');
    const [company, setCompany] = useState(filters.company || '');
    const [month, setMonth] = useState(filters.month || '');
    const [showFilters, setShowFilters] = useState(Boolean(filters.company || filters.month));
    const [busyId, setBusyId] = useState(null);

    useEffect(() => {
        setActiveTab(filters.tab || defaultTab);
        setSearch(filters.search || '');
        setCompany(filters.company || '');
        setMonth(filters.month || '');
        setShowFilters(Boolean(filters.company || filters.month));
    }, [viewMode, filters.tab, filters.search, filters.company, filters.month]);

    useEffect(() => {
        if (!isRiwayat) return;
        const current = filters.search || '';
        if (search === current) return;
        const timer = setTimeout(() => {
            router.get(
                route(listRouteName),
                { tab: activeTab, search, company, month },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [search, isRiwayat]);

    const rows = requests?.data || [];
    const activeFilterCount = [company, month].filter(Boolean).length;
    const hasActiveFilters = Boolean(search || company || month);

    const companyOptions = [
        { value: '', label: 'Semua PT' },
        ...companies.map((name) => ({ value: name, label: name })),
    ];

    const navigateWithFilters = (overrides = {}) => {
        const next = {
            tab: overrides.tab !== undefined ? overrides.tab : activeTab,
            search: overrides.search !== undefined ? overrides.search : search,
            company: overrides.company !== undefined ? overrides.company : company,
            month: overrides.month !== undefined ? overrides.month : month,
        };
        router.get(route(listRouteName), next, { preserveState: true, replace: true });
    };

    const handleTabChange = (tabKey) => {
        setActiveTab(tabKey);
        navigateWithFilters({ tab: tabKey });
    };

    const handleFilterSubmit = (e) => {
        e.preventDefault();
        navigateWithFilters();
    };

    const handleResetFilters = () => {
        setSearch('');
        setCompany('');
        setMonth('');
        navigateWithFilters({ search: '', company: '', month: '' });
    };

    const tabs = isRiwayat
        ? [
              { key: 'recent', label: 'Terbaru', count: summary?.recent || 0 },
              { key: 'all', label: 'Semua', count: summary?.total || 0 },
              { key: 'pending', label: 'Belum', count: summary?.pending || 0 },
              { key: 'partial', label: 'Sebagian', count: summary?.partial || 0 },
              { key: 'approved', label: 'Approve', count: summary?.approved || 0 },
          ]
        : [
              { key: 'all', label: 'Semua', count: summary?.total || 0 },
              { key: 'pending', label: 'Belum', count: summary?.pending || 0 },
              { key: 'partial', label: 'Sebagian', count: summary?.partial || 0 },
              { key: 'approved', label: 'Approve', count: summary?.approved || 0 },
          ];

    const pageTitle = isRiwayat ? 'Riwayat Pengajuan' : 'Pengajuan Direksi';

    const deleteCallbacks = {
        onStart: (id) => setBusyId(id),
        onFinish: () => setBusyId(null),
    };

    if (isRiwayat) {
        return (
            <AuthenticatedLayout
                user={currentAuth.user}
                header={
                    <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">
                        Riwayat Pengajuan
                    </h2>
                }
            >
                <Head title="Riwayat Pengajuan - Direksi" />

                <div className="w-full py-2 space-y-4">
                    {/* Full-Width Compact Summary Strip */}
                    <div className="bg-white text-slate-900 rounded-2xl px-4 py-4 sm:px-6 sm:py-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="hidden sm:flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                                <Landmark className="w-5 h-5 text-white" aria-hidden="true" />
                            </div>
                            <h1 className="text-lg font-bold text-slate-900 truncate">
                                Riwayat Pengajuan Direksi
                            </h1>
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-8 tabular-nums">
                            <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                    Belum Approve
                                </span>
                                <span className="text-xl sm:text-2xl font-black text-slate-900 block mt-0.5">
                                    {summary?.active_pending ?? summary?.pending ?? 0}
                                </span>
                            </div>
                            <div className="min-w-0 border-l border-slate-200 pl-4 sm:pl-8 text-right sm:text-left">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                    Total Approve
                                </span>
                                <span className="text-base sm:text-2xl font-black text-blue-700 block mt-0.5 break-words">
                                    {formatRupiah(summary?.active_approved_amount ?? summary?.approved_amount ?? 0)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Unified Filter + List Surface */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="p-3.5 sm:p-5 border-b border-slate-200 space-y-3">
                            {/* Single-row on Desktop (tabs left, search + filter right), stacked on Mobile */}
                            <form onSubmit={handleFilterSubmit} className="space-y-3">
                                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                                    <div
                                        role="tablist"
                                        aria-label="Filter status pengajuan"
                                        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5"
                                    >
                                        {tabs.map((tab) => {
                                            const isActive = activeTab === tab.key;
                                            return (
                                                <button
                                                    key={tab.key}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={isActive}
                                                    onClick={() => handleTabChange(tab.key)}
                                                    className={`${
                                                        tab.key === 'recent' ? 'col-span-2 sm:col-span-1' : ''
                                                    } min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 tabular-nums ${
                                                        isActive
                                                            ? 'bg-blue-600 text-white'
                                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {tab.label} ({tab.count})
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="flex items-center gap-2 w-full lg:w-auto lg:min-w-[360px]">
                                        <div className="relative flex-1 min-w-0">
                                            <Search
                                                className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                                aria-hidden="true"
                                            />
                                            <TextInput
                                                type="text"
                                                value={search}
                                                onChange={(e) => setSearch(e.target.value)}
                                                placeholder="Cari PT atau pengaju..."
                                                aria-label="Cari pengajuan"
                                                className="w-full min-h-[44px] lg:min-h-[40px] pl-9 pr-9 text-sm rounded-xl border-slate-300"
                                            />
                                            {search && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSearch('');
                                                        navigateWithFilters({ search: '' });
                                                    }}
                                                    aria-label="Hapus pencarian"
                                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowFilters((v) => !v)}
                                            aria-expanded={showFilters}
                                            className={`min-h-[44px] lg:min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 border shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                                activeFilterCount > 0 || showFilters
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                            }`}
                                        >
                                            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                                            <span className="hidden sm:inline">Filter</span>
                                            {activeFilterCount > 0 && (
                                                <span className="tabular-nums">({activeFilterCount})</span>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                {showFilters && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center lg:justify-end gap-2 pt-2 border-t border-slate-100">
                                        <div className="lg:w-64">
                                            <CustomSelect
                                                value={company}
                                                onChange={(val) => {
                                                    setCompany(val);
                                                    navigateWithFilters({ company: val });
                                                }}
                                                options={companyOptions}
                                            />
                                        </div>
                                        <input
                                            type="month"
                                            value={month}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setMonth(val);
                                                navigateWithFilters({ month: val });
                                            }}
                                            aria-label="Filter bulan"
                                            className="min-h-[44px] lg:min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                        />
                                        {hasActiveFilters && (
                                            <button
                                                type="button"
                                                onClick={handleResetFilters}
                                                className="sm:col-span-2 lg:col-span-1 min-h-[44px] lg:min-h-[40px] px-4 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                )}
                            </form>
                        </div>

                        {/* Mobile Tap-Friendly List */}
                        <div className="block md:hidden divide-y divide-slate-200">
                            {rows.length > 0 ? (
                                rows.map((rec) => {
                                    const m = rec.metrics || computeDireksiRecordMetrics(rec);
                                    const statusMeta = getDireksiStatusMeta(m.derived_status);
                                    const hasApproved = m.approved_items > 0;

                                    return (
                                        <Link
                                            key={rec.id}
                                            href={route('direksi.riwayat.show', rec.id)}
                                            className="block p-4 active:bg-slate-100 hover:bg-slate-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-sm font-bold text-slate-900 leading-snug">
                                                    {rec.company_name}
                                                </p>
                                                <span
                                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${statusMeta.badgeClass}`}
                                                >
                                                    {shortStatusLabel(m.derived_status)}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600 mt-1">
                                                {rec.budget_date
                                                    ? dayjs(rec.budget_date).format('DD MMM YYYY')
                                                    : '-'}
                                                {' · '}
                                                {rec.requester?.name || '-'}
                                            </p>
                                            {rec.approval_notes && (
                                                <p className="text-xs text-slate-700 mt-1.5 truncate">
                                                    Ket: {rec.approval_notes}
                                                </p>
                                            )}
                                            <div className="flex items-end justify-between gap-2 mt-3">
                                                <div className="min-w-0 tabular-nums">
                                                    <span
                                                        className={`text-base font-black block truncate ${
                                                            hasApproved ? 'text-blue-700' : 'text-slate-900'
                                                        }`}
                                                    >
                                                        {formatRupiah(
                                                            hasApproved
                                                                ? m.approved_grand_total
                                                                : m.submitted_grand_total
                                                        )}
                                                    </span>
                                                    {hasApproved && m.derived_status !== 'approved' && (
                                                        <span className="text-[11px] text-slate-600 block">
                                                            dari {formatRupiah(m.submitted_grand_total)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 tabular-nums shrink-0">
                                                    <span>
                                                        {m.approved_items}/{m.total_items} Approve
                                                    </span>
                                                    <ChevronRight className="w-4 h-4 text-slate-600" aria-hidden="true" />
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })
                            ) : (
                                <div className="p-6">
                                    <EmptyDireksiState
                                        hasActiveFilters={hasActiveFilters}
                                        isRecentTab={activeTab === 'recent'}
                                        hasOlderRecords={(summary?.total || 0) > 0}
                                        onShowAll={() => handleTabChange('all')}
                                        onReset={handleResetFilters}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Desktop Clean 5-Column List */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                    <tr>
                                        <th className="px-5 py-3">Perusahaan & Tanggal</th>
                                        <th className="px-4 py-3">Pengaju</th>
                                        <th className="px-4 py-3 text-right">Nominal</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right w-24"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {rows.length > 0 ? (
                                        rows.map((rec) => {
                                            const m = rec.metrics || computeDireksiRecordMetrics(rec);
                                            const statusMeta = getDireksiStatusMeta(m.derived_status);
                                            const hasApproved = m.approved_items > 0;

                                            return (
                                                <tr
                                                    key={rec.id}
                                                    onClick={(e) => {
                                                        if (!e.target.closest('a') && !e.target.closest('button')) {
                                                            router.get(route('direksi.riwayat.show', rec.id));
                                                        }
                                                    }}
                                                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                                                >
                                                    <td className="px-5 py-4">
                                                        <div className="font-bold text-slate-900">
                                                            {rec.company_name}
                                                        </div>
                                                        <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                            {rec.budget_date
                                                                ? dayjs(rec.budget_date).format('DD MMM YYYY')
                                                                : '-'}
                                                        </div>
                                                        {rec.approval_notes && (
                                                            <div className="text-xs text-slate-700 mt-1 max-w-md truncate">
                                                                Ket: {rec.approval_notes}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-4 text-slate-800 font-medium whitespace-nowrap">
                                                        {rec.requester?.name || '-'}
                                                    </td>
                                                    <td className="px-4 py-4 text-right whitespace-nowrap tabular-nums">
                                                        <div
                                                            className={`font-bold ${
                                                                hasApproved ? 'text-blue-700' : 'text-slate-900'
                                                            }`}
                                                        >
                                                            {formatRupiah(
                                                                hasApproved
                                                                    ? m.approved_grand_total
                                                                    : m.submitted_grand_total
                                                            )}
                                                        </div>
                                                        {hasApproved && m.derived_status !== 'approved' && (
                                                            <div className="text-xs text-slate-600 mt-0.5">
                                                                dari {formatRupiah(m.submitted_grand_total)}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-4 whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-2">
                                                            <span
                                                                className={`px-2.5 py-1 rounded-md text-xs font-bold ${statusMeta.badgeClass}`}
                                                            >
                                                                {shortStatusLabel(m.derived_status)}
                                                            </span>
                                                            <span className="text-xs font-semibold text-slate-700 tabular-nums">
                                                                {m.approved_items}/{m.total_items} Approve
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td
                                                        className="px-4 py-4 text-right whitespace-nowrap"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <div className="inline-flex items-center gap-1.5">
                                                            {canDownloadPdf && (
                                                                <ExportDropdown
                                                                    pdfRoute={route('direksi.pdf', rec.id)}
                                                                    defaultOrientation="landscape"
                                                                    trigger={
                                                                        <button
                                                                            type="button"
                                                                            title="PDF"
                                                                            aria-label={`Unduh PDF ${rec.company_name}`}
                                                                            className="p-2 text-slate-700 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                                                                        >
                                                                            <FileText className="w-4 h-4" />
                                                                        </button>
                                                                    }
                                                                />
                                                            )}
                                                            <Link
                                                                href={route('direksi.riwayat.show', rec.id)}
                                                                aria-label={`Buka ${rec.company_name}`}
                                                                className="p-2 text-slate-700 hover:text-blue-700 hover:bg-slate-100 rounded-lg inline-flex items-center transition-colors"
                                                            >
                                                                <ChevronRight className="w-5 h-5" />
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={5} className="p-6">
                                                <EmptyDireksiState
                                                    hasActiveFilters={hasActiveFilters}
                                                    isRecentTab={activeTab === 'recent'}
                                                    hasOlderRecords={(summary?.total || 0) > 0}
                                                    onShowAll={() => handleTabChange('all')}
                                                    onReset={handleResetFilters}
                                                />
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {requests?.links && rows.length > 0 && (
                            <div className="px-4 py-3 border-t border-slate-200">
                                <Pagination
                                    links={requests.links}
                                    from={requests.from}
                                    to={requests.to}
                                    total={requests.total}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </AuthenticatedLayout>
        );
    }

    // Sub-menu: Pengajuan Direksi
    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={<h2 className="font-semibold text-xl text-slate-900 leading-tight">{pageTitle}</h2>}
        >
            <Head title="Pengajuan Direksi" />

            <div className="py-2 space-y-5">
                <div className="bg-white text-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
                            <Landmark className="w-5 h-5 text-white" aria-hidden="true" />
                        </div>
                        <h1 className="text-lg font-bold text-slate-900 leading-snug truncate">
                            Pengajuan Direksi
                        </h1>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2 shrink-0 w-full md:w-auto">
                        {(canAccessPurchase || canAccessMarketingSupport || canManagePembanding) && (
                            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
                                {canAccessPurchase && (
                                    <Link
                                        href={route('direksi.purchase.index')}
                                        aria-label="Menu Draft Purchase"
                                        className="min-h-[44px] px-3.5 py-2.5 bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-800 border border-slate-300 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap tabular-nums"
                                    >
                                        <span>Purchase</span>
                                        {(draftCounts?.purchase || 0) > 0 && (
                                            <span className="text-xs font-bold text-blue-700">
                                                ({draftCounts.purchase})
                                            </span>
                                        )}
                                    </Link>
                                )}
                                {canAccessMarketingSupport && (
                                    <Link
                                        href={route('direksi.marketing-support.index')}
                                        aria-label="Menu Draft Marketing Support"
                                        className="min-h-[44px] px-3.5 py-2.5 bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-800 border border-slate-300 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap tabular-nums"
                                    >
                                        <span>Marketing Support</span>
                                        {(draftCounts?.marketing_support || 0) > 0 && (
                                            <span className="text-xs font-bold text-blue-700">
                                                ({draftCounts.marketing_support})
                                            </span>
                                        )}
                                    </Link>
                                )}
                                {canManagePembanding && (
                                    <Link
                                        href={route('direksi.pembanding.index')}
                                        aria-label="Data Hutang dan CN"
                                        className="min-h-[44px] px-3.5 py-2.5 bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-800 border border-slate-300 text-sm font-semibold rounded-xl inline-flex items-center justify-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap"
                                    >
                                        <span>Data</span>
                                    </Link>
                                )}
                            </div>
                        )}
                        <Link
                            href={route('direksi.create')}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 shrink-0 whitespace-nowrap"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span>Buat Pengajuan</span>
                        </Link>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-3.5 sm:p-6 space-y-4">
                    <div className="flex flex-col gap-3">
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => handleTabChange(tab.key)}
                                        className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 tabular-nums ${
                                            isActive
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        {tab.label} ({tab.count})
                                    </button>
                                );
                            })}
                        </div>

                        <form
                            onSubmit={handleFilterSubmit}
                            className="flex flex-col lg:flex-row lg:items-center gap-2"
                        >
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                <div className="relative flex-1 min-w-0">
                                    <TextInput
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Cari PT..."
                                        aria-label="Cari pengajuan Direksi"
                                        className="w-full min-h-[44px] lg:min-h-[40px] text-sm pr-9 rounded-lg border-slate-300"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearch('');
                                                navigateWithFilters({ search: '' });
                                            }}
                                            aria-label="Bersihkan pencarian"
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded cursor-pointer"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowFilters((v) => !v)}
                                    className={`lg:hidden min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 cursor-pointer ${
                                        activeFilterCount > 0 || showFilters
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-slate-700 border-slate-300'
                                    }`}
                                >
                                    <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                                    {showFilters ? (
                                        <ChevronUp className="w-4 h-4" />
                                    ) : (
                                        <ChevronDown className="w-4 h-4" />
                                    )}
                                </button>
                            </div>

                            <div
                                className={`${
                                    showFilters ? 'grid' : 'hidden lg:flex'
                                } grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2 shrink-0`}
                            >
                                <div className="lg:w-48">
                                    <CustomSelect
                                        value={company}
                                        onChange={(val) => setCompany(val)}
                                        options={companyOptions}
                                    />
                                </div>
                                <input
                                    type="month"
                                    value={month}
                                    onChange={(e) => setMonth(e.target.value)}
                                    aria-label="Filter bulan anggaran"
                                    className="min-h-[44px] lg:min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600"
                                />
                                <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
                                    <button
                                        type="submit"
                                        className="flex-1 lg:flex-none min-h-[44px] lg:min-h-[40px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                                    >
                                        Terapkan
                                    </button>
                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            onClick={handleResetFilters}
                                            className="flex-1 lg:flex-none min-h-[44px] lg:min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                                        >
                                            Reset
                                        </button>
                                    )}
                                </div>
                            </div>
                        </form>
                    </div>

                    {/* Mobile Cards */}
                    <div className="block md:hidden space-y-3">
                        {rows.length > 0 ? (
                            rows.map((rec) => {
                                const m = rec.metrics || computeDireksiRecordMetrics(rec);
                                const statusMeta = getDireksiStatusMeta(m.derived_status);
                                const filledSections = getDireksiSectionCounts(rec).filter((s) => s.count > 0);
                                const canEdit = m.approved_items === 0;
                                const isBusy = busyId === rec.id;

                                return (
                                    <div
                                        key={rec.id}
                                        onClick={(e) => {
                                            if (!e.target.closest('a') && !e.target.closest('button')) {
                                                router.get(route(detailRouteName, rec.id));
                                            }
                                        }}
                                        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 cursor-pointer"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 truncate">
                                                    {rec.company_name}
                                                </p>
                                                <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5 tabular-nums">
                                                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                                                    <span>
                                                        {rec.budget_date
                                                            ? dayjs(rec.budget_date).format('DD MMM YYYY')
                                                            : '-'}
                                                    </span>
                                                </p>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${statusMeta.badgeClass}`}
                                            >
                                                {shortStatusLabel(m.derived_status)}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                            {filledSections.map((sec) => (
                                                <span
                                                    key={sec.code}
                                                    className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 rounded text-[11px] font-medium tabular-nums"
                                                >
                                                    {sec.code} {sec.name}: {sec.approved}/{sec.count}
                                                </span>
                                            ))}
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-xl tabular-nums">
                                            <div className="min-w-0">
                                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                    Diajukan
                                                </span>
                                                <span className="block text-sm font-bold text-slate-800 mt-0.5 truncate">
                                                    {formatRupiah(m.submitted_grand_total)}
                                                </span>
                                            </div>
                                            <div className="min-w-0 border-l border-slate-200 pl-2.5">
                                                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                                    Approve ({m.approved_items}/{m.total_items})
                                                </span>
                                                <span className="block text-sm font-black text-blue-700 mt-0.5 truncate">
                                                    {formatRupiah(m.approved_grand_total)}
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <Link
                                                href={route('direksi.show', rec.id)}
                                                className="flex-1 min-h-[44px] px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                                            >
                                                <Eye className="w-4 h-4" />
                                                <span>Detail</span>
                                            </Link>
                                            {canEdit && (
                                                <>
                                                    <Link
                                                        href={route('direksi.edit', rec.id)}
                                                        className="min-h-[44px] px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                        <span>Edit</span>
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        aria-label="Hapus pengajuan"
                                                        onClick={() => promptDeleteDireksi(rec, deleteCallbacks)}
                                                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </>
                                            )}
                                            {canDownloadPdf && (
                                                <ExportDropdown
                                                    pdfRoute={route('direksi.pdf', rec.id)}
                                                    defaultOrientation="landscape"
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            aria-label="Cetak PDF"
                                                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
                                                        >
                                                            <FileText className="w-4 h-4" />
                                                        </button>
                                                    }
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <EmptyDireksiState hasActiveFilters={hasActiveFilters} onReset={handleResetFilters} />
                        )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                <tr>
                                    <th className="px-4 py-3">Perusahaan & Tanggal</th>
                                    <th className="px-4 py-3 text-right">Diajukan</th>
                                    <th className="px-4 py-3 text-right">Approve</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {rows.length > 0 ? (
                                    rows.map((rec) => {
                                        const m = rec.metrics || computeDireksiRecordMetrics(rec);
                                        const statusMeta = getDireksiStatusMeta(m.derived_status);
                                        const canEdit = m.approved_items === 0;
                                        const isBusy = busyId === rec.id;

                                        return (
                                            <tr
                                                key={rec.id}
                                                onClick={(e) => {
                                                    if (!e.target.closest('a') && !e.target.closest('button')) {
                                                        router.get(route('direksi.show', rec.id));
                                                    }
                                                }}
                                                className="hover:bg-slate-50 cursor-pointer transition-colors"
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="font-bold text-slate-900">{rec.company_name}</div>
                                                    <div className="text-xs text-slate-600 mt-0.5">
                                                        {rec.budget_date
                                                            ? dayjs(rec.budget_date).format('DD MMM YYYY')
                                                            : '-'}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right font-semibold text-slate-700 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(m.submitted_grand_total)}
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-blue-700 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(m.approved_grand_total)}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-2">
                                                        <span
                                                            className={`px-2.5 py-1 rounded-md text-xs font-bold ${statusMeta.badgeClass}`}
                                                        >
                                                            {shortStatusLabel(m.derived_status)}
                                                        </span>
                                                        <span className="text-xs font-semibold text-slate-700 tabular-nums">
                                                            {m.approved_items}/{m.total_items} Approve
                                                        </span>
                                                    </div>
                                                </td>
                                                <td
                                                    className="px-4 py-3 whitespace-nowrap text-center"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <div className="inline-flex items-center justify-center gap-1.5">
                                                        <Link
                                                            href={route('direksi.show', rec.id)}
                                                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1 transition-colors"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" /> Detail
                                                        </Link>
                                                        {canDownloadPdf && (
                                                            <ExportDropdown
                                                                pdfRoute={route('direksi.pdf', rec.id)}
                                                                defaultOrientation="landscape"
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        title="PDF"
                                                                        aria-label="Pratinjau & Unduh PDF"
                                                                        className="p-1.5 text-red-700 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
                                                                    >
                                                                        <FileText className="w-4 h-4" />
                                                                    </button>
                                                                }
                                                            />
                                                        )}
                                                        {canEdit && (
                                                            <>
                                                                <Link
                                                                    href={route('direksi.edit', rec.id)}
                                                                    title="Edit"
                                                                    aria-label="Edit Pengajuan"
                                                                    className="p-1.5 text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
                                                                >
                                                                    <Edit className="w-4 h-4" />
                                                                </Link>
                                                                <button
                                                                    type="button"
                                                                    disabled={isBusy}
                                                                    onClick={() =>
                                                                        promptDeleteDireksi(rec, deleteCallbacks)
                                                                    }
                                                                    title="Hapus"
                                                                    aria-label="Hapus Pengajuan"
                                                                    className="p-1.5 text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="p-6">
                                            <EmptyDireksiState
                                                hasActiveFilters={hasActiveFilters}
                                                onReset={handleResetFilters}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {requests?.links && rows.length > 0 && (
                        <Pagination
                            links={requests.links}
                            from={requests.from}
                            to={requests.to}
                            total={requests.total}
                        />
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

function EmptyDireksiState({
    hasActiveFilters,
    isRecentTab = false,
    hasOlderRecords = false,
    onShowAll,
    onReset,
}) {
    const message = hasActiveFilters
        ? 'Data tidak ditemukan'
        : isRecentTab
          ? 'Belum ada pengajuan dalam 1 minggu terakhir'
          : 'Belum ada pengajuan';

    return (
        <div className="py-10 px-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl space-y-2.5">
            <p className="text-sm font-bold text-slate-900">{message}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilters && (
                    <button
                        type="button"
                        onClick={onReset}
                        className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                    >
                        Reset Filter
                    </button>
                )}
                {!hasActiveFilters && isRecentTab && hasOlderRecords && onShowAll && (
                    <button
                        type="button"
                        onClick={onShowAll}
                        className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                        Lihat Semua Pengajuan
                    </button>
                )}
            </div>
        </div>
    );
}

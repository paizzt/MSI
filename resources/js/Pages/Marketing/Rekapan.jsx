import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Modal from '@/Components/Modal';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CustomDateRangePicker from '@/Components/CustomDateRangePicker';
import CustomMonthPicker from '@/Components/CustomMonthPicker';
import CurrencyInput from '@/Components/CurrencyInput';
import ExportDropdown from '@/Components/ExportDropdown';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import { formatIndonesianDate } from '@/Utils/indonesianCalendar';
import Swal from 'sweetalert2';
import {
    AlertTriangle,
    BarChart3,
    CalendarCheck,
    CalendarClock,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Download,
    Edit3,
    FileCheck2,
    MessageSquareText,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
    SlidersHorizontal,
    TrendingUp,
    User as UserIcon,
    Wallet,
    X,
} from 'lucide-react';

const formatRp = (val) => {
    const num = Number(val) || 0;
    return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(num));
};

const categoryLabel = (code) => {
    if (code === 'potensi_penjualan') return 'Potensi Penjualan';
    if (code === 'penagihan') return 'Penagihan';
    return 'Kunjungan Rutin';
};

const statusChipClass = (item) => {
    if (item.result_category === 'potensi_penjualan') {
        if (item.po_status === 'po_terbit') return 'bg-emerald-700 text-white';
        if (item.po_status === 'batal') return 'bg-red-700 text-white';
        if (item.po_status === 'negosiasi') return 'bg-slate-900 text-white';
        if (item.po_status === 'penawaran') return 'bg-blue-600 text-white';
        return 'bg-slate-100 text-slate-800 border border-slate-300';
    }
    if (item.result_category === 'penagihan') {
        if (item.payment_status === 'lunas') return 'bg-emerald-700 text-white';
        if (item.status_code === 'lewat_janji' || item.overdue_days > 0) return 'bg-red-700 text-white';
        if (item.payment_status === 'sebagian') return 'bg-amber-700 text-white';
        return 'bg-slate-100 text-slate-800 border border-slate-300';
    }
    if (item.follow_up_status === 'selesai') return 'bg-emerald-700 text-white';
    if (item.overdue_days > 0) return 'bg-red-700 text-white';
    if (item.follow_up_status === 'jadwal_ulang') return 'bg-amber-700 text-white';
    return 'bg-slate-100 text-slate-800 border border-slate-300';
};

export default function Rekapan({
    auth,
    dashboard,
    agenda = { overdue: [], today: [], upcoming: [] },
    potensiItems = [],
    penagihanItems = [],
    rutinItems = [],
    salesEvaluation = [],
    salesUsers = [],
    canViewAll = false,
    canEvaluate = false,
    filters = {},
}) {
    const { flash } = usePage().props;

    const [activeTab, setActiveTab] = useState('dashboard');
    const [showMobileFilters, setShowMobileFilters] = useState(false);

    const [searchText, setSearchText] = useState(filters.search || '');
    const [selectedSales, setSelectedSales] = useState(filters.user_id || '');
    const [filterMonth, setFilterMonth] = useState(filters.filter_month || '');
    const [dateRange, setDateRange] = useState({
        startDate: filters.start_date || '',
        endDate: filters.end_date || '',
    });

    const [poFilter, setPoFilter] = useState('all');
    const [payFilter, setPayFilter] = useState('all');
    const [rutinFilter, setRutinFilter] = useState('all');

    const [editingItem, setEditingItem] = useState(null);
    const [evalItem, setEvalItem] = useState(null);

    const monitorForm = useForm({
        result_category: 'kunjungan_rutin',
        po_status: 'prospek',
        estimated_value: '',
        actual_value: '',
        target_po_date: '',
        po_number: '',
        interested_products: '',
        billing_amount: '',
        paid_amount: '',
        promise_pay_date: '',
        payment_status: 'menunggu',
        follow_up_date: '',
        follow_up_plan: '',
        follow_up_status: 'terjadwal',
        monitoring_notes: '',
    });

    const evalForm = useForm({
        management_evaluation: '',
    });

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({
                icon: 'success',
                title: 'Berhasil',
                text: flash.success,
                showConfirmButton: false,
                timer: 1600,
            });
        } else if (flash?.error) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal',
                text: flash.error,
                confirmButtonColor: '#9c1a1c',
            });
        }
    }, [flash]);

    const applyFilters = (overrides = {}) => {
        const params = {
            search: overrides.search !== undefined ? overrides.search : searchText,
            user_id: canViewAll ? (overrides.user_id !== undefined ? overrides.user_id : selectedSales) : '',
            filter_month: overrides.filter_month !== undefined ? overrides.filter_month : filterMonth,
            start_date: overrides.start_date !== undefined ? overrides.start_date : dateRange.startDate,
            end_date: overrides.end_date !== undefined ? overrides.end_date : dateRange.endDate,
        };
        const clean = {};
        Object.entries(params).forEach(([k, v]) => {
            if (v !== '' && v !== null && v !== undefined) clean[k] = v;
        });

        router.get(route('marketing.rekapan.index'), clean, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleResetFilters = () => {
        setSearchText('');
        setSelectedSales('');
        setFilterMonth('');
        setDateRange({ startDate: '', endDate: '' });
        router.get(route('marketing.rekapan.index'), {}, { preserveState: true, preserveScroll: true });
    };

    const openMonitorModal = (item) => {
        setEditingItem(item);
        monitorForm.clearErrors();
        monitorForm.setData({
            result_category: item.result_category || 'kunjungan_rutin',
            po_status: item.po_status || 'prospek',
            estimated_value: item.estimated_value ? String(Math.round(item.estimated_value)) : '',
            actual_value: item.actual_value ? String(Math.round(item.actual_value)) : '',
            target_po_date: item.target_po_date || '',
            po_number: item.po_number || '',
            interested_products: item.interested_products || '',
            billing_amount: item.billing_amount ? String(Math.round(item.billing_amount)) : '',
            paid_amount: item.paid_amount ? String(Math.round(item.paid_amount)) : '',
            promise_pay_date: item.promise_pay_date || '',
            payment_status: item.payment_status || 'menunggu',
            follow_up_date: item.follow_up_date || '',
            follow_up_plan: item.follow_up_plan || '',
            follow_up_status: item.follow_up_status || 'terjadwal',
            monitoring_notes: item.monitoring_notes || '',
        });
    };

    const submitMonitorModal = (e) => {
        e.preventDefault();
        if (!editingItem) return;
        monitorForm.put(route('marketing.rekapan.update', editingItem.id), {
            preserveScroll: true,
            onSuccess: () => setEditingItem(null),
        });
    };

    const openEvalModal = (item) => {
        setEvalItem(item);
        evalForm.clearErrors();
        evalForm.setData({
            management_evaluation: item.management_evaluation || '',
        });
    };

    const submitEvalModal = (e) => {
        e.preventDefault();
        if (!evalItem) return;
        evalForm.put(route('marketing.rekapan.evaluation', evalItem.id), {
            preserveScroll: true,
            onSuccess: () => setEvalItem(null),
        });
    };

    const filteredPotensi = useMemo(() => {
        if (poFilter === 'all') return potensiItems;
        return potensiItems.filter((i) => i.po_status === poFilter);
    }, [potensiItems, poFilter]);

    const filteredPenagihan = useMemo(() => {
        if (payFilter === 'all') return penagihanItems;
        if (payFilter === 'lewat_janji') {
            return penagihanItems.filter((i) => !i.is_closed && (i.overdue_days > 0 || i.status_code === 'lewat_janji'));
        }
        return penagihanItems.filter((i) => i.payment_status === payFilter);
    }, [penagihanItems, payFilter]);

    const filteredRutin = useMemo(() => {
        if (rutinFilter === 'all') return rutinItems;
        if (rutinFilter === 'overdue') {
            return rutinItems.filter((i) => !i.is_closed && i.overdue_days > 0);
        }
        return rutinItems.filter((i) => i.follow_up_status === rutinFilter);
    }, [rutinItems, rutinFilter]);

    const allMonitoredItems = useMemo(() => {
        return [...potensiItems, ...penagihanItems, ...rutinItems].sort((a, b) =>
            String(b.visit_date || '').localeCompare(String(a.visit_date || ''))
        );
    }, [potensiItems, penagihanItems, rutinItems]);

    const exportQuery = useMemo(() => {
        const params = new URLSearchParams();
        if (searchText.trim()) params.set('search', searchText.trim());
        if (canViewAll && selectedSales) params.set('user_id', selectedSales);
        if (filterMonth) params.set('filter_month', filterMonth);
        if (dateRange.startDate) params.set('start_date', dateRange.startDate);
        if (dateRange.endDate) params.set('end_date', dateRange.endDate);
        return params.toString();
    }, [searchText, canViewAll, selectedSales, filterMonth, dateRange]);

    const pdfRoute = exportQuery
        ? `${route('marketing.rekapan.export.pdf')}?${exportQuery}`
        : route('marketing.rekapan.export.pdf');
    const excelRoute = exportQuery
        ? `${route('marketing.rekapan.export.excel')}?${exportQuery}`
        : route('marketing.rekapan.export.excel');

    const hasActiveFilter = Boolean(
        searchText.trim() || (canViewAll && selectedSales) || filterMonth || dateRange.startDate || dateRange.endDate
    );

    const tabs = [
        {
            key: 'dashboard',
            label: 'Dashboard & Agenda',
            icon: CalendarClock,
            count: (dashboard?.agenda_today_count || 0) + (dashboard?.agenda_overdue_count || 0),
        },
        {
            key: 'po',
            label: 'Monitoring PO',
            icon: TrendingUp,
            count: potensiItems.length,
        },
        {
            key: 'penagihan',
            label: 'Janji Bayar',
            icon: Wallet,
            count: penagihanItems.length,
        },
        {
            key: 'followup',
            label: 'Jadwal Follow Up',
            icon: CalendarCheck,
            count: rutinItems.length,
        },
        {
            key: 'evaluasi',
            label: 'Evaluasi Manajemen',
            icon: BarChart3,
            count: salesEvaluation.length,
        },
    ];

    const renderAgendaList = (items, emptyText, badgeTone = 'default') => {
        if (!items || items.length === 0) {
            return (
                <div className="px-4 py-6 text-center text-xs sm:text-sm text-slate-500">
                    {emptyText}
                </div>
            );
        }

        return (
            <div className="divide-y divide-slate-200">
                {items.map((item) => {
                    const detailLine =
                        item.result_category === 'potensi_penjualan'
                            ? `${item.interested_products || 'Potensi PO'} | Estimasi ${formatRp(item.estimated_value)}`
                            : item.result_category === 'penagihan'
                                ? `Tagihan ${formatRp(item.billing_amount)} | Terbayar ${formatRp(item.paid_amount)}`
                                : item.follow_up_plan || item.visit_result || 'Follow up kunjungan outlet';

                    return (
                        <div
                            key={item.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                        >
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-slate-900 break-words">
                                        {item.outlet_name}
                                    </span>
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${statusChipClass(item)}`}>
                                        {item.status_label}
                                    </span>
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                                        {categoryLabel(item.result_category)}
                                    </span>
                                    {badgeTone === 'overdue' && item.overdue_days > 0 && (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold tabular-nums">
                                            Lewat {item.overdue_days} hari
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-700 break-words">{detailLine}</p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-1">
                                        <UserIcon className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                        {item.user_name}
                                    </span>
                                    <span className="tabular-nums">
                                        Target: <strong className="text-slate-700">{formatIndonesianDate(item.due_date)}</strong>
                                    </span>
                                    {item.pic_name && <span>PIC: {item.pic_name}</span>}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => openMonitorModal(item)}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                                >
                                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                    Update Progres
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Rekapan Marketing</h2>}
        >
            <Head title="Rekapan Marketing" />

            <div className="pb-8 pt-0 space-y-5 min-w-0 max-w-full">
                {/* Header & Aksi Cepat */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                                Pusat Rekapan & Monitoring Sales
                            </h3>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                                Periode: {dashboard?.period_label || 'Bulan Ini'}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1">
                            Agenda hari ini, monitoring potensi PO, janji bayar penagihan, jadwal follow up, dan evaluasi manajemen.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                            href={route('marketing.index')}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors"
                        >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            Input Kunjungan
                        </Link>
                        <div className="flex-1 sm:flex-none">
                            <ExportDropdown
                                pdfRoute={pdfRoute}
                                excelRoute={excelRoute}
                                trigger={
                                    <button
                                        type="button"
                                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
                                    >
                                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        Unduh
                                    </button>
                                }
                            />
                        </div>
                    </div>
                </div>

                {/* Panel Filter */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters();
                            }}
                            className="relative flex-1 min-w-0"
                        >
                            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                            <input
                                type="text"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                placeholder="Cari outlet, PIC, produk, no. PO, atau nama sales..."
                                className="w-full min-h-[44px] pl-10 pr-24 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-blue-600"
                            />
                            <button
                                type="submit"
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 min-h-[34px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                                Cari
                            </button>
                        </form>

                        <button
                            type="button"
                            onClick={() => setShowMobileFilters((prev) => !prev)}
                            className="sm:hidden inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 cursor-pointer"
                        >
                            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                            Filter Periode & Sales
                        </button>
                    </div>

                    <div className={`${showMobileFilters ? 'grid' : 'hidden sm:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center`}>
                        <div className="lg:col-span-4 min-w-0">
                            <CustomDateRangePicker
                                value={dateRange}
                                onChange={(range) => {
                                    const nextRange = {
                                        startDate: range?.startDate || '',
                                        endDate: range?.endDate || '',
                                    };
                                    setDateRange(nextRange);
                                    setFilterMonth('');
                                    applyFilters({
                                        start_date: nextRange.startDate,
                                        end_date: nextRange.endDate,
                                        filter_month: '',
                                    });
                                }}
                                placeholder="Filter rentang tanggal..."
                                displayFormat="DD MMM YYYY"
                            />
                        </div>

                        <div className="lg:col-span-3 min-w-0">
                            <CustomMonthPicker
                                value={filterMonth}
                                onChange={(val) => {
                                    setFilterMonth(val);
                                    setDateRange({ startDate: '', endDate: '' });
                                    applyFilters({ filter_month: val, start_date: '', end_date: '' });
                                }}
                                placeholder="Filter bulan..."
                                ariaLabel="Filter Bulan Rekapan"
                            />
                        </div>

                        {canViewAll && (
                            <div className="lg:col-span-3 min-w-0">
                                <CustomSelect
                                    value={selectedSales}
                                    onChange={(val) => {
                                        setSelectedSales(val);
                                        applyFilters({ user_id: val });
                                    }}
                                    options={[
                                        { value: '', label: 'Semua Sales' },
                                        ...salesUsers.map((u) => ({ value: String(u.id), label: u.name })),
                                    ]}
                                />
                            </div>
                        )}

                        <div className={`${canViewAll ? 'lg:col-span-2' : 'lg:col-span-5'} flex justify-end`}>
                            {hasActiveFilter && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                    Reset Filter
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Tab Navigasi 5 Bagian Alur */}
                <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                    <div className="flex items-center overflow-x-auto hide-scrollbar sm:flex-wrap gap-1.5">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeTab === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                                        active
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'bg-white text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span>{tab.label}</span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                                            active ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* TAB 1: DASHBOARD OTOMATIS & AGENDA HARI INI */}
                {activeTab === 'dashboard' && (
                    <div className="space-y-5">
                        {/* 4 Kartu KPI Otomatis */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                        <CalendarClock className="w-5 h-5" aria-hidden="true" />
                                    </div>
                                    {(dashboard?.agenda_overdue_count || 0) > 0 && (
                                        <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold tabular-nums">
                                            {dashboard.agenda_overdue_count} Terlambat
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-3">
                                    Agenda Hari Ini
                                </p>
                                <div className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                                    {dashboard?.agenda_today_count || 0}
                                </div>
                                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                    {dashboard?.agenda_upcoming_count || 0} jadwal dalam 7 hari ke depan
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setActiveTab('po')}
                                className="text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-600 shadow-sm p-4 sm:p-5 transition-colors cursor-pointer"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                        <TrendingUp className="w-5 h-5" aria-hidden="true" />
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold tabular-nums">
                                        {dashboard?.potensi?.conversion_rate || 0}% PO
                                    </span>
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-3">
                                    Potensi Penjualan
                                </p>
                                <div className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums mt-0.5 truncate">
                                    {formatRp(dashboard?.potensi?.estimated_total || 0)}
                                </div>
                                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                    {dashboard?.potensi?.po_terbit || 0} PO terbit dari {dashboard?.potensi?.total || 0} prospek
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('penagihan')}
                                className="text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-600 shadow-sm p-4 sm:p-5 transition-colors cursor-pointer"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                        <Wallet className="w-5 h-5" aria-hidden="true" />
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold tabular-nums">
                                        {dashboard?.penagihan?.collection_rate || 0}% Bayar
                                    </span>
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-3">
                                    Monitoring Janji Bayar
                                </p>
                                <div className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums mt-0.5 truncate">
                                    {formatRp(dashboard?.penagihan?.billing_total || 0)}
                                </div>
                                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                    Terbayar {formatRp(dashboard?.penagihan?.paid_total || 0)} ({dashboard?.penagihan?.overdue || 0} lewat janji)
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveTab('followup')}
                                className="text-left bg-white rounded-2xl border border-slate-200 hover:border-blue-600 shadow-sm p-4 sm:p-5 transition-colors cursor-pointer"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                        <CalendarCheck className="w-5 h-5" aria-hidden="true" />
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold tabular-nums">
                                        {dashboard?.rutin?.completion_rate || 0}% Selesai
                                    </span>
                                </div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-3">
                                    Jadwal Follow Up
                                </p>
                                <div className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                                    {dashboard?.rutin?.scheduled || 0}
                                    <span className="text-sm font-medium text-slate-500 ml-1">Aktif</span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                                    {dashboard?.rutin?.done || 0} selesai dari {dashboard?.rutin?.total || 0} kunjungan rutin
                                </p>
                            </button>
                        </div>

                        {/* Ringkasan Konversi 3 Jalur Hasil */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
                            <h4 className="text-sm font-bold text-slate-900 mb-3.5">
                                Progres Otomatis 3 Jalur Hasil Kunjungan
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {[
                                    {
                                        title: 'Potensi Penjualan: Monitoring PO',
                                        pct: dashboard?.potensi?.conversion_rate || 0,
                                        meta: `${dashboard?.potensi?.po_terbit || 0} PO terbit / ${dashboard?.potensi?.active || 0} berjalan`,
                                        value: `PO Aktual: ${formatRp(dashboard?.potensi?.actual_po_total || 0)}`,
                                    },
                                    {
                                        title: 'Penagihan: Monitoring Janji Bayar',
                                        pct: dashboard?.penagihan?.collection_rate || 0,
                                        meta: `${dashboard?.penagihan?.lunas || 0} lunas / ${dashboard?.penagihan?.waiting || 0} menunggu`,
                                        value: `Terbayar: ${formatRp(dashboard?.penagihan?.paid_total || 0)}`,
                                    },
                                    {
                                        title: 'Kunjungan Rutin: Jadwal Follow Up',
                                        pct: dashboard?.rutin?.completion_rate || 0,
                                        meta: `${dashboard?.rutin?.done || 0} selesai / ${dashboard?.rutin?.overdue || 0} terlambat`,
                                        value: `Total Kunjungan Periode: ${dashboard?.total_visits || 0}`,
                                    },
                                ].map((track) => (
                                    <div key={track.title} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-slate-800">{track.title}</span>
                                            <span className="text-xs font-bold text-slate-900 tabular-nums">{track.pct}%</span>
                                        </div>
                                        <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                                style={{ width: `${Math.min(100, track.pct)}%` }}
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 tabular-nums">
                                            <span>{track.meta}</span>
                                            <span className="font-semibold text-slate-800">{track.value}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Panel Agenda Hari Ini & Prioritas */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                                        <h4 className="text-sm font-bold text-slate-900">
                                            Lewat Jadwal / Perlu Tindak Lanjut
                                        </h4>
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-xs font-bold tabular-nums">
                                        {agenda.overdue?.length || 0}
                                    </span>
                                </div>
                                {renderAgendaList(
                                    agenda.overdue,
                                    'Tidak ada agenda yang terlambat. Semua jadwal terkendali.',
                                    'overdue'
                                )}
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                        <h4 className="text-sm font-bold text-slate-900">
                                            Agenda Hari Ini ({formatIndonesianDate(dashboard?.today)})
                                        </h4>
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums">
                                        {agenda.today?.length || 0}
                                    </span>
                                </div>
                                {renderAgendaList(
                                    agenda.today,
                                    'Belum ada target PO, janji bayar, atau follow up yang jatuh hari ini.'
                                )}
                            </div>
                        </div>

                        {/* Jadwal 7 Hari Ke Depan */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                <h4 className="text-sm font-bold text-slate-900">
                                    Agenda 7 Hari Ke Depan
                                </h4>
                                <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                    {agenda.upcoming?.length || 0} Agenda
                                </span>
                            </div>
                            {renderAgendaList(
                                agenda.upcoming,
                                'Belum ada jadwal dalam 7 hari ke depan.'
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: MONITORING PO */}
                {activeTab === 'po' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h4 className="text-base font-bold text-slate-900">
                                    Potensi Penjualan: Monitoring Sampai PO
                                </h4>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                    Total Estimasi: {formatRp(dashboard?.potensi?.estimated_total || 0)} | PO Aktual: {formatRp(dashboard?.potensi?.actual_po_total || 0)}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    { key: 'all', label: 'Semua' },
                                    { key: 'prospek', label: 'Prospek' },
                                    { key: 'penawaran', label: 'Penawaran' },
                                    { key: 'negosiasi', label: 'Negosiasi' },
                                    { key: 'po_terbit', label: 'PO Terbit' },
                                    { key: 'batal', label: 'Batal' },
                                ].map((f) => (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setPoFilter(f.key)}
                                        className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                            poFilter === f.key
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 sm:p-0">
                            <table className="block md:table w-full text-sm text-left">
                                <thead className="hidden md:table-header-group bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">Outlet & Sales</th>
                                        <th className="px-4 py-3">Produk & Catatan</th>
                                        <th className="px-4 py-3 text-right">Estimasi / Aktual PO</th>
                                        <th className="px-4 py-3">Target PO & No. PO</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="block md:table-row-group divide-y divide-transparent md:divide-slate-200">
                                    {filteredPotensi.length > 0 ? (
                                        filteredPotensi.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="block md:table-row mb-3 md:mb-0 bg-white border border-slate-200 md:border-0 rounded-2xl md:rounded-none p-4 md:p-0 hover:bg-slate-50"
                                            >
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                    <div className="font-bold text-slate-900">{item.outlet_name}</div>
                                                    <div className="text-xs text-slate-500 mt-0.5">
                                                        {item.user_name} · {formatIndonesianDate(item.visit_date)}
                                                    </div>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                    <div className="text-xs sm:text-sm font-medium text-slate-800 break-words">
                                                        {item.interested_products || '-'}
                                                    </div>
                                                    <div className="text-xs text-slate-500 line-clamp-2 break-words mt-0.5">
                                                        {item.monitoring_notes || item.visit_result || '-'}
                                                    </div>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 md:text-right tabular-nums">
                                                    <div className="text-xs text-slate-500">
                                                        Est: <span className="font-semibold text-slate-800">{formatRp(item.estimated_value)}</span>
                                                    </div>
                                                    {item.actual_value > 0 && (
                                                        <div className="text-xs font-bold text-emerald-700 mt-0.5">
                                                            PO: {formatRp(item.actual_value)}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 tabular-nums">
                                                    <div className="text-xs font-semibold text-slate-800">
                                                        {item.target_po_date ? formatIndonesianDate(item.target_po_date) : 'Belum ditentukan'}
                                                    </div>
                                                    {item.po_number && (
                                                        <div className="text-xs text-slate-600 mt-0.5">No. PO: {item.po_number}</div>
                                                    )}
                                                    {item.overdue_days > 0 && !item.is_closed && (
                                                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                                                            Lewat {item.overdue_days} hari
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 md:text-center">
                                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${statusChipClass(item)}`}>
                                                        {item.status_label}
                                                    </span>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 pt-2.5 pb-0 md:py-3 md:text-right">
                                                    <div className="flex flex-wrap md:flex-nowrap md:justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openMonitorModal(item)}
                                                            className="flex-1 md:flex-none min-h-[40px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                                                        >
                                                            Update PO
                                                        </button>
                                                        {canEvaluate && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEvalModal(item)}
                                                                className="flex-1 md:flex-none min-h-[40px] px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                                            >
                                                                Evaluasi
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr className="block md:table-row">
                                            <td colSpan="6" className="block md:table-cell px-4 py-10 text-center text-slate-500 text-sm">
                                                Belum ada data potensi penjualan pada filter ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 3: MONITORING JANJI BAYAR */}
                {activeTab === 'penagihan' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h4 className="text-base font-bold text-slate-900">
                                    Penagihan: Monitoring Janji Bayar
                                </h4>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                    Total Tagihan: {formatRp(dashboard?.penagihan?.billing_total || 0)} | Terbayar: {formatRp(dashboard?.penagihan?.paid_total || 0)}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    { key: 'all', label: 'Semua' },
                                    { key: 'menunggu', label: 'Menunggu Bayar' },
                                    { key: 'sebagian', label: 'Bayar Sebagian' },
                                    { key: 'lewat_janji', label: 'Lewat Janji' },
                                    { key: 'lunas', label: 'Lunas' },
                                ].map((f) => (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setPayFilter(f.key)}
                                        className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                            payFilter === f.key
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 sm:p-0">
                            <table className="block md:table w-full text-sm text-left">
                                <thead className="hidden md:table-header-group bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">Outlet & Sales</th>
                                        <th className="px-4 py-3 text-right">Tagihan / Terbayar</th>
                                        <th className="px-4 py-3">Tanggal Janji Bayar</th>
                                        <th className="px-4 py-3">Catatan Penagihan</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="block md:table-row-group divide-y divide-transparent md:divide-slate-200">
                                    {filteredPenagihan.length > 0 ? (
                                        filteredPenagihan.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="block md:table-row mb-3 md:mb-0 bg-white border border-slate-200 md:border-0 rounded-2xl md:rounded-none p-4 md:p-0 hover:bg-slate-50"
                                            >
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                    <div className="font-bold text-slate-900">{item.outlet_name}</div>
                                                    <div className="text-xs text-slate-500 mt-0.5">
                                                        {item.user_name} · Tgl Tagih {formatIndonesianDate(item.visit_date)}
                                                    </div>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 md:text-right tabular-nums">
                                                    <div className="text-xs font-bold text-slate-900">
                                                        Tagihan: {formatRp(item.billing_amount)}
                                                    </div>
                                                    <div className="text-xs font-semibold text-emerald-700 mt-0.5">
                                                        Terbayar: {formatRp(item.paid_amount)}
                                                    </div>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 tabular-nums">
                                                    <div className="text-xs font-semibold text-slate-800">
                                                        {item.promise_pay_date ? formatIndonesianDate(item.promise_pay_date) : 'Belum diisi'}
                                                    </div>
                                                    {item.overdue_days > 0 && !item.is_closed && (
                                                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                                                            Lewat {item.overdue_days} hari
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                    <p className="text-xs text-slate-700 line-clamp-2 break-words">
                                                        {item.monitoring_notes || item.visit_result || '-'}
                                                    </p>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 md:text-center">
                                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${statusChipClass(item)}`}>
                                                        {item.status_label}
                                                    </span>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 pt-2.5 pb-0 md:py-3 md:text-right">
                                                    <div className="flex flex-wrap md:flex-nowrap md:justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openMonitorModal(item)}
                                                            className="flex-1 md:flex-none min-h-[40px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                                                        >
                                                            Update Bayar
                                                        </button>
                                                        {canEvaluate && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEvalModal(item)}
                                                                className="flex-1 md:flex-none min-h-[40px] px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                                            >
                                                                Evaluasi
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr className="block md:table-row">
                                            <td colSpan="6" className="block md:table-cell px-4 py-10 text-center text-slate-500 text-sm">
                                                Belum ada data penagihan pada filter ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 4: JADWAL FOLLOW UP */}
                {activeTab === 'followup' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h4 className="text-base font-bold text-slate-900">
                                    Kunjungan Rutin: Jadwal Follow Up
                                </h4>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                    Aktif: {dashboard?.rutin?.scheduled || 0} | Selesai: {dashboard?.rutin?.done || 0} | Terlambat: {dashboard?.rutin?.overdue || 0}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    { key: 'all', label: 'Semua' },
                                    { key: 'terjadwal', label: 'Terjadwal' },
                                    { key: 'overdue', label: 'Jatuh Tempo' },
                                    { key: 'jadwal_ulang', label: 'Dijadwal Ulang' },
                                    { key: 'selesai', label: 'Selesai' },
                                ].map((f) => (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setRutinFilter(f.key)}
                                        className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                            rutinFilter === f.key
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="p-4 sm:p-0">
                            <table className="block md:table w-full text-sm text-left">
                                <thead className="hidden md:table-header-group bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3">Outlet & Sales</th>
                                        <th className="px-4 py-3">Jadwal Follow Up</th>
                                        <th className="px-4 py-3">Rencana & Hasil</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="block md:table-row-group divide-y divide-transparent md:divide-slate-200">
                                    {filteredRutin.length > 0 ? (
                                        filteredRutin.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="block md:table-row mb-3 md:mb-0 bg-white border border-slate-200 md:border-0 rounded-2xl md:rounded-none p-4 md:p-0 hover:bg-slate-50"
                                            >
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                    <div className="font-bold text-slate-900">{item.outlet_name}</div>
                                                    <div className="text-xs text-slate-500 mt-0.5">
                                                        {item.user_name} · Kunjungan {formatIndonesianDate(item.visit_date)}
                                                    </div>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 tabular-nums">
                                                    <div className="text-xs font-semibold text-slate-800">
                                                        {item.follow_up_date ? formatIndonesianDate(item.follow_up_date) : 'Belum dijadwalkan'}
                                                    </div>
                                                    {item.overdue_days > 0 && !item.is_closed && (
                                                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                                                            Lewat {item.overdue_days} hari
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                    <div className="text-xs font-semibold text-slate-800 break-words">
                                                        {item.follow_up_plan || '-'}
                                                    </div>
                                                    <div className="text-xs text-slate-500 line-clamp-2 break-words mt-0.5">
                                                        {item.monitoring_notes || item.visit_result || '-'}
                                                    </div>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 md:text-center">
                                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${statusChipClass(item)}`}>
                                                        {item.status_label}
                                                    </span>
                                                </td>
                                                <td className="block md:table-cell px-0 md:px-4 pt-2.5 pb-0 md:py-3 md:text-right">
                                                    <div className="flex flex-wrap md:flex-nowrap md:justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openMonitorModal(item)}
                                                            className="flex-1 md:flex-none min-h-[40px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                                                        >
                                                            Update Follow Up
                                                        </button>
                                                        {canEvaluate && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEvalModal(item)}
                                                                className="flex-1 md:flex-none min-h-[40px] px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                                            >
                                                                Evaluasi
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr className="block md:table-row">
                                            <td colSpan="5" className="block md:table-cell px-4 py-10 text-center text-slate-500 text-sm">
                                                Belum ada data kunjungan rutin pada filter ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 5: EVALUASI MANAJEMEN */}
                {activeTab === 'evaluasi' && (
                    <div className="space-y-5">
                        {/* Tabel Performa Per Sales */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50">
                                <h4 className="text-base font-bold text-slate-900">
                                    Evaluasi Kinerja per Sales
                                </h4>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    Ringkasan otomatis konversi PO, realisasi janji bayar, dan kepatuhan jadwal follow up.
                                </p>
                            </div>

                            <div className="p-4 sm:p-0 overflow-x-auto">
                                <table className="block md:table w-full text-sm text-left">
                                    <thead className="hidden md:table-header-group bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                                        <tr>
                                            <th className="px-4 py-3">Nama Sales</th>
                                            <th className="px-4 py-3 text-center">Total Kunjungan</th>
                                            <th className="px-4 py-3">Konversi PO</th>
                                            <th className="px-4 py-3">Realisasi Janji Bayar</th>
                                            <th className="px-4 py-3">Kepatuhan Follow Up</th>
                                        </tr>
                                    </thead>
                                    <tbody className="block md:table-row-group divide-y divide-transparent md:divide-slate-200">
                                        {salesEvaluation.length > 0 ? (
                                            salesEvaluation.map((row) => (
                                                <tr
                                                    key={row.user_id}
                                                    className="block md:table-row mb-3 md:mb-0 bg-white border border-slate-200 md:border-0 rounded-2xl md:rounded-none p-4 md:p-0 hover:bg-slate-50"
                                                >
                                                    <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3">
                                                        <div className="font-bold text-slate-900">{row.name}</div>
                                                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                                            Catatan evaluasi: {row.evaluated_notes_count}
                                                        </div>
                                                    </td>
                                                    <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 md:text-center tabular-nums">
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
                                                            {row.total_visits} Kunjungan
                                                        </span>
                                                    </td>
                                                    <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 tabular-nums">
                                                        <div className="text-xs font-bold text-slate-900">
                                                            {row.po_terbit} / {row.potensi_total} PO ({row.po_rate}%)
                                                        </div>
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            PO Aktual: {formatRp(row.actual_po_total)}
                                                        </div>
                                                    </td>
                                                    <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 tabular-nums">
                                                        <div className="text-xs font-bold text-slate-900">
                                                            {row.penagihan_lunas} / {row.penagihan_total} Lunas ({row.pay_rate}%)
                                                        </div>
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            Terbayar: {formatRp(row.paid_total)}
                                                            {row.penagihan_overdue > 0 && (
                                                                <span className="ml-1.5 text-red-700 font-bold">
                                                                    ({row.penagihan_overdue} lewat janji)
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="block md:table-cell px-0 md:px-4 py-1.5 md:py-3 tabular-nums">
                                                        <div className="text-xs font-bold text-slate-900">
                                                            {row.follow_up_done} / {row.rutin_total} Selesai ({row.followup_rate}%)
                                                        </div>
                                                        {row.follow_up_overdue > 0 && (
                                                            <div className="text-xs text-red-700 font-semibold mt-0.5">
                                                                {row.follow_up_overdue} follow up terlambat
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr className="block md:table-row">
                                                <td colSpan="5" className="block md:table-cell px-4 py-10 text-center text-slate-500 text-sm">
                                                    Belum ada data kinerja sales pada periode ini.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Daftar Catatan Evaluasi Per Kunjungan */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                <div>
                                    <h4 className="text-base font-bold text-slate-900">
                                        Catatan Evaluasi & Arahan Manajemen
                                    </h4>
                                    <p className="text-xs text-slate-600 mt-0.5">
                                        {canEvaluate
                                            ? 'Berikan catatan evaluasi atau arahan langsung pada setiap hasil kunjungan.'
                                            : 'Arahan dan evaluasi manajemen atas kunjungan Anda tampil di sini.'}
                                    </p>
                                </div>
                            </div>

                            <div className="divide-y divide-slate-200">
                                {allMonitoredItems.length > 0 ? (
                                    allMonitoredItems.map((item) => (
                                        <div
                                            key={item.id}
                                            className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50"
                                        >
                                            <div className="min-w-0 flex-1 space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-bold text-sm text-slate-900">{item.outlet_name}</span>
                                                    <span className="text-xs text-slate-500">
                                                        {item.user_name} · {formatIndonesianDate(item.visit_date)}
                                                    </span>
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${statusChipClass(item)}`}>
                                                        {item.status_label}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-600 break-words">
                                                    Progres Sales: {item.monitoring_notes || item.follow_up_plan || item.visit_result || '-'}
                                                </p>
                                                {item.management_evaluation ? (
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
                                                        <div className="font-bold text-slate-900 mb-0.5">
                                                            Evaluasi Manajemen {item.evaluator_name ? `(${item.evaluator_name})` : ''}
                                                        </div>
                                                        <p className="whitespace-pre-line break-words">{item.management_evaluation}</p>
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-slate-400">Belum ada catatan evaluasi manajemen.</p>
                                                )}
                                            </div>

                                            {canEvaluate && (
                                                <button
                                                    type="button"
                                                    onClick={() => openEvalModal(item)}
                                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                                                >
                                                    <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                                                    {item.management_evaluation ? 'Ubah Evaluasi' : 'Beri Evaluasi'}
                                                </button>
                                            )}
                                        </div>
                                    ))
                                ) : (
                                    <div className="px-4 py-10 text-center text-slate-500 text-sm">
                                        Belum ada kunjungan untuk dievaluasi pada periode ini.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* MODAL UPDATE PROGRES MONITORING */}
            <Modal show={editingItem !== null} onClose={() => setEditingItem(null)} maxWidth="xl">
                {editingItem && (
                    <form onSubmit={submitMonitorModal}>
                        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 rounded-t-2xl flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                    Update Monitoring Kunjungan
                                </h3>
                                <p className="text-xs text-slate-600 truncate mt-0.5">
                                    {editingItem.outlet_name} · {editingItem.user_name} ({formatIndonesianDate(editingItem.visit_date)})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingItem(null)}
                                aria-label="Tutup modal"
                                className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            <div>
                                <InputLabel value="Jenis Hasil Kunjungan" className="text-xs font-bold text-slate-700 mb-1.5" />
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {[
                                        { value: 'potensi_penjualan', label: 'Potensi Penjualan' },
                                        { value: 'penagihan', label: 'Penagihan' },
                                        { value: 'kunjungan_rutin', label: 'Kunjungan Rutin' },
                                    ].map((opt) => {
                                        const active = monitorForm.data.result_category === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => monitorForm.setData('result_category', opt.value)}
                                                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                                    active
                                                        ? 'bg-blue-600 text-white border-blue-600'
                                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                                }`}
                                            >
                                                {opt.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {monitorForm.data.result_category === 'potensi_penjualan' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <InputLabel value="Tahap Monitoring PO" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CustomSelect
                                            value={monitorForm.data.po_status}
                                            onChange={(val) => monitorForm.setData('po_status', val)}
                                            options={[
                                                { value: 'prospek', label: 'Prospek' },
                                                { value: 'penawaran', label: 'Penawaran' },
                                                { value: 'negosiasi', label: 'Negosiasi' },
                                                { value: 'po_terbit', label: 'PO Terbit' },
                                                { value: 'batal', label: 'Batal' },
                                            ]}
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Target Tanggal PO" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CustomDatePicker
                                            value={monitorForm.data.target_po_date}
                                            onChange={(val) => monitorForm.setData('target_po_date', val)}
                                            ariaLabel="Target Tanggal PO"
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Estimasi Nilai (Rp)" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CurrencyInput
                                            value={monitorForm.data.estimated_value}
                                            onChange={(val) => monitorForm.setData('estimated_value', val)}
                                            className="min-h-[44px] rounded-xl text-sm tabular-nums"
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Nilai PO Aktual (Rp)" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CurrencyInput
                                            value={monitorForm.data.actual_value}
                                            onChange={(val) => monitorForm.setData('actual_value', val)}
                                            className="min-h-[44px] rounded-xl text-sm tabular-nums"
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Nomor PO (Jika Sudah Terbit)" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <TextInput
                                            value={monitorForm.data.po_number}
                                            onChange={(e) => monitorForm.setData('po_number', e.target.value)}
                                            className="w-full min-h-[44px] text-sm"
                                            placeholder="Mis. PO-2026/001"
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Produk Diminati" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <TextInput
                                            value={monitorForm.data.interested_products}
                                            onChange={(e) => monitorForm.setData('interested_products', e.target.value)}
                                            className="w-full min-h-[44px] text-sm"
                                            placeholder="Nama produk / alkes"
                                        />
                                    </div>
                                </div>
                            )}

                            {monitorForm.data.result_category === 'penagihan' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <InputLabel value="Status Janji Bayar" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CustomSelect
                                            value={monitorForm.data.payment_status}
                                            onChange={(val) => monitorForm.setData('payment_status', val)}
                                            options={[
                                                { value: 'menunggu', label: 'Menunggu Bayar' },
                                                { value: 'sebagian', label: 'Bayar Sebagian' },
                                                { value: 'lewat_janji', label: 'Lewat Janji' },
                                                { value: 'lunas', label: 'Lunas' },
                                            ]}
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Tanggal Janji Bayar" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CustomDatePicker
                                            value={monitorForm.data.promise_pay_date}
                                            onChange={(val) => monitorForm.setData('promise_pay_date', val)}
                                            ariaLabel="Tanggal Janji Bayar"
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Nominal Tagihan (Rp)" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CurrencyInput
                                            value={monitorForm.data.billing_amount}
                                            onChange={(val) => monitorForm.setData('billing_amount', val)}
                                            className="min-h-[44px] rounded-xl text-sm tabular-nums"
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Nominal Terbayar (Rp)" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CurrencyInput
                                            value={monitorForm.data.paid_amount}
                                            onChange={(val) => monitorForm.setData('paid_amount', val)}
                                            className="min-h-[44px] rounded-xl text-sm tabular-nums"
                                        />
                                    </div>
                                </div>
                            )}

                            {monitorForm.data.result_category === 'kunjungan_rutin' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <InputLabel value="Status Follow Up" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CustomSelect
                                            value={monitorForm.data.follow_up_status}
                                            onChange={(val) => monitorForm.setData('follow_up_status', val)}
                                            options={[
                                                { value: 'terjadwal', label: 'Terjadwal' },
                                                { value: 'jadwal_ulang', label: 'Dijadwal Ulang' },
                                                { value: 'selesai', label: 'Selesai' },
                                            ]}
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Jadwal Follow Up" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <CustomDatePicker
                                            value={monitorForm.data.follow_up_date}
                                            onChange={(val) => monitorForm.setData('follow_up_date', val)}
                                            ariaLabel="Jadwal Follow Up"
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <InputLabel value="Rencana Follow Up" className="text-xs font-semibold text-slate-700 mb-1" />
                                        <TextInput
                                            value={monitorForm.data.follow_up_plan}
                                            onChange={(e) => monitorForm.setData('follow_up_plan', e.target.value)}
                                            className="w-full min-h-[44px] text-sm"
                                            placeholder="Rencana kunjungan atau penawaran berikutnya"
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <InputLabel value="Catatan Progres Terbaru" className="text-xs font-semibold text-slate-700 mb-1" />
                                <textarea
                                    rows="3"
                                    value={monitorForm.data.monitoring_notes}
                                    onChange={(e) => monitorForm.setData('monitoring_notes', e.target.value)}
                                    placeholder="Tuliskan perkembangan terbaru proses PO, konfirmasi pembayaran, atau hasil follow up..."
                                    className="block w-full rounded-xl border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                                />
                                <InputError message={monitorForm.errors.monitoring_notes} className="mt-1" />
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                            <SecondaryButton
                                type="button"
                                onClick={() => setEditingItem(null)}
                                className="w-full sm:w-auto justify-center min-h-[44px]"
                            >
                                Batal
                            </SecondaryButton>
                            <PrimaryButton
                                disabled={monitorForm.processing}
                                className="w-full sm:w-auto justify-center min-h-[44px]"
                            >
                                {monitorForm.processing ? 'Menyimpan...' : 'Simpan Progres'}
                            </PrimaryButton>
                        </div>
                    </form>
                )}
            </Modal>

            {/* MODAL EVALUASI MANAJEMEN */}
            <Modal show={evalItem !== null} onClose={() => setEvalItem(null)} maxWidth="lg">
                {evalItem && (
                    <form onSubmit={submitEvalModal}>
                        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 rounded-t-2xl flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                    Evaluasi Manajemen
                                </h3>
                                <p className="text-xs text-slate-600 truncate mt-0.5">
                                    {evalItem.outlet_name} · {evalItem.user_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEvalItem(null)}
                                aria-label="Tutup modal evaluasi"
                                className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
                                <div className="font-bold text-slate-900">
                                    {categoryLabel(evalItem.result_category)} ({evalItem.status_label})
                                </div>
                                <p className="text-slate-600">
                                    Laporan Sales: {evalItem.monitoring_notes || evalItem.visit_result || '-'}
                                </p>
                            </div>

                            <div>
                                <InputLabel value="Catatan Evaluasi & Arahan Manajemen" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                <textarea
                                    rows="4"
                                    value={evalForm.data.management_evaluation}
                                    onChange={(e) => evalForm.setData('management_evaluation', e.target.value)}
                                    placeholder="Tuliskan evaluasi, koreksi target, atau arahan tindak lanjut untuk sales..."
                                    className="block w-full rounded-xl border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-blue-600"
                                />
                                <InputError message={evalForm.errors.management_evaluation} className="mt-1" />
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                            <SecondaryButton
                                type="button"
                                onClick={() => setEvalItem(null)}
                                className="w-full sm:w-auto justify-center min-h-[44px]"
                            >
                                Batal
                            </SecondaryButton>
                            <PrimaryButton
                                disabled={evalForm.processing}
                                className="w-full sm:w-auto justify-center min-h-[44px]"
                            >
                                {evalForm.processing ? 'Menyimpan...' : 'Simpan Evaluasi'}
                            </PrimaryButton>
                        </div>
                    </form>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}

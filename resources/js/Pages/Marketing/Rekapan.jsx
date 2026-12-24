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
import OutletSuggestInput from '@/Components/OutletSuggestInput';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import DashboardIndividuView from './Partials/DashboardIndividuView';
import DashboardTimView from './Partials/DashboardTimView';
import RencanaKunjunganSection from './Partials/RencanaKunjunganSection';
import { formatIndonesianDate } from '@/Utils/indonesianCalendar';
import Swal from 'sweetalert2';
import {
    BarChart3,
    Calendar,
    CalendarCheck,
    ChevronLeft,
    Download,
    Home,
    LayoutDashboard,
    MapPin,
    MessageSquareText,
    Plane,
    Plus,
    RotateCcw,
    Search,
    SlidersHorizontal,
    TrendingUp,
    Users,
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

const getInitials = (name) => {
    const parts = String(name || 'S').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || 'S').slice(0, 2).toUpperCase();
};

export default function Rekapan({
    auth,
    dashboard,
    individu,
    team,
    trend7Days = [],
    agenda = { overdue: [], today: [], upcoming: [] },
    visitPlans = [],
    todayPlans = [],
    planDate,
    ucRequests = [],
    managementNotes = [],
    outlets = [],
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

    const [activeTab, setActiveTab] = useState('dasbor');
    const [rencanaSubTab, setRencanaSubTab] = useState('rencana');
    const [dashboardMode, setDashboardMode] = useState(
        canViewAll && !filters.user_id ? 'tim' : 'individu'
    );
    const [showMobileFilters, setShowMobileFilters] = useState(false);

    const goToTab = (tab, sub = 'rencana') => {
        setActiveTab(tab);
        if (tab === 'rencana') {
            setRencanaSubTab(sub);
        }
    };

    const handleMonthFilterChange = (val) => {
        setFilterMonth(val);
        setDateRange({ startDate: '', endDate: '' });
        applyFilters({ filter_month: val, start_date: '', end_date: '' });
    };

    const [searchText, setSearchText] = useState(filters.search || '');
    const [selectedSales, setSelectedSales] = useState(filters.user_id || '');
    const [periodMode, setPeriodMode] = useState(filters.period_mode || 'bulanan');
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
    const [showPlanModal, setShowPlanModal] = useState(false);

    const planForm = useForm({
        user_id: canViewAll ? (filters.user_id || String(auth.user.id)) : String(auth.user.id),
        outlet_id: '',
        outlet_name: '',
        city: '',
        plan_date: planDate || dashboard?.today || '',
        plan_time: '09:00',
        purpose: '',
    });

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
                timer: 1500,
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
            period_mode: overrides.period_mode !== undefined ? overrides.period_mode : periodMode,
            filter_month: overrides.filter_month !== undefined ? overrides.filter_month : filterMonth,
            start_date: overrides.start_date !== undefined ? overrides.start_date : dateRange.startDate,
            end_date: overrides.end_date !== undefined ? overrides.end_date : dateRange.endDate,
            plan_date: overrides.plan_date !== undefined ? overrides.plan_date : planDate,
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
        setPeriodMode('bulanan');
        setFilterMonth('');
        setDateRange({ startDate: '', endDate: '' });
        if (canViewAll) setDashboardMode('tim');
        router.get(route('marketing.rekapan.index'), {}, { preserveState: true, preserveScroll: true });
    };

    const handleChangePeriodMode = (mode) => {
        setPeriodMode(mode);
        setFilterMonth('');
        setDateRange({ startDate: '', endDate: '' });
        applyFilters({ period_mode: mode, filter_month: '', start_date: '', end_date: '' });
    };

    const handleSelectSalesForIndividu = (userId) => {
        const uidStr = String(userId);
        setSelectedSales(uidStr);
        setDashboardMode('individu');
        setActiveTab('dasbor');
        applyFilters({ user_id: uidStr });
    };

    const handleChangePlanDate = (nextDate) => {
        applyFilters({ plan_date: nextDate });
    };

    const openAddPlanModal = () => {
        planForm.clearErrors();
        planForm.setData({
            user_id: canViewAll ? (selectedSales || String(auth.user.id)) : String(auth.user.id),
            outlet_id: '',
            outlet_name: '',
            city: '',
            plan_date: planDate || dashboard?.today || '',
            plan_time: '09:00',
            purpose: '',
        });
        setShowPlanModal(true);
    };

    const submitPlanModal = (e) => {
        e.preventDefault();
        planForm.post(route('marketing.rekapan.plans.store'), {
            preserveScroll: true,
            onSuccess: () => setShowPlanModal(false),
        });
    };

    const handleTogglePlan = (plan) => {
        router.patch(route('marketing.rekapan.plans.toggle', plan.id), {}, { preserveScroll: true });
    };

    const handleDeletePlan = (plan) => {
        Swal.fire({
            title: 'Hapus Rencana Kunjungan?',
            text: `Rencana kunjungan ke ${plan.outlet_name} akan dihapus.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((res) => {
            if (res.isConfirmed) {
                router.delete(route('marketing.rekapan.plans.destroy', plan.id), { preserveScroll: true });
            }
        });
    };

    const handleAddManagementNote = (noteText, onDone) => {
        router.post(
            route('marketing.rekapan.notes.store'),
            {
                note: noteText,
                period_month: dashboard?.selected_month || '',
            },
            {
                preserveScroll: true,
                onSuccess: () => onDone?.(),
            }
        );
    };

    const handleToggleManagementNote = (note) => {
        router.patch(route('marketing.rekapan.notes.toggle', note.id), {}, { preserveScroll: true });
    };

    const handleDeleteManagementNote = (note) => {
        router.delete(route('marketing.rekapan.notes.destroy', note.id), { preserveScroll: true });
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
        { key: 'dasbor', label: 'Dasbor', icon: LayoutDashboard },
        { key: 'rencana', label: 'Rencana Kunjungan', icon: Calendar, count: visitPlans.length },
        { key: 'po', label: 'Monitoring PO', icon: TrendingUp, count: potensiItems.length },
        { key: 'penagihan', label: 'Janji Bayar', icon: Wallet, count: penagihanItems.length },
        { key: 'followup', label: 'Follow Up', icon: CalendarCheck, count: rutinItems.length },
        { key: 'evaluasi', label: 'Evaluasi', icon: BarChart3, count: salesEvaluation.length },
    ];

    const isTeamView = canViewAll && dashboardMode === 'tim';
    const isActivityTab = activeTab === 'po' || activeTab === 'penagihan' || activeTab === 'followup';
    const showFilterBarOnMobile = isTeamView || isActivityTab || activeTab === 'evaluasi';

    const mobileNavItems = [
        {
            key: 'dasbor',
            label: 'Dasbor',
            icon: Home,
            active: activeTab === 'dasbor',
            onClick: () => goToTab('dasbor'),
        },
        {
            key: 'rencana',
            label: 'Rencana Kunjungan',
            icon: Calendar,
            active: activeTab === 'rencana' && rencanaSubTab !== 'luar_kota',
            onClick: () => goToTab('rencana', 'rencana'),
        },
        {
            key: 'aktivitas',
            label: 'Kunjungan & Aktivitas',
            icon: MapPin,
            active: isActivityTab,
            onClick: () => goToTab('po'),
        },
        {
            key: 'luar_kota',
            label: 'Perjalanan Luar Kota',
            icon: Plane,
            active: activeTab === 'rencana' && rencanaSubTab === 'luar_kota',
            onClick: () => goToTab('rencana', 'luar_kota'),
        },
        {
            key: 'laporan',
            label: 'Laporan',
            icon: BarChart3,
            active: activeTab === 'evaluasi',
            onClick: () => goToTab('evaluasi'),
        },
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Rekapan Marketing</h2>}
        >
            <Head title="Rekapan Marketing" />

            <div className="pb-8 pt-0 space-y-3.5 md:space-y-5 min-w-0 max-w-full">
                {/* ================================================================= */}
                {/* HEADER & NAVIGASI MOBILE (< md): RINGKAS & MUDAH                  */}
                {/* ================================================================= */}
                <div className="md:hidden space-y-3">
                    {activeTab === 'rencana' ? (
                        <div className="rounded-2xl bg-[#0D281D] text-white px-3.5 py-3 shadow-sm border border-[#143D2C] flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => goToTab('dasbor')}
                                aria-label="Kembali ke Dasbor"
                                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <div className="min-w-0 flex-1">
                                <h3 className="text-base font-bold text-white truncate">
                                    Rencana & Perjalanan Kerja
                                </h3>
                                <p className="text-[11px] text-[#D4ECDC] truncate">
                                    {individu?.name || auth.user?.name}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white">
                            {/* Profil Sales + Kotak Wilayah Kerja */}
                            <div className="bg-[#0D281D] text-white p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div className="w-11 h-11 rounded-full bg-white text-[#0D281D] flex items-center justify-center font-black text-sm shrink-0">
                                            {isTeamView ? (
                                                <Users className="w-5 h-5" aria-hidden="true" />
                                            ) : (
                                                getInitials(individu?.name || auth.user?.name)
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-bold text-white leading-tight truncate">
                                                {isTeamView
                                                    ? 'Performa Tim'
                                                    : individu?.name || auth.user?.name}
                                            </h3>
                                            <p className="text-[11px] text-[#D4ECDC] truncate mt-0.5">
                                                {isTeamView
                                                    ? `${salesUsers.length} Sales Aktif`
                                                    : individu?.position || 'Sales & Marketing'}
                                            </p>
                                        </div>
                                    </div>

                                    {!isTeamView ? (
                                        <button
                                            type="button"
                                            onClick={() => goToTab('rencana', 'riwayat')}
                                            className="text-left bg-white text-slate-900 rounded-xl px-2.5 py-1.5 max-w-[148px] shrink-0 shadow-sm cursor-pointer"
                                        >
                                            <div className="text-[9px] font-bold uppercase tracking-wide text-slate-500">
                                                Wilayah Kerja
                                            </div>
                                            <div className="flex items-center gap-1 mt-0.5">
                                                <MapPin className="w-3 h-3 text-blue-600 shrink-0" aria-hidden="true" />
                                                <span className="text-[11px] font-bold text-slate-900 truncate">
                                                    {individu?.area_summary || 'Belum diatur'}
                                                </span>
                                            </div>
                                        </button>
                                    ) : (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/15 text-[#D4ECDC] text-[11px] font-semibold shrink-0">
                                            {dashboard?.period_label || 'Bulan Ini'}
                                        </span>
                                    )}
                                </div>

                                {canViewAll && (
                                    <div className="inline-flex rounded-xl bg-[#143D2C] p-0.5 border border-white/10 w-full">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDashboardMode('tim');
                                                if (selectedSales) {
                                                    setSelectedSales('');
                                                    applyFilters({ user_id: '' });
                                                }
                                            }}
                                            className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                                dashboardMode === 'tim'
                                                    ? 'bg-white text-[#0D281D]'
                                                    : 'text-[#D4ECDC]'
                                            }`}
                                        >
                                            Dashboard Tim
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDashboardMode('individu')}
                                            className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                                dashboardMode === 'individu'
                                                    ? 'bg-white text-[#0D281D]'
                                                    : 'text-[#D4ECDC]'
                                            }`}
                                        >
                                            Dashboard Individu
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Strip Navigasi 5 Ikon Mobile */}
                            <div className="grid grid-cols-5 gap-1 p-1.5 bg-white">
                                {mobileNavItems.map((nav) => {
                                    const Icon = nav.icon;
                                    return (
                                        <button
                                            key={nav.key}
                                            type="button"
                                            onClick={nav.onClick}
                                            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 min-h-[54px] rounded-xl text-center transition-colors cursor-pointer ${
                                                nav.active
                                                    ? 'bg-blue-600 text-white shadow-sm'
                                                    : 'bg-white text-slate-600 hover:bg-slate-50'
                                            }`}
                                        >
                                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            <span className="text-[10px] font-bold leading-tight line-clamp-2">
                                                {nav.label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Sub-Navigasi Kunjungan & Aktivitas pada Mobile */}
                    {isActivityTab && (
                        <div className="space-y-2">
                            <div className="grid grid-cols-3 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
                                {[
                                    { key: 'po', label: 'Monitoring PO', count: potensiItems.length },
                                    { key: 'penagihan', label: 'Janji Bayar', count: penagihanItems.length },
                                    { key: 'followup', label: 'Follow Up', count: rutinItems.length },
                                ].map((sub) => (
                                    <button
                                        key={sub.key}
                                        type="button"
                                        onClick={() => setActiveTab(sub.key)}
                                        className={`min-h-[40px] px-2 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                                            activeTab === sub.key
                                                ? 'bg-blue-600 text-white'
                                                : 'text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        {sub.label} ({sub.count})
                                    </button>
                                ))}
                            </div>
                            <Link
                                href={route('marketing.index')}
                                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                Input Hasil Kunjungan Baru
                            </Link>
                        </div>
                    )}

                    {/* Aksi Cepat pada Tab Laporan (Mobile) */}
                    {activeTab === 'evaluasi' && (
                        <div className="grid grid-cols-2 gap-2">
                            <Link
                                href={route('marketing.index')}
                                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                Input Kunjungan
                            </Link>
                            <ExportDropdown
                                pdfRoute={pdfRoute}
                                excelRoute={excelRoute}
                                trigger={
                                    <button
                                        type="button"
                                        className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold cursor-pointer"
                                    >
                                        <Download className="w-4 h-4" aria-hidden="true" />
                                        Unduh Laporan
                                    </button>
                                }
                            />
                        </div>
                    )}
                </div>

                {/* ================================================================= */}
                {/* HEADER & TAB LAPTOP / DESKTOP (>= md): TAMPILAN LENGKAP           */}
                {/* ================================================================= */}
                <div className="hidden md:block space-y-5">
                    {/* Banner Profil Sales / Manajemen */}
                    <div className="rounded-2xl bg-[#0D281D] text-white p-4 sm:p-5 shadow-sm border border-[#143D2C]">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-12 h-12 rounded-2xl bg-white text-[#0D281D] flex items-center justify-center font-black text-base shrink-0">
                                    {isTeamView ? (
                                        <Users className="w-6 h-6" aria-hidden="true" />
                                    ) : (
                                        getInitials(individu?.name || auth.user?.name)
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-base sm:text-xl font-bold text-white truncate">
                                            {isTeamView
                                                ? 'Dashboard Manajemen & Performa Tim'
                                                : individu?.name || auth.user?.name}
                                        </h3>
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white/15 text-[#D4ECDC] text-xs font-semibold">
                                            {dashboard?.period_label || 'Bulan Ini'}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#D4ECDC] mt-1">
                                        <span>
                                            {isTeamView
                                                ? `${salesUsers.length} Sales Aktif · Ringkasan Kinerja & Evaluasi`
                                                : individu?.position || 'Sales & Marketing'}
                                        </span>
                                        {!isTeamView && (
                                            <span className="inline-flex items-center gap-1 font-semibold text-white">
                                                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                <span className="truncate max-w-[260px] sm:max-w-[360px]">
                                                    {individu?.area_summary || 'Wilayah belum diatur'}
                                                </span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {canViewAll && (
                                    <div className="inline-flex rounded-xl bg-[#143D2C] p-1 border border-white/10">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDashboardMode('tim');
                                                if (selectedSales) {
                                                    setSelectedSales('');
                                                    applyFilters({ user_id: '' });
                                                }
                                            }}
                                            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                                dashboardMode === 'tim'
                                                    ? 'bg-white text-[#0D281D]'
                                                    : 'text-[#D4ECDC] hover:text-white'
                                            }`}
                                        >
                                            Dashboard Tim
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDashboardMode('individu')}
                                            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                                dashboardMode === 'individu'
                                                    ? 'bg-white text-[#0D281D]'
                                                    : 'text-[#D4ECDC] hover:text-white'
                                            }`}
                                        >
                                            Dashboard Individu
                                        </button>
                                    </div>
                                )}

                                <Link
                                    href={route('marketing.index')}
                                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                                >
                                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    Input Kunjungan
                                </Link>

                                <ExportDropdown
                                    pdfRoute={pdfRoute}
                                    excelRoute={excelRoute}
                                    trigger={
                                        <button
                                            type="button"
                                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                        >
                                            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            Unduh
                                        </button>
                                    }
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tab Navigasi 6 Bagian Desktop */}
                    <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                        <div className="flex items-center flex-wrap gap-1.5">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                const active = activeTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => goToTab(tab.key)}
                                        className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                                            active
                                                ? 'bg-blue-600 text-white shadow-sm'
                                                : 'bg-white text-slate-700 hover:bg-slate-100'
                                        }`}
                                    >
                                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <span>{tab.label}</span>
                                        {typeof tab.count === 'number' && (
                                            <span
                                                className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                                                    active ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'
                                                }`}
                                            >
                                                {tab.count}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Bar Periode Cepat & Filter (Selalu tampil di Desktop; di Mobile disembunyikan pada Dasbor Individu & Rencana agar ringkas) */}
                <div className={`${showFilterBarOnMobile ? 'block' : 'hidden md:block'} bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 space-y-3`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                        {/* Toggle Periode Harian / Mingguan / Bulanan */}
                        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 w-full md:w-auto">
                            {[
                                { key: 'harian', label: 'Harian' },
                                { key: 'mingguan', label: 'Mingguan' },
                                { key: 'bulanan', label: 'Bulanan' },
                            ].map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => handleChangePeriodMode(opt.key)}
                                    className={`flex-1 md:flex-none min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                        periodMode === opt.key && !filterMonth && !dateRange.startDate
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'text-slate-700 hover:text-slate-900'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        {/* Search + Mobile Filter Toggle */}
                        <div className="flex gap-2 flex-1 md:max-w-md">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilters();
                                }}
                                className="relative flex-1 min-w-0"
                            >
                                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                                <input
                                    type="text"
                                    value={searchText}
                                    onChange={(e) => setSearchText(e.target.value)}
                                    placeholder="Cari outlet, PIC, produk, atau sales..."
                                    className="w-full min-h-[42px] pl-9 pr-16 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-blue-600"
                                />
                                <button
                                    type="submit"
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 min-h-[32px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                                >
                                    Cari
                                </button>
                            </form>

                            <button
                                type="button"
                                onClick={() => setShowMobileFilters((prev) => !prev)}
                                aria-label="Buka filter lanjutan"
                                className="sm:hidden min-w-[42px] min-h-[42px] rounded-xl border border-slate-300 bg-white text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
                            >
                                <SlidersHorizontal className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <div className={`${showMobileFilters ? 'grid' : 'hidden sm:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center pt-1 border-t border-slate-100`}>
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
                                placeholder="Rentang tanggal..."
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
                                placeholder="Pilih bulan..."
                                ariaLabel="Filter Bulan Rekapan"
                            />
                        </div>

                        {canViewAll && (
                            <div className="lg:col-span-3 min-w-0">
                                <CustomSelect
                                    value={selectedSales}
                                    onChange={(val) => {
                                        setSelectedSales(val);
                                        setDashboardMode(val ? 'individu' : 'tim');
                                        applyFilters({ user_id: val });
                                    }}
                                    options={[
                                        { value: '', label: 'Semua Sales (Tim)' },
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
                                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                    Reset
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* TAB 1: DASBOR (Mode Tim / CEO atau Mode Individu Sales) */}
                {activeTab === 'dasbor' &&
                    (isTeamView ? (
                        <DashboardTimView
                            team={team}
                            salesEvaluation={salesEvaluation}
                            managementNotes={managementNotes}
                            canEvaluate={canEvaluate}
                            onSelectSalesForIndividu={handleSelectSalesForIndividu}
                            onAddNote={handleAddManagementNote}
                            onToggleNote={handleToggleManagementNote}
                            onDeleteNote={handleDeleteManagementNote}
                        />
                    ) : (
                        <DashboardIndividuView
                            individu={individu}
                            dashboard={dashboard}
                            trend7Days={trend7Days}
                            todayPlans={todayPlans}
                            agenda={agenda}
                            selectedMonth={filterMonth || dashboard?.selected_month || ''}
                            onChangeMonth={handleMonthFilterChange}
                            onTogglePlan={handleTogglePlan}
                            onOpenAddPlan={openAddPlanModal}
                            onOpenMonitor={openMonitorModal}
                            onGoToTab={goToTab}
                            statusChipClass={statusChipClass}
                        />
                    ))}

                {/* TAB 2: RENCANA KUNJUNGAN, PERJALANAN LUAR KOTA & WILAYAH KERJA */}
                {activeTab === 'rencana' && (
                    <RencanaKunjunganSection
                        planDate={planDate || dashboard?.today}
                        onChangePlanDate={handleChangePlanDate}
                        visitPlans={visitPlans}
                        onOpenAddPlan={openAddPlanModal}
                        onTogglePlan={handleTogglePlan}
                        onDeletePlan={handleDeletePlan}
                        ucRequests={ucRequests}
                        areaBreakdown={individu?.area_breakdown || []}
                        individu={individu}
                        initialSubTab={rencanaSubTab}
                    />
                )}

                {/* TAB 3: MONITORING PO */}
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

                {/* TAB 4: MONITORING JANJI BAYAR */}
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

                {/* TAB 5: JADWAL FOLLOW UP */}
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

                {/* TAB 6: EVALUASI MANAJEMEN */}
                {activeTab === 'evaluasi' && (
                    <div className="space-y-5">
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
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSelectSalesForIndividu(row.user_id)}
                                                            className="font-bold text-slate-900 hover:text-blue-700 hover:underline text-left cursor-pointer"
                                                        >
                                                            {row.name}
                                                        </button>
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

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50">
                                <h4 className="text-base font-bold text-slate-900">
                                    Catatan Evaluasi & Arahan Manajemen per Kunjungan
                                </h4>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    {canEvaluate
                                        ? 'Berikan catatan evaluasi atau arahan langsung pada setiap hasil kunjungan.'
                                        : 'Arahan dan evaluasi manajemen atas kunjungan Anda tampil di sini.'}
                                </p>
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

            {/* MODAL BUAT RENCANA KUNJUNGAN */}
            <Modal show={showPlanModal} onClose={() => setShowPlanModal(false)} maxWidth="lg">
                <form onSubmit={submitPlanModal}>
                    <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 rounded-t-2xl flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                Buat Rencana Kunjungan
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5">
                                Jadwalkan kunjungan outlet agar muncul di Agenda & Rencana Harian.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowPlanModal(false)}
                            aria-label="Tutup modal rencana"
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="p-5 space-y-4">
                        {canViewAll && salesUsers.length > 0 && (
                            <div>
                                <InputLabel value="Sales" className="text-xs font-semibold text-slate-700 mb-1" />
                                <CustomSelect
                                    value={planForm.data.user_id}
                                    onChange={(val) => planForm.setData('user_id', val)}
                                    options={salesUsers.map((u) => ({ value: String(u.id), label: u.name }))}
                                />
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                                <InputLabel value="Tanggal Rencana *" className="text-xs font-semibold text-slate-700 mb-1" />
                                <CustomDatePicker
                                    value={planForm.data.plan_date}
                                    onChange={(val) => planForm.setData('plan_date', val)}
                                    required
                                    ariaLabel="Tanggal Rencana Kunjungan"
                                />
                                <InputError message={planForm.errors.plan_date} className="mt-1" />
                            </div>

                            <div>
                                <InputLabel htmlFor="plan_time" value="Jam Rencana" className="text-xs font-semibold text-slate-700 mb-1" />
                                <input
                                    id="plan_time"
                                    type="time"
                                    value={planForm.data.plan_time}
                                    onChange={(e) => planForm.setData('plan_time', e.target.value)}
                                    className="block w-full min-h-[44px] rounded-xl border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                            </div>
                        </div>

                        <div>
                            <InputLabel htmlFor="plan-outlet-name" value="Nama Outlet *" className="text-xs font-semibold text-slate-700 mb-1" />
                            <OutletSuggestInput
                                id="plan-outlet-name"
                                value={planForm.data.outlet_name}
                                selectedOutletId={planForm.data.outlet_id}
                                outlets={outlets}
                                onChangeText={(txt) =>
                                    planForm.setData((prev) => ({ ...prev, outlet_name: txt, outlet_id: '' }))
                                }
                                onSelectOutlet={(outlet) =>
                                    planForm.setData((prev) => ({
                                        ...prev,
                                        outlet_id: outlet.id,
                                        outlet_name: outlet.name || '',
                                        city: outlet.marketing_area?.name || outlet.city || prev.city,
                                    }))
                                }
                                onClear={() =>
                                    planForm.setData((prev) => ({ ...prev, outlet_id: '', outlet_name: '' }))
                                }
                                placeholder="Ketik nama outlet tujuan..."
                            />
                            <InputError message={planForm.errors.outlet_name} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_city" value="Wilayah / Kota" className="text-xs font-semibold text-slate-700 mb-1" />
                            <TextInput
                                id="plan_city"
                                value={planForm.data.city}
                                onChange={(e) => planForm.setData('city', e.target.value)}
                                className="w-full min-h-[44px] text-sm"
                                placeholder="Mis. Makassar / Maros"
                            />
                        </div>

                        <div>
                            <InputLabel htmlFor="plan_purpose" value="Tujuan / Agenda Kunjungan" className="text-xs font-semibold text-slate-700 mb-1" />
                            <TextInput
                                id="plan_purpose"
                                value={planForm.data.purpose}
                                onChange={(e) => planForm.setData('purpose', e.target.value)}
                                className="w-full min-h-[44px] text-sm"
                                placeholder="Mis. Kunjungan rutin & penawaran produk / Follow up PO"
                            />
                        </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <SecondaryButton
                            type="button"
                            onClick={() => setShowPlanModal(false)}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton
                            disabled={planForm.processing}
                            className="w-full sm:w-auto justify-center min-h-[44px]"
                        >
                            {planForm.processing ? 'Menyimpan...' : 'Simpan Rencana'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>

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

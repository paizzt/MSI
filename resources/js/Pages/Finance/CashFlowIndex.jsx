import React, { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import CustomSelect from '@/Components/CustomSelect';
import SearchableSelect from '@/Components/SearchableSelect';
import Swal from 'sweetalert2';
import {
    formatDigitsId,
    formatRupiah,
    toInitialDecimalField,
    toNumber,
} from '@/Utils/direksiFormat';
import {
    ArrowDownLeft,
    ArrowUpRight,
    Building2,
    Calendar,
    Download,
    Edit,
    ExternalLink,
    FileText,
    Paperclip,
    Plus,
    RefreshCw,
    Search,
    SlidersHorizontal,
    Tag,
    Trash2,
    Upload,
    Wallet,
    X,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

const MONTH_OPTIONS = [
    { value: '', label: 'Semua Bulan' },
    { value: '1', label: 'Januari' },
    { value: '2', label: 'Februari' },
    { value: '3', label: 'Maret' },
    { value: '4', label: 'April' },
    { value: '5', label: 'Mei' },
    { value: '6', label: 'Juni' },
    { value: '7', label: 'Juli' },
    { value: '8', label: 'Agustus' },
    { value: '9', label: 'September' },
    { value: '10', label: 'Oktober' },
    { value: '11', label: 'November' },
    { value: '12', label: 'Desember' },
];

const METHOD_OPTIONS = [
    { value: '', label: 'Semua Metode' },
    { value: 'Transfer', label: 'Transfer' },
    { value: 'Tunai', label: 'Tunai' },
];

const getTodayDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDisplayDate = (dateStr) => {
    if (!dateStr) return '-';
    const d = dayjs(dateStr);
    return d.isValid() ? d.format('DD MMM YYYY') : dateStr;
};

export default function CashFlowIndex({
    auth,
    flowType = 'income',
    items = [],
    companies = [],
    categoryOptions = [],
    availableYears = [],
    summary = {},
    filters = {},
}) {
    const pageProps = usePage().props;
    const currentAuth = auth || pageProps.auth;
    const isIncome = flowType === 'income';

    const labels = useMemo(
        () =>
            isIncome
                ? {
                      title: 'Pemasukan',
                      heading: 'Data Pemasukan Finance',
                      addBtn: 'Catat Pemasukan',
                      modalAddTitle: 'Catat Pemasukan Baru',
                      modalEditTitle: 'Edit Data Pemasukan',
                      saveAddBtn: 'Simpan Pemasukan',
                      totalKpi: 'TOTAL PEMASUKAN',
                      monthKpi: 'PEMASUKAN BULAN INI',
                      siblingLabel: 'Buka Pengeluaran',
                      siblingRoute: route('finance.expenses.index'),
                      indexRoute: route('finance.incomes.index'),
                      storeRoute: route('finance.incomes.store'),
                      updateRoute: (id) => route('finance.incomes.update', id),
                      destroyRoute: (id) => route('finance.incomes.destroy', id),
                      exportPdfRoute: route('finance.incomes.export.pdf'),
                      exportExcelRoute: route('finance.incomes.export.excel'),
                      amountPrefix: '+',
                      amountColorClass: 'text-blue-700',
                      accentIconBg: 'bg-blue-600 text-white',
                      accentText: 'text-blue-700',
                      submitBtnClass: 'bg-blue-600 hover:bg-blue-700 text-white',
                      emptyText: 'Belum ada data pemasukan tercatat.',
                  }
                : {
                      title: 'Pengeluaran',
                      heading: 'Data Pengeluaran Finance',
                      addBtn: 'Catat Pengeluaran',
                      modalAddTitle: 'Catat Pengeluaran Baru',
                      modalEditTitle: 'Edit Data Pengeluaran',
                      saveAddBtn: 'Simpan Pengeluaran',
                      totalKpi: 'TOTAL PENGELUARAN',
                      monthKpi: 'PENGELUARAN BULAN INI',
                      siblingLabel: 'Buka Pemasukan',
                      siblingRoute: route('finance.incomes.index'),
                      indexRoute: route('finance.expenses.index'),
                      storeRoute: route('finance.expenses.store'),
                      updateRoute: (id) => route('finance.expenses.update', id),
                      destroyRoute: (id) => route('finance.expenses.destroy', id),
                      exportPdfRoute: route('finance.expenses.export.pdf'),
                      exportExcelRoute: route('finance.expenses.export.excel'),
                      amountPrefix: '-',
                      amountColorClass: 'text-red-700',
                      accentIconBg: 'bg-red-600 text-white',
                      accentText: 'text-red-700',
                      submitBtnClass: 'bg-red-600 hover:bg-red-700 text-white',
                      emptyText: 'Belum ada data pengeluaran tercatat.',
                  },
        [isIncome]
    );

    const FlowIcon = isIncome ? ArrowDownLeft : ArrowUpRight;

    const [filterState, setFilterState] = useState({
        search: filters?.search || '',
        company_id: filters?.company_id || '',
        category: filters?.category || '',
        payment_method: filters?.payment_method || '',
        bulan: filters?.bulan || '',
        tahun: filters?.tahun || '',
    });
    const [showMobileFilters, setShowMobileFilters] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [formErrors, setFormErrors] = useState({});
    const fileInputRef = useRef(null);

    const [formData, setFormData] = useState({
        transaction_date: getTodayDate(),
        company_id: '',
        category: '',
        description: '',
        payment_method: 'Transfer',
        amount: '',
        attachment: null,
        remove_attachment: false,
    });

    const [previewItem, setPreviewItem] = useState(null);

    useEffect(() => {
        setFilterState({
            search: filters?.search || '',
            company_id: filters?.company_id || '',
            category: filters?.category || '',
            payment_method: filters?.payment_method || '',
            bulan: filters?.bulan || '',
            tahun: filters?.tahun || '',
        });
        setCurrentPage(1);
    }, [
        flowType,
        filters?.search,
        filters?.company_id,
        filters?.category,
        filters?.payment_method,
        filters?.bulan,
        filters?.tahun,
    ]);

    const companySelectOptions = useMemo(
        () => [
            { value: '', label: 'Semua PT' },
            ...(companies || []).map((c) => ({ value: String(c.id), label: c.name })),
        ],
        [companies]
    );

    const formCompanyOptions = useMemo(
        () => (companies || []).map((c) => ({ value: String(c.id), label: c.name })),
        [companies]
    );

    const categoryFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua Kategori' },
            ...(categoryOptions || []).map((c) => ({ value: c, label: c })),
        ],
        [categoryOptions]
    );

    const yearFilterOptions = useMemo(
        () => [
            { value: '', label: 'Semua Tahun' },
            ...(availableYears || []).map((y) => ({ value: String(y), label: String(y) })),
        ],
        [availableYears]
    );

    const hasActiveFilters = Boolean(
        filterState.search.trim() ||
            filterState.company_id ||
            filterState.category ||
            filterState.payment_method ||
            filterState.bulan ||
            filterState.tahun
    );

    const buildQueryString = (state = filterState) => {
        const params = new URLSearchParams();
        Object.entries(state).forEach(([key, val]) => {
            if (val !== '' && val !== null && val !== undefined) {
                params.set(key, String(val));
            }
        });
        return params.toString();
    };

    const navigateWithFilters = (nextState) => {
        setFilterState(nextState);
        setCurrentPage(1);
        const queryObj = {};
        Object.entries(nextState).forEach(([k, v]) => {
            if (v !== '' && v !== null && v !== undefined) {
                queryObj[k] = v;
            }
        });
        router.get(labels.indexRoute, queryObj, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const applyFilterField = (key, value) => {
        navigateWithFilters({ ...filterState, [key]: value });
    };

    const handleFilterSubmit = (e) => {
        e.preventDefault();
        navigateWithFilters(filterState);
    };

    const handleResetFilters = () => {
        navigateWithFilters({
            search: '',
            company_id: '',
            category: '',
            payment_method: '',
            bulan: '',
            tahun: '',
        });
    };

    const paginatedItems = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return (items || []).slice(start, start + itemsPerPage);
    }, [items, currentPage, itemsPerPage]);

    const openAddModal = () => {
        setEditingItem(null);
        setFormErrors({});
        const defaultCompanyId =
            filterState.company_id ||
            (companies && companies.length === 1 ? String(companies[0].id) : '');
        setFormData({
            transaction_date: getTodayDate(),
            company_id: defaultCompanyId,
            category: '',
            description: '',
            payment_method: 'Transfer',
            amount: '',
            attachment: null,
            remove_attachment: false,
        });
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setFormErrors({});
        setFormData({
            transaction_date: item.transaction_date || getTodayDate(),
            company_id: item.company_id ? String(item.company_id) : '',
            category: item.category || '',
            description: item.description || '',
            payment_method: item.payment_method || 'Transfer',
            amount: toInitialDecimalField(item.amount),
            attachment: null,
            remove_attachment: false,
        });
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (processing) return;
        setIsModalOpen(false);
        setEditingItem(null);
        setFormErrors({});
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setFormErrors({});

        const numericAmount = toNumber(formData.amount);
        const clientErrors = {};
        if (!formData.transaction_date) clientErrors.transaction_date = 'Tanggal wajib diisi.';
        if (!formData.company_id) clientErrors.company_id = 'Pilih perusahaan / PT terlebih dahulu.';
        if (!formData.category.trim()) clientErrors.category = 'Kategori wajib diisi.';
        if (numericAmount <= 0) clientErrors.amount = 'Nominal harus lebih besar dari Rp 0.';

        if (Object.keys(clientErrors).length > 0) {
            setFormErrors(clientErrors);
            return;
        }

        const payload = new FormData();
        payload.append('transaction_date', formData.transaction_date);
        payload.append('company_id', formData.company_id);
        payload.append('category', formData.category.trim());
        payload.append('description', formData.description || '');
        payload.append('payment_method', formData.payment_method);
        payload.append('amount', String(numericAmount));
        if (formData.attachment instanceof File) {
            payload.append('attachment', formData.attachment);
        }
        if (editingItem && formData.remove_attachment) {
            payload.append('remove_attachment', '1');
        }

        const targetUrl = editingItem ? labels.updateRoute(editingItem.id) : labels.storeRoute;
        const wasEditing = Boolean(editingItem);

        setProcessing(true);
        router.post(targetUrl, payload, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setProcessing(false);
                setIsModalOpen(false);
                setEditingItem(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: wasEditing
                        ? `Data ${labels.title.toLowerCase()} berhasil diperbarui.`
                        : `Data ${labels.title.toLowerCase()} berhasil dicatat.`,
                    showConfirmButton: false,
                    timer: 1600,
                });
            },
            onError: (errs) => {
                setProcessing(false);
                setFormErrors(errs || {});
            },
            onFinish: () => {
                setProcessing(false);
            },
        });
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: `Hapus Data ${labels.title}?`,
            text: `${item.category} (${formatRupiah(item.amount)}) pada ${formatDisplayDate(item.transaction_date)} akan dihapus permanen.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (!result.isConfirmed) return;
            router.delete(labels.destroyRoute(item.id), {
                preserveScroll: true,
                onSuccess: () => {
                    Swal.fire({
                        icon: 'success',
                        title: 'Terhapus',
                        text: `Data ${labels.title.toLowerCase()} berhasil dihapus.`,
                        showConfirmButton: false,
                        timer: 1600,
                    });
                },
            });
        });
    };

    const exportQs = buildQueryString();
    const pdfHref = exportQs ? `${labels.exportPdfRoute}?${exportQs}` : labels.exportPdfRoute;
    const excelHref = exportQs ? `${labels.exportExcelRoute}?${exportQs}` : labels.exportExcelRoute;

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">
                    {labels.title}
                </h2>
            }
        >
            <Head title={labels.title} />

            <div className="pb-6 pt-0 space-y-5">
                {/* Header Banner */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                            <span
                                className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${labels.accentIconBg}`}
                            >
                                <FlowIcon className="w-5 h-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                    {labels.heading}
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <span className="tabular-nums">
                                        {summary?.total_count ?? items.length} transaksi
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <Link
                                        href={labels.siblingRoute}
                                        className="font-semibold text-blue-700 hover:underline"
                                    >
                                        {labels.siblingLabel}
                                    </Link>
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto">
                        <div className="w-full sm:w-auto [&>div]:w-full sm:[&>div]:w-auto [&_button]:w-full sm:[&_button]:w-auto [&_button]:justify-center">
                            <ExportDropdown
                                pdfRoute={pdfHref}
                                excelRoute={excelHref}
                                availableColumns={[
                                    'No',
                                    'Tanggal',
                                    'Perusahaan / PT',
                                    'Kategori',
                                    'Keterangan',
                                    'Metode',
                                    'Nominal (Rp)',
                                    'Bukti',
                                ]}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={openAddModal}
                            className={`w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${labels.submitBtnClass}`}
                        >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{labels.addBtn}</span>
                        </button>
                    </div>
                </div>

                {/* 3 KPI Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
                    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-800 flex flex-col justify-between gap-2 min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                            {labels.totalKpi}
                        </p>
                        <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums break-words">
                            {formatRupiah(summary?.total_amount ?? 0)}
                        </p>
                        <p className="text-xs text-slate-300 tabular-nums">
                            {summary?.total_count ?? items.length} transaksi sesuai filter aktif
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col justify-between gap-2 min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            {labels.monthKpi}
                        </p>
                        <p
                            className={`text-xl sm:text-2xl font-extrabold tabular-nums break-words ${labels.amountColorClass}`}
                        >
                            {formatRupiah(summary?.this_month_amount ?? 0)}
                        </p>
                        <p className="text-xs text-slate-600 tabular-nums">
                            {summary?.this_month_label || 'Bulan berjalan'} ({summary?.this_month_count ?? 0} transaksi)
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col justify-between gap-2.5 min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            RINCIAN METODE (TERFILTER)
                        </p>
                        <div className="space-y-1.5 text-sm">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-600 font-medium">Transfer</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(summary?.transfer_amount ?? 0)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                                <span className="text-slate-600 font-medium">Tunai</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(summary?.cash_amount ?? 0)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Filter Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 relative z-20">
                    <form onSubmit={handleFilterSubmit} className="space-y-3">
                        {/* Mobile compact search + toggle */}
                        <div className="flex md:hidden items-center gap-2">
                            <div className="relative flex-1 min-w-0">
                                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <TextInput
                                    type="text"
                                    className="w-full min-h-[44px] pl-9 pr-3 text-sm rounded-xl"
                                    placeholder="Cari kategori, keterangan, PT..."
                                    value={filterState.search}
                                    onChange={(e) =>
                                        setFilterState((prev) => ({ ...prev, search: e.target.value }))
                                    }
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowMobileFilters((v) => !v)}
                                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                                    showMobileFilters || hasActiveFilters
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-300'
                                }`}
                            >
                                <SlidersHorizontal className="w-4 h-4" />
                                <span>Filter</span>
                            </button>
                            <button
                                type="submit"
                                aria-label="Cari"
                                className="min-w-[44px] min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
                            >
                                <Search className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Desktop full grid & mobile expandable grid */}
                        <div
                            className={`${
                                showMobileFilters ? 'grid' : 'hidden md:grid'
                            } grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end`}
                        >
                            <div className="hidden md:block lg:col-span-4 min-w-0">
                                <InputLabel value="Pencarian" className="text-xs mb-1" />
                                <div className="relative">
                                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <TextInput
                                        type="text"
                                        className="w-full min-h-[42px] pl-9 pr-3 text-sm rounded-xl"
                                        placeholder="Cari kategori, keterangan, PT..."
                                        value={filterState.search}
                                        onChange={(e) =>
                                            setFilterState((prev) => ({ ...prev, search: e.target.value }))
                                        }
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-4 min-w-0">
                                <InputLabel value="Perusahaan / PT" className="text-xs mb-1" />
                                <CustomSelect
                                    options={companySelectOptions}
                                    value={filterState.company_id}
                                    onChange={(val) => applyFilterField('company_id', val)}
                                    icon={Building2}
                                    placeholder="Semua PT"
                                />
                            </div>

                            <div className="lg:col-span-4 min-w-0">
                                <InputLabel value="Kategori" className="text-xs mb-1" />
                                <CustomSelect
                                    options={categoryFilterOptions}
                                    value={filterState.category}
                                    onChange={(val) => applyFilterField('category', val)}
                                    icon={Tag}
                                    placeholder="Semua Kategori"
                                />
                            </div>

                            <div className="lg:col-span-3 min-w-0">
                                <InputLabel value="Metode" className="text-xs mb-1" />
                                <CustomSelect
                                    options={METHOD_OPTIONS}
                                    value={filterState.payment_method}
                                    onChange={(val) => applyFilterField('payment_method', val)}
                                    searchable={false}
                                    placeholder="Semua Metode"
                                />
                            </div>

                            <div className="lg:col-span-4 min-w-0">
                                <InputLabel value="Bulan" className="text-xs mb-1" />
                                <CustomSelect
                                    options={MONTH_OPTIONS}
                                    value={filterState.bulan}
                                    onChange={(val) => applyFilterField('bulan', val)}
                                    icon={Calendar}
                                    searchable={false}
                                    placeholder="Semua Bulan"
                                />
                            </div>

                            <div className="lg:col-span-3 min-w-0">
                                <InputLabel value="Tahun" className="text-xs mb-1" />
                                <CustomSelect
                                    options={yearFilterOptions}
                                    value={filterState.tahun}
                                    onChange={(val) => applyFilterField('tahun', val)}
                                    searchable={false}
                                    placeholder="Semua Tahun"
                                />
                            </div>

                            <div className="lg:col-span-2 flex items-center gap-2 justify-end">
                                <button
                                    type="submit"
                                    className="flex-1 min-h-[42px] px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center cursor-pointer"
                                >
                                    Terapkan
                                </button>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        title="Reset filter"
                                        aria-label="Reset filter"
                                        className="min-w-[42px] min-h-[42px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </form>
                </div>

                {/* Data Container */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Mobile Cards (< md) */}
                    <div className="md:hidden divide-y divide-slate-200">
                        {paginatedItems.length > 0 ? (
                            paginatedItems.map((item) => (
                                <div key={item.id} className="p-4 space-y-2.5 bg-white">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 tabular-nums">
                                                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                                <span>{formatDisplayDate(item.transaction_date)}</span>
                                                <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
                                                    {item.payment_method}
                                                </span>
                                            </div>
                                            <p className="font-bold text-sm text-slate-900 mt-1 break-words">
                                                {item.category}
                                            </p>
                                            <p className="text-xs text-slate-600 truncate">
                                                {item.company ? item.company.name : '-'}
                                            </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span
                                                className={`text-sm font-extrabold tabular-nums ${labels.amountColorClass}`}
                                            >
                                                {labels.amountPrefix} {formatRupiah(item.amount)}
                                            </span>
                                        </div>
                                    </div>

                                    {item.description && (
                                        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 break-words whitespace-pre-wrap">
                                            {item.description}
                                        </p>
                                    )}

                                    {item.has_attachment && (
                                        <button
                                            type="button"
                                            onClick={() => setPreviewItem(item)}
                                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Paperclip className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                                            <span className="truncate">
                                                Lihat Bukti: {item.attachment_name || 'Lampiran'}
                                            </span>
                                        </button>
                                    )}

                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(item)}
                                            className="min-h-[44px] px-3 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Edit className="w-3.5 h-3.5" />
                                            <span>Edit</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(item)}
                                            className="min-h-[44px] px-3 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Hapus</span>
                                        </button>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <EmptyCashFlowState
                                hasActiveFilters={hasActiveFilters}
                                emptyText={labels.emptyText}
                                addLabel={labels.addBtn}
                                onReset={handleResetFilters}
                                onAdd={openAddModal}
                            />
                        )}
                    </div>

                    {/* Desktop Table (>= md) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-700">
                            <thead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3.5 w-12 text-center">No</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                                    <th className="px-4 py-3.5">Perusahaan / PT</th>
                                    <th className="px-4 py-3.5">Kategori &amp; Keterangan</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Metode</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Nominal (Rp)</th>
                                    <th className="px-4 py-3.5 text-center whitespace-nowrap">Bukti</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {paginatedItems.length > 0 ? (
                                    paginatedItems.map((item, idx) => (
                                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-3.5 text-center text-xs text-slate-600 tabular-nums">
                                                {(currentPage - 1) * itemsPerPage + idx + 1}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap text-xs font-medium text-slate-800 tabular-nums">
                                                {formatDisplayDate(item.transaction_date)}
                                            </td>
                                            <td className="px-4 py-3.5 font-semibold text-slate-900 max-w-[200px]">
                                                <div className="truncate" title={item.company?.name || '-'}>
                                                    {item.company ? item.company.name : '-'}
                                                </div>
                                                {item.creator?.name && (
                                                    <div className="text-[11px] font-normal text-slate-500 mt-0.5 truncate">
                                                        Oleh: {item.creator.name}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 min-w-[220px] max-w-[340px]">
                                                <p className="font-bold text-slate-900 break-words">
                                                    {item.category}
                                                </p>
                                                {item.description && (
                                                    <p className="text-xs text-slate-600 mt-0.5 break-words line-clamp-2">
                                                        {item.description}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
                                                    {item.payment_method}
                                                </span>
                                            </td>
                                            <td
                                                className={`px-4 py-3.5 whitespace-nowrap text-right font-extrabold tabular-nums ${labels.amountColorClass}`}
                                            >
                                                {labels.amountPrefix} {formatRupiah(item.amount)}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap text-center">
                                                {item.has_attachment ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewItem(item)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-blue-700 cursor-pointer"
                                                        title={item.attachment_name || 'Lihat bukti'}
                                                    >
                                                        <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                                        <span>Lihat</span>
                                                    </button>
                                                ) : (
                                                    <span className="text-xs text-slate-500">-</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        aria-label={`Edit ${item.category}`}
                                                        title="Edit"
                                                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-blue-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors cursor-pointer"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(item)}
                                                        aria-label={`Hapus ${item.category}`}
                                                        title="Hapus"
                                                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-red-700 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors cursor-pointer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="8" className="p-0">
                                            <EmptyCashFlowState
                                                hasActiveFilters={hasActiveFilters}
                                                emptyText={labels.emptyText}
                                                addLabel={labels.addBtn}
                                                onReset={handleResetFilters}
                                                onAdd={openAddModal}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            {items.length > 0 && (
                                <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                                    <tr>
                                        <td
                                            colSpan="5"
                                            className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-slate-700"
                                        >
                                            Total Keseluruhan ({items.length} transaksi)
                                        </td>
                                        <td
                                            className={`px-4 py-3 text-right text-sm font-extrabold tabular-nums whitespace-nowrap ${labels.amountColorClass}`}
                                        >
                                            {labels.amountPrefix} {formatRupiah(summary?.total_amount ?? 0)}
                                        </td>
                                        <td colSpan="2" />
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>

                    {items.length > 0 && (
                        <div className="border-t border-slate-200">
                            <ClientPagination
                                total={items.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Add / Edit Transaction Modal */}
            <Modal show={isModalOpen} onClose={closeModal} maxWidth="2xl">
                <form onSubmit={handleSubmit} className="overflow-hidden">
                    <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-900 text-white">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 ${labels.accentIconBg}`}
                            >
                                <FlowIcon className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <h3 className="text-base sm:text-lg font-bold truncate">
                                {editingItem ? labels.modalEditTitle : labels.modalAddTitle}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={closeModal}
                            aria-label="Tutup modal"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="p-5 sm:p-6 space-y-4 max-h-[72vh] overflow-y-auto custom-scrollbar">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <InputLabel htmlFor="cf_transaction_date" value="Tanggal *" />
                                <input
                                    id="cf_transaction_date"
                                    type="date"
                                    value={formData.transaction_date}
                                    onChange={(e) =>
                                        setFormData((prev) => ({ ...prev, transaction_date: e.target.value }))
                                    }
                                    required
                                    className="mt-1 block w-full min-h-[44px] px-3 border border-slate-300 rounded-xl text-sm text-slate-900 bg-white focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                                <InputError message={formErrors.transaction_date} className="mt-1" />
                            </div>

                            <div>
                                <InputLabel value="Perusahaan / PT *" />
                                <div className="mt-1">
                                    <SearchableSelect
                                        options={formCompanyOptions}
                                        value={formData.company_id}
                                        onChange={(val) =>
                                            setFormData((prev) => ({ ...prev, company_id: val }))
                                        }
                                        placeholder="Pilih PT..."
                                    />
                                </div>
                                <InputError message={formErrors.company_id} className="mt-1" />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <InputLabel htmlFor="cf_category" value="Kategori *" />
                                <TextInput
                                    id="cf_category"
                                    list="cashflow-category-list"
                                    className="mt-1 block w-full min-h-[44px]"
                                    placeholder={
                                        isIncome
                                            ? 'Contoh: Pelunasan Piutang'
                                            : 'Contoh: Operasional Kantor'
                                    }
                                    value={formData.category}
                                    onChange={(e) =>
                                        setFormData((prev) => ({ ...prev, category: e.target.value }))
                                    }
                                    required
                                />
                                <datalist id="cashflow-category-list">
                                    {(categoryOptions || []).map((cat) => (
                                        <option key={cat} value={cat} />
                                    ))}
                                </datalist>
                                <InputError message={formErrors.category} className="mt-1" />
                            </div>

                            <div>
                                <InputLabel value="Metode Pembayaran *" />
                                <div className="mt-1 grid grid-cols-2 gap-2">
                                    {['Transfer', 'Tunai'].map((method) => {
                                        const active = formData.payment_method === method;
                                        return (
                                            <button
                                                key={method}
                                                type="button"
                                                onClick={() =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        payment_method: method,
                                                    }))
                                                }
                                                className={`min-h-[44px] px-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                                                    active
                                                        ? 'bg-slate-900 text-white border-slate-900'
                                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                                }`}
                                            >
                                                {method}
                                            </button>
                                        );
                                    })}
                                </div>
                                <InputError message={formErrors.payment_method} className="mt-1" />
                            </div>
                        </div>

                        <div>
                            <InputLabel htmlFor="cf_amount" value="Nominal (Rp) *" />
                            <div className="relative mt-1">
                                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-600 text-sm font-semibold">
                                    Rp
                                </span>
                                <input
                                    id="cf_amount"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0"
                                    value={formData.amount}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            amount: formatDigitsId(e.target.value, true),
                                        }))
                                    }
                                    required
                                    className="block w-full min-h-[44px] pl-10 pr-4 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:border-blue-600 focus:ring-blue-600 tabular-nums shadow-sm"
                                />
                            </div>
                            <InputError message={formErrors.amount} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel htmlFor="cf_description" value="Keterangan" />
                            <textarea
                                id="cf_description"
                                rows="3"
                                value={formData.description}
                                onChange={(e) =>
                                    setFormData((prev) => ({ ...prev, description: e.target.value }))
                                }
                                placeholder="Rincian sumber dana atau keperluan transaksi (opsional)..."
                                className="mt-1 block w-full border-slate-300 focus:border-blue-600 focus:ring-blue-600 rounded-xl text-sm text-slate-900 shadow-sm"
                            />
                            <InputError message={formErrors.description} className="mt-1" />
                        </div>

                        <div>
                            <InputLabel
                                htmlFor="cf_attachment"
                                value="Lampiran Bukti (Opsional, JPG/PNG/WEBP/PDF maks 5MB)"
                            />
                            <div className="mt-1 space-y-2">
                                <label
                                    htmlFor="cf_attachment"
                                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] border border-dashed border-slate-300 hover:border-blue-600 rounded-xl bg-slate-50 hover:bg-white cursor-pointer transition-colors"
                                >
                                    <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 min-w-0">
                                        <Upload className="w-4 h-4 text-blue-700 shrink-0" />
                                        <span className="truncate">
                                            {formData.attachment instanceof File
                                                ? formData.attachment.name
                                                : 'Pilih file foto struk / bukti transfer / PDF...'}
                                        </span>
                                    </span>
                                    {formData.attachment instanceof File && (
                                        <button
                                            type="button"
                                            onClick={(ev) => {
                                                ev.preventDefault();
                                                setFormData((prev) => ({ ...prev, attachment: null }));
                                                if (fileInputRef.current) fileInputRef.current.value = '';
                                            }}
                                            className="text-xs font-semibold text-red-700 hover:underline shrink-0"
                                        >
                                            Hapus file
                                        </button>
                                    )}
                                </label>
                                <input
                                    ref={fileInputRef}
                                    id="cf_attachment"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                                    className="sr-only"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0] || null;
                                        setFormData((prev) => ({
                                            ...prev,
                                            attachment: file,
                                            remove_attachment: false,
                                        }));
                                    }}
                                />

                                {editingItem?.has_attachment && !formData.attachment && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs">
                                        <a
                                            href={editingItem.attachment_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline min-w-0"
                                        >
                                            <FileText className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate">
                                                Bukti tersimpan: {editingItem.attachment_name || 'Lampiran'}
                                            </span>
                                        </a>
                                        <label className="inline-flex items-center gap-1.5 text-red-700 font-semibold cursor-pointer shrink-0">
                                            <input
                                                type="checkbox"
                                                checked={formData.remove_attachment}
                                                onChange={(e) =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        remove_attachment: e.target.checked,
                                                    }))
                                                }
                                                className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                                            />
                                            <span>Hapus bukti ini</span>
                                        </label>
                                    </div>
                                )}
                            </div>
                            <InputError message={formErrors.attachment} className="mt-1" />
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 px-5 py-4 border-t border-slate-200 bg-slate-50">
                        <SecondaryButton
                            type="button"
                            onClick={closeModal}
                            disabled={processing}
                            className="min-h-[44px] justify-center"
                        >
                            Batal
                        </SecondaryButton>
                        <button
                            type="submit"
                            disabled={processing}
                            className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${labels.submitBtnClass}`}
                        >
                            {processing
                                ? 'Menyimpan...'
                                : editingItem
                                  ? 'Simpan Perubahan'
                                  : labels.saveAddBtn}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Attachment Preview Modal */}
            <Modal
                show={Boolean(previewItem)}
                onClose={() => setPreviewItem(null)}
                maxWidth="3xl"
            >
                {previewItem && (
                    <div className="overflow-hidden">
                        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-900 text-white">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold truncate">
                                    Lampiran Bukti: {previewItem.category}
                                </h3>
                                <p className="text-xs text-slate-300 truncate mt-0.5">
                                    {previewItem.attachment_name || 'Lampiran'} ·{' '}
                                    {formatDisplayDate(previewItem.transaction_date)} ·{' '}
                                    {formatRupiah(previewItem.amount)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewItem(null)}
                                aria-label="Tutup pratinjau bukti"
                                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-5 bg-slate-50 max-h-[70vh] overflow-auto flex items-center justify-center">
                            {previewItem.attachment_is_image ? (
                                <img
                                    src={previewItem.attachment_url}
                                    alt={previewItem.attachment_name || 'Lampiran bukti'}
                                    className="max-w-full max-h-[62vh] rounded-xl border border-slate-200 bg-white object-contain"
                                />
                            ) : (
                                <iframe
                                    src={previewItem.attachment_url}
                                    title={previewItem.attachment_name || 'Lampiran PDF'}
                                    className="w-full h-[60vh] rounded-xl border border-slate-200 bg-white"
                                />
                            )}
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 px-5 py-3.5 border-t border-slate-200 bg-white">
                            <SecondaryButton
                                type="button"
                                onClick={() => setPreviewItem(null)}
                                className="min-h-[44px] justify-center"
                            >
                                Tutup
                            </SecondaryButton>
                            <a
                                href={previewItem.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                            >
                                <ExternalLink className="w-4 h-4" />
                                <span>Buka Tab Baru</span>
                            </a>
                            <a
                                href={`${previewItem.attachment_url}?download=1`}
                                className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                            >
                                <Download className="w-4 h-4" />
                                <span>Unduh Bukti</span>
                            </a>
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}

function EmptyCashFlowState({ hasActiveFilters, emptyText, addLabel, onReset, onAdd }) {
    return (
        <div className="px-4 py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 inline-flex items-center justify-center mx-auto">
                <Wallet className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
                {hasActiveFilters
                    ? 'Tidak ada transaksi yang cocok dengan filter.'
                    : emptyText}
            </p>
            <div className="flex items-center justify-center gap-2">
                {hasActiveFilters ? (
                    <SecondaryButton type="button" onClick={onReset} className="min-h-[44px]">
                        Reset Filter
                    </SecondaryButton>
                ) : (
                    <PrimaryButton type="button" onClick={onAdd} className="min-h-[44px]">
                        <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                        {addLabel}
                    </PrimaryButton>
                )}
            </div>
        </div>
    );
}

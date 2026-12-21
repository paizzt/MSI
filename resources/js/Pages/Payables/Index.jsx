import React, { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage } from '@inertiajs/react';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import CustomSelect from '@/Components/CustomSelect';
import MultiSelect from '@/Components/MultiSelect';
import Swal from 'sweetalert2';
import {
    formatDigitsId,
    formatRupiah,
    toInitialDecimalField,
    toNumber,
} from '@/Utils/direksiFormat';
import {
    ChevronRight,
    Edit,
    Plus,
    Search,
    SlidersHorizontal,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const emptyEntryRow = (nama = '') => ({
    nama_penyedia: nama,
    tanggal: '',
    no_inv: '',
    nilai: '',
});

const fireToast = (title) => {
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title,
        showConfirmButton: false,
        timer: 2200,
    });
};

const formatDateTimeWib = (dateString) => {
    if (!dateString) return '-';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '-';
    return (
        d.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }) + ' WIB'
    );
};

const extractYear = (dateStr) => {
    if (!dateStr) return '';
    const match = String(dateStr).match(/^(\d{4})/);
    return match ? match[1] : '';
};

export default function Index({
    auth,
    comparisons = [],
    summaryByYear = {},
    totalAll = 0,
    totalVendors = 0,
    totalInvoices = 0,
    lastUpdated = null,
    vendorOptions = [],
    vendorSuggestions = [],
    availableYears = [],
    hasNullYear = false,
    filters = { search: '', vendor: '', year: '', sort: '' },
}) {
    const currentAuth = auth || usePage().props.auth;
    const safeFilters =
        filters && typeof filters === 'object' && !Array.isArray(filters)
            ? filters
            : {};

    const parseYearFilter = (raw) => {
        if (!raw) return [];
        const arr = Array.isArray(raw) ? raw : String(raw).split(',');
        return arr.map((s) => String(s).trim()).filter(Boolean);
    };

    const [filterSearch, setFilterSearch] = useState(safeFilters.search || '');
    const [filterVendor, setFilterVendor] = useState(safeFilters.vendor || '');
    const [filterYear, setFilterYear] = useState(() => parseYearFilter(safeFilters.year));
    const [filterSort, setFilterSort] = useState(
        typeof safeFilters.sort === 'string' ? safeFilters.sort : ''
    );
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    const [activeVendorKey, setActiveVendorKey] = useState(null);
    const returnVendorKeyRef = useRef(null);

    const [showAddModal, setShowAddModal] = useState(false);
    const [addRows, setAddRows] = useState([emptyEntryRow()]);
    const [addError, setAddError] = useState('');
    const [submittingAdd, setSubmittingAdd] = useState(false);

    const [editingRow, setEditingRow] = useState(null);
    const [editForm, setEditForm] = useState({
        nama_penyedia: '',
        tanggal: '',
        no_inv: '',
        nilai: '',
    });
    const [editError, setEditError] = useState('');
    const [submittingEdit, setSubmittingEdit] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        setFilterSearch(safeFilters.search || '');
        setFilterVendor(safeFilters.vendor || '');
        setFilterYear(parseYearFilter(safeFilters.year));
        setFilterSort(typeof safeFilters.sort === 'string' ? safeFilters.sort : '');
    }, [safeFilters.search, safeFilters.vendor, safeFilters.year, safeFilters.sort]);

    const rows = useMemo(
        () => (Array.isArray(comparisons) ? comparisons : []),
        [comparisons]
    );

    const groupedVendors = useMemo(() => {
        const map = new Map();
        rows.forEach((row) => {
            const name = String(row?.nama_penyedia || '-').trim() || '-';
            const key = name.toLowerCase();
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    name,
                    items: [],
                    total: 0,
                    latestDate: null,
                    yearsSet: new Set(),
                });
            }
            const group = map.get(key);
            const rowYear = row?.tahun || extractYear(row?.tanggal);
            group.items.push({ ...row, tahun: rowYear });
            group.total = round2(group.total + toNumber(row?.nilai));
            if (rowYear) {
                group.yearsSet.add(String(rowYear));
            }
            if (row?.tanggal && (!group.latestDate || row.tanggal > group.latestDate)) {
                group.latestDate = row.tanggal;
            }
        });

        const list = Array.from(map.values()).map((g) => {
            const years = Array.from(g.yearsSet).sort((a, b) => Number(a) - Number(b));
            return {
                key: g.key,
                name: g.name,
                items: g.items,
                total: g.total,
                latestDate: g.latestDate,
                years,
                yearsLabel: years.length > 0 ? years.join(', ') : '-',
            };
        });

        if (filterSort === 'terbesar') {
            list.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
        } else if (filterSort === 'terkecil') {
            list.sort((a, b) => a.total - b.total || a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
        } else {
            list.sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
        }

        return list;
    }, [rows, filterSort]);

    const paginatedVendors = useMemo(
        () =>
            groupedVendors.slice(
                (currentPage - 1) * itemsPerPage,
                currentPage * itemsPerPage
            ),
        [groupedVendors, currentPage]
    );

    const activeGroup = useMemo(() => {
        if (!activeVendorKey) return null;
        return groupedVendors.find((g) => g.key === activeVendorKey) || null;
    }, [activeVendorKey, groupedVendors]);

    useEffect(() => {
        if (activeVendorKey && !activeGroup) {
            setActiveVendorKey(null);
        }
    }, [activeVendorKey, activeGroup]);

    const yearEntries = useMemo(() => {
        if (!summaryByYear || typeof summaryByYear !== 'object' || Array.isArray(summaryByYear)) {
            return [];
        }
        return Object.entries(summaryByYear);
    }, [summaryByYear]);

    const yearOptions = useMemo(() => {
        const set = new Set();
        (Array.isArray(availableYears) ? availableYears : []).forEach((y) => {
            if (y) set.add(String(y));
        });
        const curY = new Date().getFullYear();
        for (let y = Math.max(curY + 1, 2027); y >= 2020; y--) {
            set.add(String(y));
        }
        const opts = Array.from(set)
            .sort((a, b) => Number(b) - Number(a))
            .map((y) => ({ value: y, label: y }));
        if (hasNullYear) {
            opts.push({ value: 'tanpa_tahun', label: 'Tanpa Tahun' });
        }
        return opts;
    }, [availableYears, hasNullYear]);

    const selectVendorOptions = useMemo(
        () => [
            { value: '', label: 'Semua Penyedia' },
            ...(Array.isArray(vendorOptions) ? vendorOptions : []).map((name) => ({
                value: name,
                label: name,
            })),
        ],
        [vendorOptions]
    );

    const activeAdvancedFilterCount =
        (filterVendor ? 1 : 0) + (filterYear.length > 0 ? 1 : 0) + (filterSort ? 1 : 0);
    const hasAnyFilter = Boolean(filterSearch.trim() || activeAdvancedFilterCount > 0);

    const filterParams = {
        search: filterSearch,
        vendor: filterVendor,
        year: Array.isArray(filterYear) ? filterYear.join(',') : filterYear,
        sort: filterSort,
    };

    const applyFilter = (overrides = {}) => {
        const nextSearch = overrides.search !== undefined ? overrides.search : filterSearch;
        const nextVendor = overrides.vendor !== undefined ? overrides.vendor : filterVendor;
        const nextYear = overrides.year !== undefined ? overrides.year : filterYear;
        const nextSort = overrides.sort !== undefined ? overrides.sort : filterSort;

        setCurrentPage(1);
        router.get(
            route('payables.index'),
            {
                search: nextSearch,
                vendor: nextVendor,
                year: Array.isArray(nextYear) ? nextYear.join(',') : nextYear,
                sort: nextSort,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const resetFilter = () => {
        setCurrentPage(1);
        setFilterSearch('');
        setFilterVendor('');
        setFilterYear([]);
        setFilterSort('');
        setMobileFiltersOpen(false);
        router.get(route('payables.index'), {}, { preserveState: true, replace: true });
    };

    const batchTotal = useMemo(
        () => round2(addRows.reduce((sum, r) => sum + toNumber(r.nilai), 0)),
        [addRows]
    );

    const restoreVendorModal = () => {
        const key = returnVendorKeyRef.current;
        returnVendorKeyRef.current = null;
        if (key) {
            setActiveVendorKey(key);
        }
    };

    const openAddModal = (prefillName = '') => {
        if (prefillName && activeVendorKey) {
            returnVendorKeyRef.current = activeVendorKey;
            setActiveVendorKey(null);
        } else {
            returnVendorKeyRef.current = null;
        }
        setAddRows([emptyEntryRow(prefillName)]);
        setAddError('');
        setShowAddModal(true);
    };

    const closeAddModal = () => {
        if (submittingAdd) return;
        setShowAddModal(false);
        restoreVendorModal();
    };

    const updateAddRow = (idx, field, value) => {
        setAddRows((prev) =>
            prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
        );
        if (addError) setAddError('');
    };

    const removeAddRow = (idx) => {
        setAddRows((prev) =>
            prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyEntryRow()]
        );
    };

    const handleSubmitAdd = (e) => {
        e.preventDefault();
        const nonEmpty = addRows.filter(
            (r) =>
                r.nama_penyedia.trim() !== '' ||
                r.tanggal.trim() !== '' ||
                r.no_inv.trim() !== '' ||
                toNumber(r.nilai) > 0
        );
        if (nonEmpty.length === 0) {
            setAddError('Isi minimal 1 baris data hutang.');
            return;
        }
        const missingIdx = nonEmpty.findIndex((r) => r.nama_penyedia.trim() === '');
        if (missingIdx !== -1) {
            setAddError(`Nama penyedia wajib diisi pada baris ${missingIdx + 1}.`);
            return;
        }

        setSubmittingAdd(true);
        setAddError('');
        router.post(
            route('payables.store'),
            { items: nonEmpty },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowAddModal(false);
                    setAddRows([emptyEntryRow()]);
                    restoreVendorModal();
                    fireToast(`${nonEmpty.length} data hutang berhasil disimpan.`);
                },
                onError: (errors) => {
                    const firstMsg = Object.values(errors || {})[0];
                    setAddError(firstMsg || 'Gagal menyimpan data hutang.');
                },
                onFinish: () => setSubmittingAdd(false),
            }
        );
    };

    const openEditModal = (row) => {
        if (activeVendorKey) {
            returnVendorKeyRef.current = activeVendorKey;
            setActiveVendorKey(null);
        }
        setEditingRow(row);
        setEditForm({
            nama_penyedia: row.nama_penyedia || '',
            tanggal: row.tanggal || '',
            no_inv: row.no_inv || '',
            nilai: toInitialDecimalField(row.nilai),
        });
        setEditError('');
    };

    const closeEditModal = () => {
        if (submittingEdit) return;
        setEditingRow(null);
        restoreVendorModal();
    };

    const handleSubmitEdit = (e) => {
        e.preventDefault();
        if (!editingRow) return;
        if (editForm.nama_penyedia.trim() === '') {
            setEditError('Nama penyedia wajib diisi.');
            return;
        }

        setSubmittingEdit(true);
        setEditError('');
        router.put(route('payables.update', editingRow.id), editForm, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingRow(null);
                restoreVendorModal();
                fireToast('Data hutang diperbarui.');
            },
            onError: (errors) => {
                const firstMsg = Object.values(errors || {})[0];
                setEditError(firstMsg || 'Gagal memperbarui data hutang.');
            },
            onFinish: () => setSubmittingEdit(false),
        });
    };

    const handleDelete = (row) => {
        const prevVendorKey = activeVendorKey;
        if (prevVendorKey) {
            setActiveVendorKey(null);
        }
        const detailLabel = `${row.nama_penyedia}${row.no_inv ? ` (${row.no_inv})` : ''}`;

        Swal.fire({
            icon: 'warning',
            title: 'Hapus data hutang ini?',
            text: detailLabel,
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
        }).then((result) => {
            if (!result.isConfirmed) {
                if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                return;
            }
            setDeletingId(row.id);
            router.delete(route('payables.destroy', row.id), {
                preserveScroll: true,
                onSuccess: () => {
                    if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                    fireToast('Data hutang dihapus.');
                },
                onError: () => {
                    if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                },
                onFinish: () => setDeletingId(null),
            });
        });
    };

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">
                    Data Hutang
                </h2>
            }
        >
            <Head title="Data Hutang" />

            <datalist id="payables-vendor-list">
                {(Array.isArray(vendorSuggestions) ? vendorSuggestions : []).map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>

            <div className="pb-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Header & Actions */}
                    <div className="p-4 sm:p-5 lg:p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                                <Wallet className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                                <span className="truncate">Daftar Hutang Penyedia</span>
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                {totalVendors} penyedia · {totalInvoices} invoice · Terhubung otomatis dengan Pengajuan Direksi
                            </p>
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full md:w-auto">
                            <ExportDropdown
                                pdfRoute={route('payables.export.pdf', filterParams)}
                                excelRoute={route('payables.export.excel', filterParams)}
                                className="w-full sm:w-auto min-h-[44px] justify-center"
                            />
                            <PrimaryButton
                                type="button"
                                onClick={() => openAddModal('')}
                                className="w-full sm:w-auto justify-center min-h-[44px] whitespace-nowrap"
                            >
                                <Plus className="w-4 h-4 mr-1.5 shrink-0" aria-hidden="true" />
                                Tambah Data
                            </PrimaryButton>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                            <div className="bg-slate-900 text-white border border-slate-800 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between min-w-0">
                                <div>
                                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                        Total Semua Hutang
                                    </h4>
                                    <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums break-words mt-1.5 leading-snug">
                                        {formatRupiah(totalAll)}
                                    </p>
                                </div>
                                <p className="text-[11px] text-slate-300 mt-3 pt-2.5 border-t border-slate-800 leading-relaxed">
                                    Diperbarui: {formatDateTimeWib(lastUpdated)}
                                </p>
                            </div>

                            <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-row sm:flex-col items-center sm:items-start justify-between gap-3 min-w-0">
                                <div className="min-w-0">
                                    <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                                        Penyedia Berhutang
                                    </h4>
                                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                                        {totalInvoices} invoice tercatat
                                    </p>
                                </div>
                                <div className="flex items-baseline gap-1.5 shrink-0">
                                    <span className="text-3xl sm:text-4xl font-extrabold text-blue-700 tabular-nums">
                                        {totalVendors}
                                    </span>
                                    <span className="text-xs sm:text-sm font-semibold text-slate-600">
                                        Penyedia
                                    </span>
                                </div>
                            </div>

                            <div className="sm:col-span-2 lg:col-span-1 bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col min-w-0">
                                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200">
                                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                                        Berdasarkan Tahun
                                    </h4>
                                    <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                                        {yearEntries.length} tahun
                                    </span>
                                </div>
                                <div className="max-h-36 overflow-y-auto custom-scrollbar pr-0.5 divide-y divide-slate-100">
                                    {yearEntries.map(([year, amount]) => (
                                        <div
                                            key={year}
                                            className="flex items-center justify-between gap-3 py-1.5 text-xs sm:text-sm"
                                        >
                                            <span className="text-slate-700 font-semibold shrink-0 tabular-nums">
                                                {year}
                                            </span>
                                            <span className="font-bold text-slate-900 text-right tabular-nums break-words">
                                                {formatRupiah(amount)}
                                            </span>
                                        </div>
                                    ))}
                                    {yearEntries.length === 0 && (
                                        <div className="text-xs text-slate-600 py-2">
                                            Belum ada rincian tahun.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Filter Panel */}
                        <div className="bg-slate-50 border border-slate-200 p-3.5 sm:p-4 rounded-xl space-y-3">
                            {/* Mobile Quick Search & Filter Toggle */}
                            <div className="flex items-center gap-2 md:hidden">
                                <div className="relative flex-1 min-w-0">
                                    <Search
                                        className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                        aria-hidden="true"
                                    />
                                    <input
                                        type="text"
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                                        placeholder="Cari penyedia atau no. inv..."
                                        aria-label="Cari data hutang"
                                        className="w-full min-h-[44px] pl-9 pr-9 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600"
                                    />
                                    {filterSearch && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFilterSearch('');
                                                applyFilter({ search: '' });
                                            }}
                                            aria-label="Hapus pencarian"
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                                    aria-expanded={mobileFiltersOpen}
                                    className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                                        mobileFiltersOpen || activeAdvancedFilterCount > 0
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                    }`}
                                >
                                    <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span>Filter</span>
                                    {activeAdvancedFilterCount > 0 && (
                                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-white text-blue-700 text-[10px] font-bold tabular-nums">
                                            {activeAdvancedFilterCount}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => applyFilter()}
                                    aria-label="Cari data"
                                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shrink-0 shadow-sm transition-all cursor-pointer"
                                >
                                    <Search className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Filter Grid */}
                            <div
                                className={`${
                                    mobileFiltersOpen
                                        ? 'grid animate-panel-enter pt-2 border-t border-slate-200 md:pt-0 md:border-t-0'
                                        : 'hidden'
                                } md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 items-end`}
                            >
                                <div className="hidden md:block">
                                    <InputLabel value="Cari Penyedia / No. Inv" />
                                    <TextInput
                                        type="text"
                                        className="w-full mt-1"
                                        placeholder="Ketik penyedia atau no. inv..."
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                                    />
                                </div>
                                <div>
                                    <InputLabel value="Filter Tahun" />
                                    <div className="mt-1">
                                        <MultiSelect
                                            options={yearOptions}
                                            value={filterYear}
                                            onChange={setFilterYear}
                                            placeholder="Semua Tahun"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <InputLabel value="Filter Penyedia" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterVendor}
                                            onChange={(val) => setFilterVendor(val)}
                                            options={selectVendorOptions}
                                            placeholder="Semua Penyedia"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <InputLabel value="Urutkan" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterSort}
                                            onChange={(val) => setFilterSort(val)}
                                            searchable={false}
                                            options={[
                                                { value: '', label: 'Nama Penyedia (A-Z)' },
                                                { value: 'terbesar', label: 'Nominal Terbesar' },
                                                { value: 'terkecil', label: 'Nominal Terkecil' },
                                            ]}
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-1">
                                    <PrimaryButton
                                        onClick={() => applyFilter()}
                                        type="button"
                                        className="min-h-[44px] justify-center"
                                    >
                                        Terapkan
                                    </PrimaryButton>
                                    <SecondaryButton
                                        onClick={resetFilter}
                                        type="button"
                                        className="min-h-[44px] justify-center"
                                    >
                                        Reset
                                    </SecondaryButton>
                                </div>
                            </div>
                        </div>

                        {/* Mobile Stacked List (< md): 1 row per penyedia */}
                        <div className="md:hidden border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200 bg-white">
                            {paginatedVendors.length > 0 ? (
                                <>
                                    {paginatedVendors.map((group) => (
                                        <button
                                            key={group.key}
                                            type="button"
                                            onClick={() => setActiveVendorKey(group.key)}
                                            className="w-full text-left px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 leading-snug break-words">
                                                    {group.name}
                                                </p>
                                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                    Tahun {group.yearsLabel} · {group.items.length} inv
                                                    {group.latestDate
                                                        ? ` · ${dayjs(group.latestDate).format('DD MMM YYYY')}`
                                                        : ''}
                                                </p>
                                            </div>
                                            <div className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
                                                <span className="text-sm font-bold text-slate-900 whitespace-nowrap">
                                                    {formatRupiah(group.total)}
                                                </span>
                                                <ChevronRight
                                                    className="w-4 h-4 text-slate-600"
                                                    aria-hidden="true"
                                                />
                                            </div>
                                        </button>
                                    ))}
                                    <div className="px-4 py-3 bg-slate-50 flex items-center justify-between gap-2 tabular-nums">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                            Total ({rows.length} inv)
                                        </span>
                                        <span className="text-sm font-black text-blue-700">
                                            {formatRupiah(totalAll)}
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <EmptyHutangState
                                    hasAnyFilter={hasAnyFilter}
                                    onReset={resetFilter}
                                    onAdd={() => openAddModal('')}
                                />
                            )}
                        </div>

                        {/* Desktop & Tablet Table (md+): 1 row per penyedia, matches Pengajuan Direksi + Tahun */}
                        <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                    <tr>
                                        <th className="px-4 py-3.5 w-12 text-center">No</th>
                                        <th className="px-4 py-3.5">Nama Penyedia</th>
                                        <th className="px-4 py-3.5 w-32 whitespace-nowrap">Tahun</th>
                                        <th className="px-4 py-3.5 text-center w-24 whitespace-nowrap">
                                            Invoice
                                        </th>
                                        <th className="px-4 py-3.5 w-36 whitespace-nowrap">
                                            Tgl Terbaru
                                        </th>
                                        <th className="px-4 py-3.5 text-right w-48 whitespace-nowrap">
                                            Total Nilai
                                        </th>
                                        <th className="px-3 py-3.5 w-10" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 bg-white">
                                    {paginatedVendors.length > 0 ? (
                                        paginatedVendors.map((group, idx) => (
                                            <tr
                                                key={group.key}
                                                tabIndex={0}
                                                onClick={() => setActiveVendorKey(group.key)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        setActiveVendorKey(group.key);
                                                    }
                                                }}
                                                className="hover:bg-slate-100 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                                            >
                                                <td className="px-4 py-3.5 text-center text-xs text-slate-600 tabular-nums">
                                                    {(currentPage - 1) * itemsPerPage + idx + 1}
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">
                                                    {group.name}
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-700 whitespace-nowrap tabular-nums">
                                                    {group.yearsLabel}
                                                </td>
                                                <td className="px-4 py-3.5 text-center text-slate-700 font-medium whitespace-nowrap tabular-nums">
                                                    {group.items.length} inv
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                    {group.latestDate
                                                        ? dayjs(group.latestDate).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(group.total)}
                                                </td>
                                                <td className="px-3 py-3.5 text-right text-slate-600">
                                                    <ChevronRight
                                                        className="w-4 h-4 inline-block"
                                                        aria-hidden="true"
                                                    />
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={7} className="p-6">
                                                <EmptyHutangState
                                                    hasAnyFilter={hasAnyFilter}
                                                    onReset={resetFilter}
                                                    onAdd={() => openAddModal('')}
                                                />
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                                {paginatedVendors.length > 0 && (
                                    <tfoot>
                                        <tr className="bg-slate-50 border-t-2 border-slate-200 tabular-nums">
                                            <td
                                                colSpan={3}
                                                className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-slate-700"
                                            >
                                                Total ({groupedVendors.length} penyedia)
                                            </td>
                                            <td className="px-4 py-3 text-center text-xs font-bold text-slate-800 whitespace-nowrap">
                                                {rows.length} inv
                                            </td>
                                            <td />
                                            <td className="px-4 py-3 text-right text-sm font-black text-blue-700 whitespace-nowrap">
                                                {formatRupiah(totalAll)}
                                            </td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </div>

                    {groupedVendors.length > 0 && (
                        <ClientPagination
                            total={groupedVendors.length}
                            itemsPerPage={itemsPerPage}
                            currentPage={currentPage}
                            onPageChange={setCurrentPage}
                        />
                    )}
                </div>
            </div>

            {/* Modal Rincian Invoice per Penyedia */}
            <Modal
                show={Boolean(activeGroup)}
                maxWidth="3xl"
                onClose={() => setActiveVendorKey(null)}
            >
                {activeGroup && (
                    <div className="p-4 sm:p-6 space-y-4">
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                            <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
                                    Data Hutang Penyedia
                                </span>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug break-words">
                                    {activeGroup.name}
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                    {activeGroup.items.length} inv · Tahun {activeGroup.yearsLabel} · Total{' '}
                                    <span className="font-bold text-blue-700">
                                        {formatRupiah(activeGroup.total)}
                                    </span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveVendorKey(null)}
                                aria-label="Tutup rincian"
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="max-h-[54vh] overflow-y-auto border border-slate-200 rounded-xl">
                            <div className="hidden sm:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 sticky top-0">
                                        <tr>
                                            <th className="px-3.5 py-2.5 w-10 text-center">No</th>
                                            <th className="px-3.5 py-2.5 w-20 whitespace-nowrap">
                                                Tahun
                                            </th>
                                            <th className="px-3.5 py-2.5 whitespace-nowrap">
                                                Tanggal
                                            </th>
                                            <th className="px-3.5 py-2.5">No. Inv</th>
                                            <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                Nilai
                                            </th>
                                            <th className="px-3.5 py-2.5 text-center w-24">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {activeGroup.items.map((row, idx) => (
                                            <tr key={row.id} className="hover:bg-slate-50">
                                                <td className="px-3.5 py-2.5 text-center text-xs text-slate-600 tabular-nums">
                                                    {idx + 1}
                                                </td>
                                                <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                                                    {row.tahun || '-'}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                    {row.tanggal
                                                        ? dayjs(row.tanggal).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-slate-800 tabular-nums">
                                                    {row.no_inv || '-'}
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                    {formatRupiah(row.nilai)}
                                                </td>
                                                <td className="px-3 py-1.5 text-center whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(row)}
                                                            title="Edit"
                                                            aria-label={`Edit invoice ${row.no_inv || idx + 1}`}
                                                            className="p-1.5 text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={deletingId === row.id}
                                                            onClick={() => handleDelete(row)}
                                                            title="Hapus"
                                                            aria-label={`Hapus invoice ${row.no_inv || idx + 1}`}
                                                            className="p-1.5 text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-slate-50 border-t border-slate-300 tabular-nums">
                                            <td
                                                colSpan={4}
                                                className="px-3.5 py-2.5 text-right text-xs font-bold uppercase text-slate-700"
                                            >
                                                Total
                                            </td>
                                            <td className="px-3.5 py-2.5 text-right font-black text-blue-700 whitespace-nowrap">
                                                {formatRupiah(activeGroup.total)}
                                            </td>
                                            <td />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            <div className="block sm:hidden divide-y divide-slate-200 bg-white">
                                {activeGroup.items.map((row, idx) => (
                                    <div key={row.id} className="p-3.5 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-xs text-slate-700 tabular-nums min-w-0">
                                                <span className="font-semibold text-slate-900 block">
                                                    {row.no_inv || `Invoice ${idx + 1}`}
                                                </span>
                                                <span>
                                                    {row.tahun ? `Tahun ${row.tahun} · ` : ''}
                                                    {row.tanggal
                                                        ? dayjs(row.tanggal).format('DD MMM YYYY')
                                                        : '-'}
                                                </span>
                                            </p>
                                            <span className="text-xs font-bold text-slate-900 whitespace-nowrap tabular-nums shrink-0">
                                                {formatRupiah(row.nilai)}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(row)}
                                                className="flex-1 min-h-[44px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                            >
                                                <Edit className="w-3.5 h-3.5 text-blue-700" />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={deletingId === row.id}
                                                onClick={() => handleDelete(row)}
                                                aria-label={`Hapus invoice ${row.no_inv || idx + 1}`}
                                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                <div className="px-3.5 py-2.5 bg-slate-50 flex items-center justify-between tabular-nums">
                                    <span className="text-xs font-bold uppercase text-slate-700">
                                        Total
                                    </span>
                                    <span className="text-sm font-black text-blue-700">
                                        {formatRupiah(activeGroup.total)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => openAddModal(activeGroup.name)}
                                className="min-h-[44px] px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                <span>Tambah Invoice</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveVendorKey(null)}
                                className="min-h-[44px] px-5 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Modal Tambah Data Hutang (Multi-baris) */}
            <Modal show={showAddModal} maxWidth="4xl" onClose={closeAddModal}>
                <form onSubmit={handleSubmitAdd} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <div>
                            <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                Tambah Data Hutang
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5">
                                Data yang disimpan langsung tersinkronisasi ke Pengajuan Direksi. Tahun mengikuti tanggal invoice.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={closeAddModal}
                            aria-label="Tutup modal tambah"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1 custom-scrollbar">
                        <div className="hidden md:grid md:grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            <div className="col-span-4">Nama Penyedia</div>
                            <div className="col-span-3">Tanggal (Tahun)</div>
                            <div className="col-span-2">No. Inv</div>
                            <div className="col-span-2 text-right">Nilai (Rp)</div>
                            <div className="col-span-1" />
                        </div>

                        {addRows.map((row, idx) => (
                            <div
                                key={idx}
                                className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 md:p-0 bg-slate-50 md:bg-transparent border border-slate-200 md:border-0 rounded-xl items-center"
                            >
                                <div className="md:col-span-4">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Nama Penyedia
                                    </label>
                                    <input
                                        type="text"
                                        list="payables-vendor-list"
                                        value={row.nama_penyedia}
                                        onChange={(e) =>
                                            updateAddRow(idx, 'nama_penyedia', e.target.value)
                                        }
                                        placeholder="Nama penyedia"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                    />
                                </div>
                                <div className="md:col-span-3">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Tanggal (Tahun)
                                    </label>
                                    <input
                                        type="date"
                                        value={row.tanggal}
                                        onChange={(e) =>
                                            updateAddRow(idx, 'tanggal', e.target.value)
                                        }
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        No. Inv
                                    </label>
                                    <input
                                        type="text"
                                        value={row.no_inv}
                                        onChange={(e) =>
                                            updateAddRow(idx, 'no_inv', e.target.value)
                                        }
                                        placeholder="No. inv"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Nilai (Rp)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={row.nilai}
                                        onChange={(e) =>
                                            updateAddRow(
                                                idx,
                                                'nilai',
                                                formatDigitsId(e.target.value, true)
                                            )
                                        }
                                        placeholder="0"
                                        className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div className="md:col-span-1 flex justify-end md:justify-center">
                                    <button
                                        type="button"
                                        onClick={() => removeAddRow(idx)}
                                        aria-label={`Hapus baris ${idx + 1}`}
                                        className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] inline-flex items-center justify-center text-red-700 hover:bg-red-600 hover:text-white bg-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <button
                            type="button"
                            onClick={() =>
                                setAddRows((prev) => [
                                    ...prev,
                                    emptyEntryRow(prev[prev.length - 1]?.nama_penyedia || ''),
                                ])
                            }
                            className="min-h-[44px] sm:min-h-[38px] px-3.5 bg-white hover:bg-slate-100 text-blue-700 border border-blue-600 text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                        <div className="text-right tabular-nums">
                            <span className="text-xs font-semibold text-slate-600 mr-1.5">
                                Total:
                            </span>
                            <span className="text-sm sm:text-base font-black text-slate-900">
                                {formatRupiah(batchTotal)}
                            </span>
                        </div>
                    </div>

                    {addError && (
                        <p className="text-xs font-semibold text-red-700 bg-white border border-red-700 rounded-xl px-3 py-2">
                            {addError}
                        </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            disabled={submittingAdd}
                            onClick={closeAddModal}
                            className="min-h-[44px] px-4 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={submittingAdd}
                            className="min-h-[44px] px-5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                        >
                            {submittingAdd ? 'Menyimpan...' : 'Simpan'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Edit Data Hutang */}
            <Modal show={Boolean(editingRow)} maxWidth="lg" onClose={closeEditModal}>
                <form onSubmit={handleSubmitEdit} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                            Edit Data Hutang
                        </h3>
                        <button
                            type="button"
                            onClick={closeEditModal}
                            aria-label="Tutup modal edit"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Nama Penyedia
                            </label>
                            <input
                                type="text"
                                list="payables-vendor-list"
                                value={editForm.nama_penyedia}
                                onChange={(e) => {
                                    setEditForm((prev) => ({
                                        ...prev,
                                        nama_penyedia: e.target.value,
                                    }));
                                    if (editError) setEditError('');
                                }}
                                className="w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Tanggal
                                    </label>
                                    {extractYear(editForm.tanggal) && (
                                        <span className="text-[11px] font-semibold text-blue-700 tabular-nums">
                                            Tahun: {extractYear(editForm.tanggal)}
                                        </span>
                                    )}
                                </div>
                                <input
                                    type="date"
                                    value={editForm.tanggal}
                                    onChange={(e) =>
                                        setEditForm((prev) => ({
                                            ...prev,
                                            tanggal: e.target.value,
                                        }))
                                    }
                                    className="w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    No. Inv
                                </label>
                                <input
                                    type="text"
                                    value={editForm.no_inv}
                                    onChange={(e) =>
                                        setEditForm((prev) => ({
                                            ...prev,
                                            no_inv: e.target.value,
                                        }))
                                    }
                                    placeholder="No. inv"
                                    className="w-full min-h-[44px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Nilai (Rp)
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                value={editForm.nilai}
                                onChange={(e) =>
                                    setEditForm((prev) => ({
                                        ...prev,
                                        nilai: formatDigitsId(e.target.value, true),
                                    }))
                                }
                                placeholder="0"
                                className="w-full min-h-[44px] px-3 text-sm text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                            />
                        </div>
                    </div>

                    {editError && (
                        <p className="text-xs font-semibold text-red-700 bg-white border border-red-700 rounded-xl px-3 py-2">
                            {editError}
                        </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            disabled={submittingEdit}
                            onClick={closeEditModal}
                            className="min-h-[44px] px-4 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={submittingEdit}
                            className="min-h-[44px] px-5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50"
                        >
                            {submittingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </button>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

function EmptyHutangState({ hasAnyFilter, onReset, onAdd }) {
    return (
        <div className="px-4 py-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700">
                {hasAnyFilter
                    ? 'Tidak ada data hutang yang cocok dengan filter.'
                    : 'Belum ada data hutang tercatat.'}
            </p>
            <div className="flex items-center justify-center gap-2">
                {hasAnyFilter ? (
                    <SecondaryButton
                        type="button"
                        onClick={onReset}
                        className="min-h-[44px]"
                    >
                        Reset Filter
                    </SecondaryButton>
                ) : (
                    <PrimaryButton
                        type="button"
                        onClick={onAdd}
                        className="min-h-[44px]"
                    >
                        <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                        Tambah Data Hutang
                    </PrimaryButton>
                )}
            </div>
        </div>
    );
}

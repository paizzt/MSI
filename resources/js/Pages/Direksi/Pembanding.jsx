import React, { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import CustomSelect from '@/Components/CustomSelect';
import TextInput from '@/Components/TextInput';
import Swal from 'sweetalert2';
import {
    formatDigitsId,
    formatRupiah,
    toInitialDecimalField,
    toNumber,
} from '@/Utils/direksiFormat';
import {
    ArrowLeft,
    ChevronRight,
    Edit,
    Plus,
    Search,
    SlidersHorizontal,
    Trash2,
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
    nilai_inv: '',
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

export default function Pembanding({
    auth,
    comparisons = [],
    summary = {
        hutang_count: 0,
        hutang_vendors: 0,
        hutang_total: 0,
        cn_count: 0,
        cn_vendors: 0,
        cn_inv_total: 0,
        cn_total: 0,
    },
    filteredInvTotal = 0,
    filteredTotal = 0,
    vendorOptions = [],
    vendorSuggestions = [],
    outletSuggestions = [],
    canBackToPengajuan = false,
    filters = { category: 'hutang', search: '', vendor: '' },
}) {
    const currentAuth = auth || usePage().props.auth;
    const category = filters.category === 'cn' ? 'cn' : 'hutang';
    const isCn = category === 'cn';

    const [search, setSearch] = useState(filters.search || '');
    const [vendor, setVendor] = useState(filters.vendor || '');
    const [showFilters, setShowFilters] = useState(Boolean(filters.vendor));

    const [activeVendorKey, setActiveVendorKey] = useState(null);
    const returnVendorKeyRef = useRef(null);

    const [showAddModal, setShowAddModal] = useState(false);
    const [addCategory, setAddCategory] = useState(category);
    const [addRows, setAddRows] = useState([emptyEntryRow()]);
    const [addError, setAddError] = useState('');
    const [submittingAdd, setSubmittingAdd] = useState(false);

    const [editingRow, setEditingRow] = useState(null);
    const [editForm, setEditForm] = useState({
        category: 'hutang',
        nama_penyedia: '',
        tanggal: '',
        no_inv: '',
        nilai_inv: '',
        nilai: '',
    });
    const [editError, setEditError] = useState('');
    const [submittingEdit, setSubmittingEdit] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    const addIsCn = addCategory === 'cn';
    const editIsCn = editForm.category === 'cn';

    useEffect(() => {
        setSearch(filters.search || '');
        setVendor(filters.vendor || '');
        setShowFilters(Boolean(filters.vendor));
    }, [filters.category, filters.search, filters.vendor]);

    useEffect(() => {
        const current = filters.search || '';
        if (search === current) return;
        const timer = setTimeout(() => {
            router.get(
                route('direksi.pembanding.index'),
                { category, search, vendor },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [search, category]);

    const rows = Array.isArray(comparisons) ? comparisons : comparisons?.data || [];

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
                    invTotal: 0,
                    total: 0,
                    latestDate: null,
                });
            }
            const group = map.get(key);
            group.items.push(row);
            group.invTotal = round2(group.invTotal + toNumber(row?.nilai_inv));
            group.total = round2(group.total + toNumber(row?.nilai));
            if (row?.tanggal && (!group.latestDate || row.tanggal > group.latestDate)) {
                group.latestDate = row.tanggal;
            }
        });
        return Array.from(map.values()).sort((a, b) =>
            a.name.localeCompare(b.name, 'id', { sensitivity: 'base' })
        );
    }, [rows]);

    const activeGroup = useMemo(() => {
        if (!activeVendorKey) return null;
        return groupedVendors.find((g) => g.key === activeVendorKey) || null;
    }, [activeVendorKey, groupedVendors]);

    useEffect(() => {
        if (activeVendorKey && !activeGroup) {
            setActiveVendorKey(null);
        }
    }, [activeVendorKey, activeGroup]);

    const activeInvoiceCount = isCn ? summary.cn_count || 0 : summary.hutang_count || 0;
    const activeVendorCount = isCn ? summary.cn_vendors || 0 : summary.hutang_vendors || 0;
    const activeTotal = isCn ? summary.cn_total || 0 : summary.hutang_total || 0;
    const hasActiveFilters = Boolean(search || vendor);

    const selectVendorOptions = useMemo(
        () => [
            { value: '', label: isCn ? 'Semua Outlet' : 'Semua Penyedia' },
            ...vendorOptions.map((name) => ({ value: name, label: name })),
        ],
        [vendorOptions, isCn]
    );

    const batchInvTotal = useMemo(
        () => round2(addRows.reduce((sum, r) => sum + toNumber(r.nilai_inv), 0)),
        [addRows]
    );
    const batchTotal = useMemo(
        () => round2(addRows.reduce((sum, r) => sum + toNumber(r.nilai), 0)),
        [addRows]
    );

    const navigate = (overrides = {}) => {
        router.get(
            route('direksi.pembanding.index'),
            {
                category: overrides.category !== undefined ? overrides.category : category,
                search: overrides.search !== undefined ? overrides.search : search,
                vendor: overrides.vendor !== undefined ? overrides.vendor : vendor,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSwitchCategory = (nextCat) => {
        setActiveVendorKey(null);
        returnVendorKeyRef.current = null;
        setSearch('');
        setVendor('');
        setShowFilters(false);
        navigate({ category: nextCat, search: '', vendor: '' });
    };

    const handleResetFilters = () => {
        setSearch('');
        setVendor('');
        navigate({ search: '', vendor: '' });
    };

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
        setAddCategory(category);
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
        const nonEmpty = addRows.filter((r) =>
            addIsCn
                ? r.nama_penyedia.trim() !== '' || toNumber(r.nilai_inv) > 0 || toNumber(r.nilai) > 0
                : r.nama_penyedia.trim() !== '' ||
                  r.tanggal.trim() !== '' ||
                  r.no_inv.trim() !== '' ||
                  toNumber(r.nilai) > 0
        );
        if (nonEmpty.length === 0) {
            setAddError('Isi minimal 1 baris data pembanding.');
            return;
        }
        const missingIdx = nonEmpty.findIndex((r) => r.nama_penyedia.trim() === '');
        if (missingIdx !== -1) {
            setAddError(
                `${addIsCn ? 'Nama outlet' : 'Nama penyedia'} wajib diisi pada baris ${missingIdx + 1}.`
            );
            return;
        }

        setSubmittingAdd(true);
        setAddError('');
        router.post(
            route('direksi.pembanding.store'),
            { category: addCategory, items: nonEmpty },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowAddModal(false);
                    setAddRows([emptyEntryRow()]);
                    restoreVendorModal();
                    fireToast(`${nonEmpty.length} data berhasil disimpan.`);
                },
                onError: (errors) => {
                    const firstMsg = Object.values(errors || {})[0];
                    setAddError(firstMsg || 'Gagal menyimpan data.');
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
            category: row.category === 'cn' ? 'cn' : 'hutang',
            nama_penyedia: row.nama_penyedia || '',
            tanggal: row.tanggal || '',
            no_inv: row.no_inv || '',
            nilai_inv: toInitialDecimalField(row.nilai_inv),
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
            setEditError(editIsCn ? 'Nama outlet wajib diisi.' : 'Nama penyedia wajib diisi.');
            return;
        }

        setSubmittingEdit(true);
        setEditError('');
        router.put(route('direksi.pembanding.update', editingRow.id), editForm, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingRow(null);
                restoreVendorModal();
                fireToast('Data diperbarui.');
            },
            onError: (errors) => {
                const firstMsg = Object.values(errors || {})[0];
                setEditError(firstMsg || 'Gagal memperbarui data.');
            },
            onFinish: () => setSubmittingEdit(false),
        });
    };

    const handleDelete = (row) => {
        const prevVendorKey = activeVendorKey;
        if (prevVendorKey) {
            setActiveVendorKey(null);
        }
        const detailLabel =
            row.category === 'cn'
                ? `${row.nama_penyedia} (${formatRupiah(row.nilai)})`
                : `${row.nama_penyedia}${row.no_inv ? ` (${row.no_inv})` : ''}`;

        Swal.fire({
            icon: 'warning',
            title: 'Hapus data ini?',
            text: detailLabel,
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#b91c1c',
            cancelButtonColor: '#475569',
        }).then((result) => {
            if (!result.isConfirmed) {
                if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                return;
            }
            setDeletingId(row.id);
            router.delete(route('direksi.pembanding.destroy', row.id), {
                preserveScroll: true,
                onSuccess: () => {
                    if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                    fireToast('Data dihapus.');
                },
                onError: () => {
                    if (prevVendorKey) setActiveVendorKey(prevVendorKey);
                },
                onFinish: () => setDeletingId(null),
            });
        });
    };

    const tabs = [
        { key: 'hutang', label: 'Hutang', count: summary.hutang_vendors || 0 },
        { key: 'cn', label: 'CN', count: summary.cn_vendors || 0 },
    ];

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">
                    Daftar Hutang & CN
                </h2>
            }
        >
            <Head title="Daftar Hutang & CN - Direksi" />

            <datalist id="pembanding-vendor-list">
                {vendorSuggestions.map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>
            <datalist id="pembanding-outlet-list">
                {outletSuggestions.map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>

            <div className="w-full py-2 space-y-4">
                {/* Clean White Top Bar */}
                <div className="bg-white text-slate-900 rounded-2xl px-4 py-4 sm:px-6 sm:py-5 border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        {canBackToPengajuan && (
                            <Link
                                href={route('direksi.pengajuan')}
                                aria-label="Kembali ke Pengajuan Direksi"
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                        )}
                        <h1 className="text-lg font-bold text-slate-900 truncate">
                            Daftar Hutang & CN
                        </h1>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-6 tabular-nums">
                            <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                    {isCn ? 'Outlet' : 'Penyedia'}
                                </span>
                                <span className="text-xl sm:text-2xl font-black text-slate-900 block mt-0.5">
                                    {activeVendorCount}
                                    <span className="text-xs font-semibold text-slate-600 ml-1.5">
                                        ({activeInvoiceCount} {isCn ? 'data' : 'inv'})
                                    </span>
                                </span>
                            </div>
                            {isCn && (
                                <div className="hidden sm:block min-w-0 border-l border-slate-200 pl-6">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                        Total INV
                                    </span>
                                    <span className="text-base sm:text-lg font-bold text-slate-900 block mt-0.5 whitespace-nowrap">
                                        {formatRupiah(summary.cn_inv_total || 0)}
                                    </span>
                                </div>
                            )}
                            <div className="min-w-0 border-l border-slate-200 pl-4 sm:pl-6 text-right sm:text-left">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                    {isCn ? 'Total CN' : 'Total Nilai'}
                                </span>
                                <span className="text-base sm:text-xl font-black text-blue-700 block mt-0.5 break-words">
                                    {formatRupiah(activeTotal)}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => openAddModal('')}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span>Tambah Data</span>
                        </button>
                    </div>
                </div>

                {/* Unified Toolbar + Grouped List */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="p-3.5 sm:p-5 border-b border-slate-200 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                            <div
                                role="tablist"
                                aria-label="Kategori data pembanding"
                                className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5"
                            >
                                {tabs.map((tab) => {
                                    const isActive = category === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => handleSwitchCategory(tab.key)}
                                            className={`min-h-[44px] lg:min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 tabular-nums ${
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
                                        placeholder={
                                            isCn
                                                ? 'Cari nama outlet...'
                                                : 'Cari penyedia atau no. inv...'
                                        }
                                        aria-label={isCn ? 'Cari outlet CN' : 'Cari data hutang'}
                                        className="w-full min-h-[44px] lg:min-h-[40px] pl-9 pr-9 text-sm rounded-xl border-slate-300"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearch('');
                                                navigate({ search: '' });
                                            }}
                                            aria-label="Hapus pencarian"
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                                {vendorOptions.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setShowFilters((v) => !v)}
                                        aria-expanded={showFilters}
                                        className={`min-h-[44px] lg:min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 border shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                            vendor || showFilters
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                                        <span className="hidden sm:inline">Filter</span>
                                        {vendor && <span className="tabular-nums">(1)</span>}
                                    </button>
                                )}
                            </div>
                        </div>

                        {showFilters && vendorOptions.length > 0 && (
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-slate-100">
                                <div className="sm:w-72">
                                    <CustomSelect
                                        value={vendor}
                                        onChange={(val) => {
                                            setVendor(val);
                                            navigate({ vendor: val });
                                        }}
                                        options={selectVendorOptions}
                                    />
                                </div>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        className="min-h-[44px] lg:min-h-[40px] px-4 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                                    >
                                        Reset
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Mobile Stacked List (1 row per supplier / outlet) */}
                    <div className="block md:hidden divide-y divide-slate-200">
                        {groupedVendors.length > 0 ? (
                            <>
                                {groupedVendors.map((group) => (
                                    <button
                                        key={group.key}
                                        type="button"
                                        onClick={() => setActiveVendorKey(group.key)}
                                        className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-slate-900 leading-snug">
                                                {group.name}
                                            </p>
                                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                {isCn
                                                    ? `${group.items.length} data · INV ${formatRupiah(group.invTotal)}`
                                                    : `${group.items.length} inv${
                                                          group.latestDate
                                                              ? ` · ${dayjs(group.latestDate).format('DD MMM YYYY')}`
                                                              : ''
                                                      }`}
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
                                <div className="px-4 py-3 bg-slate-50 space-y-1 tabular-nums">
                                    {isCn && (
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                            <span className="font-semibold text-slate-600">
                                                Total INV
                                            </span>
                                            <span className="font-bold text-slate-900">
                                                {formatRupiah(filteredInvTotal)}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                            {isCn
                                                ? `Total CN (${rows.length} data)`
                                                : `Total (${rows.length} inv)`}
                                        </span>
                                        <span className="text-sm font-black text-blue-700">
                                            {formatRupiah(filteredTotal)}
                                        </span>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <EmptyPembandingState
                                hasActiveFilters={hasActiveFilters}
                                onReset={handleResetFilters}
                                onAdd={() => openAddModal('')}
                            />
                        )}
                    </div>

                    {/* Desktop Table (1 row per supplier / outlet) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                <tr>
                                    <th className="px-4 py-3 w-12 text-center">No</th>
                                    <th className="px-4 py-3">
                                        {isCn ? 'Nama Outlet' : 'Nama Penyedia'}
                                    </th>
                                    <th className="px-4 py-3 text-center w-24 whitespace-nowrap">
                                        {isCn ? 'Data' : 'Invoice'}
                                    </th>
                                    {isCn ? (
                                        <>
                                            <th className="px-4 py-3 text-right w-44 whitespace-nowrap">
                                                Nilai INV
                                            </th>
                                            <th className="px-4 py-3 text-right w-44 whitespace-nowrap">
                                                Nilai CN
                                            </th>
                                        </>
                                    ) : (
                                        <>
                                            <th className="px-4 py-3 w-36 whitespace-nowrap">
                                                Tgl Terbaru
                                            </th>
                                            <th className="px-4 py-3 text-right w-48 whitespace-nowrap">
                                                Total Nilai
                                            </th>
                                        </>
                                    )}
                                    <th className="px-3 py-3 w-10" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {groupedVendors.length > 0 ? (
                                    groupedVendors.map((group, idx) => (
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
                                                {idx + 1}
                                            </td>
                                            <td className="px-4 py-3.5 font-semibold text-slate-900">
                                                {group.name}
                                            </td>
                                            <td className="px-4 py-3.5 text-center text-slate-700 font-medium whitespace-nowrap tabular-nums">
                                                {group.items.length} {isCn ? 'data' : 'inv'}
                                            </td>
                                            {isCn ? (
                                                <>
                                                    <td className="px-4 py-3.5 text-right text-slate-800 whitespace-nowrap tabular-nums">
                                                        {formatRupiah(group.invTotal)}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                        {formatRupiah(group.total)}
                                                    </td>
                                                </>
                                            ) : (
                                                <>
                                                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                        {group.latestDate
                                                            ? dayjs(group.latestDate).format(
                                                                  'DD MMM YYYY'
                                                              )
                                                            : '-'}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                        {formatRupiah(group.total)}
                                                    </td>
                                                </>
                                            )}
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
                                        <td colSpan={6} className="p-6">
                                            <EmptyPembandingState
                                                hasActiveFilters={hasActiveFilters}
                                                onReset={handleResetFilters}
                                                onAdd={() => openAddModal('')}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            {groupedVendors.length > 0 && (
                                <tfoot>
                                    <tr className="bg-slate-50 border-t-2 border-slate-200 tabular-nums">
                                        <td
                                            colSpan={2}
                                            className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-slate-700"
                                        >
                                            Total ({groupedVendors.length}{' '}
                                            {isCn ? 'outlet' : 'penyedia'})
                                        </td>
                                        <td className="px-4 py-3 text-center text-xs font-bold text-slate-800 whitespace-nowrap">
                                            {rows.length} {isCn ? 'data' : 'inv'}
                                        </td>
                                        {isCn ? (
                                            <td className="px-4 py-3 text-right text-sm font-bold text-slate-900 whitespace-nowrap">
                                                {formatRupiah(filteredInvTotal)}
                                            </td>
                                        ) : (
                                            <td />
                                        )}
                                        <td className="px-4 py-3 text-right text-sm font-black text-blue-700 whitespace-nowrap">
                                            {formatRupiah(filteredTotal)}
                                        </td>
                                        <td />
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Detail untuk 1 Penyedia / Outlet */}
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
                                    {isCn ? 'Data CN' : 'Data Hutang'}
                                </span>
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                    {activeGroup.name}
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                    {isCn ? (
                                        <>
                                            {activeGroup.items.length} data · INV{' '}
                                            <span className="font-semibold text-slate-900">
                                                {formatRupiah(activeGroup.invTotal)}
                                            </span>{' '}
                                            · CN{' '}
                                            <span className="font-bold text-blue-700">
                                                {formatRupiah(activeGroup.total)}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            {activeGroup.items.length} inv · Total{' '}
                                            <span className="font-bold text-blue-700">
                                                {formatRupiah(activeGroup.total)}
                                            </span>
                                        </>
                                    )}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveVendorKey(null)}
                                aria-label="Tutup"
                                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="max-h-[54vh] overflow-y-auto border border-slate-200 rounded-xl">
                            <div className="hidden sm:block overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 sticky top-0">
                                        <tr>
                                            <th className="px-3.5 py-2.5 w-10 text-center">No</th>
                                            {isCn ? (
                                                <>
                                                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                        Nilai INV
                                                    </th>
                                                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                        Nilai CN
                                                    </th>
                                                </>
                                            ) : (
                                                <>
                                                    <th className="px-3.5 py-2.5 whitespace-nowrap">
                                                        Tanggal
                                                    </th>
                                                    <th className="px-3.5 py-2.5">No. Inv</th>
                                                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                        Nilai
                                                    </th>
                                                </>
                                            )}
                                            <th className="px-3.5 py-2.5 text-center w-24">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {activeGroup.items.map((row, idx) => (
                                            <tr key={row.id} className="hover:bg-slate-50">
                                                <td className="px-3.5 py-2.5 text-center text-xs text-slate-600 tabular-nums">
                                                    {idx + 1}
                                                </td>
                                                {isCn ? (
                                                    <>
                                                        <td className="px-3.5 py-2.5 text-right text-slate-800 whitespace-nowrap tabular-nums">
                                                            {formatRupiah(row.nilai_inv)}
                                                        </td>
                                                        <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                            {formatRupiah(row.nilai)}
                                                        </td>
                                                    </>
                                                ) : (
                                                    <>
                                                        <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                            {row.tanggal
                                                                ? dayjs(row.tanggal).format(
                                                                      'DD MMM YYYY'
                                                                  )
                                                                : '-'}
                                                        </td>
                                                        <td className="px-3.5 py-2.5 text-slate-800 tabular-nums">
                                                            {row.no_inv || '-'}
                                                        </td>
                                                        <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                            {formatRupiah(row.nilai)}
                                                        </td>
                                                    </>
                                                )}
                                                <td className="px-3 py-1.5 text-center whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(row)}
                                                            title="Edit"
                                                            aria-label={`Edit baris ${idx + 1}`}
                                                            className="p-1.5 text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
                                                        >
                                                            <Edit className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={deletingId === row.id}
                                                            onClick={() => handleDelete(row)}
                                                            title="Hapus"
                                                            aria-label={`Hapus baris ${idx + 1}`}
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
                                            {isCn ? (
                                                <>
                                                    <td className="px-3.5 py-2.5 text-center text-xs font-bold uppercase text-slate-700">
                                                        Total
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">
                                                        {formatRupiah(activeGroup.invTotal)}
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-black text-blue-700 whitespace-nowrap">
                                                        {formatRupiah(activeGroup.total)}
                                                    </td>
                                                    <td />
                                                </>
                                            ) : (
                                                <>
                                                    <td
                                                        colSpan={3}
                                                        className="px-3.5 py-2.5 text-right text-xs font-bold uppercase text-slate-700"
                                                    >
                                                        Total
                                                    </td>
                                                    <td className="px-3.5 py-2.5 text-right font-black text-blue-700 whitespace-nowrap">
                                                        {formatRupiah(activeGroup.total)}
                                                    </td>
                                                    <td />
                                                </>
                                            )}
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            <div className="block sm:hidden divide-y divide-slate-200 bg-white">
                                {activeGroup.items.map((row, idx) => (
                                    <div key={row.id} className="p-3.5 space-y-2">
                                        {isCn ? (
                                            <div className="flex items-start justify-between gap-2 tabular-nums">
                                                <div className="min-w-0">
                                                    <span className="text-[11px] font-semibold text-slate-600 block">
                                                        Nilai INV
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-900 block">
                                                        {formatRupiah(row.nilai_inv)}
                                                    </span>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="text-[11px] font-semibold text-slate-600 block">
                                                        Nilai CN
                                                    </span>
                                                    <span className="text-xs font-bold text-slate-900 block">
                                                        {formatRupiah(row.nilai)}
                                                    </span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-xs text-slate-700 tabular-nums min-w-0">
                                                    <span className="font-semibold text-slate-900 block">
                                                        {row.no_inv || `Invoice ${idx + 1}`}
                                                    </span>
                                                    <span>
                                                        {row.tanggal
                                                            ? dayjs(row.tanggal).format(
                                                                  'DD MMM YYYY'
                                                              )
                                                            : '-'}
                                                    </span>
                                                </p>
                                                <span className="text-xs font-bold text-slate-900 whitespace-nowrap tabular-nums shrink-0">
                                                    {formatRupiah(row.nilai)}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(row)}
                                                className="flex-1 min-h-[40px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                            >
                                                <Edit className="w-3.5 h-3.5 text-blue-700" />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={deletingId === row.id}
                                                onClick={() => handleDelete(row)}
                                                aria-label={`Hapus baris ${idx + 1}`}
                                                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                <div className="px-3.5 py-2.5 bg-slate-50 space-y-1 tabular-nums">
                                    {isCn && (
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-semibold text-slate-600">
                                                Total INV
                                            </span>
                                            <span className="font-bold text-slate-900">
                                                {formatRupiah(activeGroup.invTotal)}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold uppercase text-slate-700">
                                            {isCn ? 'Total CN' : 'Total'}
                                        </span>
                                        <span className="text-sm font-black text-blue-700">
                                            {formatRupiah(activeGroup.total)}
                                        </span>
                                    </div>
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
                                <span>{isCn ? 'Tambah Data' : 'Tambah Invoice'}</span>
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

            {/* Modal Tambah Batch */}
            <Modal show={showAddModal} maxWidth="4xl" onClose={closeAddModal}>
                <form onSubmit={handleSubmitAdd} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                            {addIsCn ? 'Tambah Data CN' : 'Tambah Data Hutang'}
                        </h3>
                        <button
                            type="button"
                            onClick={closeAddModal}
                            aria-label="Tutup modal"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5">
                        {[
                            { key: 'hutang', label: 'Hutang Penyedia' },
                            { key: 'cn', label: 'Data CN' },
                        ].map((opt) => (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() => {
                                    setAddCategory(opt.key);
                                    setAddError('');
                                }}
                                className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                                    addCategory === opt.key
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1">
                        {addIsCn ? (
                            <div className="hidden md:grid md:grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                <div className="col-span-5">Nama Outlet</div>
                                <div className="col-span-3 text-right">Nilai INV (Rp)</div>
                                <div className="col-span-3 text-right">Nilai CN (Rp)</div>
                                <div className="col-span-1" />
                            </div>
                        ) : (
                            <div className="hidden md:grid md:grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                <div className="col-span-4">Nama Penyedia</div>
                                <div className="col-span-3">Tanggal</div>
                                <div className="col-span-2">No. Inv</div>
                                <div className="col-span-2 text-right">Nilai (Rp)</div>
                                <div className="col-span-1" />
                            </div>
                        )}

                        {addRows.map((row, idx) => (
                            <div
                                key={idx}
                                className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 md:p-0 bg-slate-50 md:bg-transparent border border-slate-200 md:border-0 rounded-xl items-center"
                            >
                                {addIsCn ? (
                                    <>
                                        <div className="md:col-span-5">
                                            <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                Nama Outlet
                                            </label>
                                            <input
                                                type="text"
                                                list="pembanding-outlet-list"
                                                value={row.nama_penyedia}
                                                onChange={(e) =>
                                                    updateAddRow(
                                                        idx,
                                                        'nama_penyedia',
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Nama outlet"
                                                className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                            />
                                        </div>
                                        <div className="md:col-span-3">
                                            <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                Nilai INV (Rp)
                                            </label>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                value={row.nilai_inv}
                                                onChange={(e) =>
                                                    updateAddRow(
                                                        idx,
                                                        'nilai_inv',
                                                        formatDigitsId(e.target.value, true)
                                                    )
                                                }
                                                placeholder="0"
                                                className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                            />
                                        </div>
                                        <div className="md:col-span-3">
                                            <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                Nilai CN (Rp)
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
                                    </>
                                ) : (
                                    <>
                                        <div className="md:col-span-4">
                                            <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                Nama Penyedia
                                            </label>
                                            <input
                                                type="text"
                                                list="pembanding-vendor-list"
                                                value={row.nama_penyedia}
                                                onChange={(e) =>
                                                    updateAddRow(
                                                        idx,
                                                        'nama_penyedia',
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Nama penyedia"
                                                className="w-full min-h-[44px] md:min-h-[40px] px-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                                            />
                                        </div>
                                        <div className="md:col-span-3">
                                            <label className="block md:hidden text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                Tanggal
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
                                    </>
                                )}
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
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-right tabular-nums">
                            {addIsCn && (
                                <div>
                                    <span className="text-xs font-semibold text-slate-600 mr-1.5">
                                        Total INV:
                                    </span>
                                    <span className="text-sm font-bold text-slate-900">
                                        {formatRupiah(batchInvTotal)}
                                    </span>
                                </div>
                            )}
                            <div>
                                <span className="text-xs font-semibold text-slate-600 mr-1.5">
                                    {addIsCn ? 'Total CN:' : 'Total:'}
                                </span>
                                <span className="text-sm sm:text-base font-black text-slate-900">
                                    {formatRupiah(batchTotal)}
                                </span>
                            </div>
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

            {/* Modal Edit */}
            <Modal show={Boolean(editingRow)} maxWidth="lg" onClose={closeEditModal}>
                <form onSubmit={handleSubmitEdit} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                            {editIsCn ? 'Edit Data CN' : 'Edit Data Hutang'}
                        </h3>
                        <button
                            type="button"
                            onClick={closeEditModal}
                            aria-label="Tutup modal"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                        {[
                            { key: 'hutang', label: 'Hutang Penyedia' },
                            { key: 'cn', label: 'Data CN' },
                        ].map((opt) => (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() => {
                                    setEditForm((prev) => ({ ...prev, category: opt.key }));
                                    setEditError('');
                                }}
                                className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                                    editForm.category === opt.key
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                {editIsCn ? 'Nama Outlet' : 'Nama Penyedia'}
                            </label>
                            <input
                                type="text"
                                list={
                                    editIsCn ? 'pembanding-outlet-list' : 'pembanding-vendor-list'
                                }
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

                        {editIsCn ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Nilai INV (Rp)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={editForm.nilai_inv}
                                        onChange={(e) =>
                                            setEditForm((prev) => ({
                                                ...prev,
                                                nilai_inv: formatDigitsId(e.target.value, true),
                                            }))
                                        }
                                        placeholder="0"
                                        className="w-full min-h-[44px] px-3 text-sm text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Nilai CN (Rp)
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
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">
                                            Tanggal
                                        </label>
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
                            </>
                        )}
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
                            {submittingEdit ? 'Menyimpan...' : 'Simpan'}
                        </button>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

function EmptyPembandingState({ hasActiveFilters, onReset, onAdd }) {
    return (
        <div className="m-4 md:m-0 py-10 px-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl space-y-3">
            <p className="text-sm font-bold text-slate-900">
                {hasActiveFilters ? 'Data tidak ditemukan' : 'Belum ada data pembanding'}
            </p>
            {hasActiveFilters ? (
                <button
                    type="button"
                    onClick={onReset}
                    className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                    Reset Filter
                </button>
            ) : (
                <button
                    type="button"
                    onClick={onAdd}
                    className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Data</span>
                </button>
            )}
        </div>
    );
}

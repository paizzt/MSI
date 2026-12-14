import React, { useEffect, useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import CustomSelect from '@/Components/CustomSelect';
import TextInput from '@/Components/TextInput';
import Swal from 'sweetalert2';
import {
    createCnRow,
    createExpeditionDebtRow,
    createSupplierDebtRow,
    createTradingCashRow,
    formatDigitsId,
    formatQty,
    formatRupiah,
    resolveSupplierDebtFromComparisons,
    toInitialDecimalField,
    toNumber,
} from '@/Utils/direksiFormat';
import { ArrowLeft, Edit, Plus, Search, Trash2, X } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const inputCls =
    'w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600';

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

function RupiahInput({ value, onChange, allowDecimal = false, placeholder = '0', ariaLabel }) {
    const handleChange = (e) => {
        const raw = e.target.value;
        if (allowDecimal) {
            const hasComma = raw.includes(',');
            const [intRaw, decRaw = ''] = raw.split(',', 2);
            const intDigits = intRaw.replace(/[^0-9]/g, '');
            const decDigits = decRaw.replace(/[^0-9]/g, '').slice(0, 2);
            if (!intDigits && !hasComma) {
                onChange('');
                return;
            }
            onChange(hasComma ? `${intDigits || '0'},${decDigits}` : intDigits);
            return;
        }
        onChange(raw.split(',')[0].replace(/[^0-9]/g, ''));
    };

    return (
        <div className="relative w-full">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-600 pointer-events-none select-none">
                Rp
            </span>
            <input
                type="text"
                inputMode={allowDecimal ? 'decimal' : 'numeric'}
                aria-label={ariaLabel}
                value={formatDigitsId(value, allowDecimal)}
                onChange={handleChange}
                placeholder={placeholder}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm text-right tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-blue-600 focus:ring-blue-600"
            />
        </div>
    );
}

function StatusBadge({ item }) {
    if (item.status === 'submitted') {
        const reqDate = item.direksi_request?.budget_date
            ? dayjs(item.direksi_request.budget_date).format('DD MMM YYYY')
            : null;
        return (
            <div className="inline-flex flex-col items-start sm:items-end gap-0.5">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                    Terkirim
                </span>
                {reqDate && (
                    <span className="text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                        {reqDate}
                    </span>
                )}
            </div>
        );
    }

    return (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300 whitespace-nowrap">
            Draft
        </span>
    );
}

function makeEmptyRowForSection(section, defaultDate) {
    if (section === 'trading_cash') return createTradingCashRow(defaultDate);
    if (section === 'supplier_debt') return createSupplierDebtRow();
    if (section === 'expedition_debt') return createExpeditionDebtRow();
    return createCnRow(defaultDate);
}

function toEditFormPayload(item, hutangComparisons) {
    const p = item?.payload || {};
    if (item.section === 'trading_cash') {
        return {
            tanggal_pengajuan: p.tanggal_pengajuan || item.draft_date || '',
            nama_outlet: p.nama_outlet || '',
            nama_produk: p.nama_produk || '',
            qty: p.qty !== null && p.qty !== undefined && Number(p.qty) !== 0 ? String(p.qty) : '',
            satuan: p.satuan || '',
            penyedia: p.penyedia || '',
            total_pengajuan: toInitialDecimalField(p.total_pengajuan),
        };
    }
    if (item.section === 'supplier_debt') {
        const resolved = resolveSupplierDebtFromComparisons(p, hutangComparisons);
        return {
            nama_penyedia: p.nama_penyedia || '',
            total_hutang: toInitialDecimalField(resolved.totalHutang),
            rencana_realisasi: toInitialDecimalField(p.rencana_realisasi),
            keterangan: p.keterangan || '',
        };
    }
    if (item.section === 'expedition_debt') {
        return {
            nama_ekspedisi: p.nama_ekspedisi || '',
            total_hutang: toInitialDecimalField(p.total_hutang),
        };
    }
    return {
        nama_tujuan: p.nama_tujuan || '',
        nilai_inv: toInitialDecimalField(p.nilai_inv),
        tanggal_bayar: p.tanggal_bayar || item.draft_date || '',
        nilai_cn: toInitialDecimalField(p.nilai_cn),
        metode_bayar: p.metode_bayar === 'CASH' ? 'CASH' : 'TF',
        keterangan: p.keterangan || '',
    };
}

function rowAmountForSection(section, row) {
    if (section === 'trading_cash') return round2(toNumber(row?.total_pengajuan));
    if (section === 'supplier_debt') return round2(toNumber(row?.rencana_realisasi));
    if (section === 'expedition_debt') return round2(toNumber(row?.total_hutang));
    return round2(toNumber(row?.nilai_cn));
}

export default function DraftPool({
    auth,
    source = 'purchase',
    items = [],
    summary = {
        draft_count: 0,
        submitted_count: 0,
        total_count: 0,
        draft_amount: 0,
        submitted_amount: 0,
        trading_cash_draft_count: 0,
        supplier_debt_draft_count: 0,
        expedition_debt_draft_count: 0,
        cn_draft_count: 0,
    },
    companies = [],
    providers = [],
    outlets = [],
    products = [],
    hutangComparisons = [],
    defaultCompany = 'PT MSI',
    defaultDate = '',
    canBackToPengajuan = false,
    filters = { status: 'draft', section: 'all', search: '' },
}) {
    const currentAuth = auth || usePage().props.auth;
    const isPurchase = source === 'purchase';
    const indexRoute = isPurchase ? 'direksi.purchase.index' : 'direksi.marketing-support.index';
    const storeRoute = isPurchase ? 'direksi.purchase.store' : 'direksi.marketing-support.store';
    const updateRoute = isPurchase ? 'direksi.purchase.update' : 'direksi.marketing-support.update';
    const destroyRoute = isPurchase ? 'direksi.purchase.destroy' : 'direksi.marketing-support.destroy';
    const pageTitle = isPurchase ? 'Purchase' : 'Marketing Support';
    const todayStr = defaultDate || dayjs().format('YYYY-MM-DD');

    const [statusFilter, setStatusFilter] = useState(filters.status || 'draft');
    const [sectionFilter, setSectionFilter] = useState(
        isPurchase ? filters.section || 'all' : 'cn'
    );
    const [search, setSearch] = useState(filters.search || '');

    const [showAddModal, setShowAddModal] = useState(false);
    const [addSection, setAddSection] = useState(isPurchase ? 'trading_cash' : 'cn');
    const [addCompany, setAddCompany] = useState(defaultCompany);
    const [addRows, setAddRows] = useState([
        makeEmptyRowForSection(isPurchase ? 'trading_cash' : 'cn', todayStr),
    ]);
    const [addError, setAddError] = useState('');
    const [submittingAdd, setSubmittingAdd] = useState(false);

    const [editingItem, setEditingItem] = useState(null);
    const [editCompany, setEditCompany] = useState(defaultCompany);
    const [editPayload, setEditPayload] = useState({});
    const [editError, setEditError] = useState('');
    const [submittingEdit, setSubmittingEdit] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        setStatusFilter(filters.status || 'draft');
        setSectionFilter(isPurchase ? filters.section || 'all' : 'cn');
        setSearch(filters.search || '');
    }, [source, filters.status, filters.section, filters.search]);

    useEffect(() => {
        const current = filters.search || '';
        if (search === current) return;
        const timer = setTimeout(() => {
            router.get(
                route(indexRoute),
                { status: statusFilter, section: isPurchase ? sectionFilter : 'cn', search },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const companyOptions = useMemo(() => {
        const list = Array.from(new Set([defaultCompany, ...companies].filter(Boolean)));
        return list.map((name) => ({ value: name, label: name }));
    }, [companies, defaultCompany]);

    const navigate = (overrides = {}) => {
        const nextStatus = overrides.status !== undefined ? overrides.status : statusFilter;
        const nextSection = isPurchase
            ? overrides.section !== undefined
                ? overrides.section
                : sectionFilter
            : 'cn';
        const nextSearch = overrides.search !== undefined ? overrides.search : search;
        router.get(
            route(indexRoute),
            { status: nextStatus, section: nextSection, search: nextSearch },
            { preserveState: true, replace: true }
        );
    };

    const handleStatusChange = (nextStatus) => {
        setStatusFilter(nextStatus);
        navigate({ status: nextStatus });
    };

    const handleSectionChange = (nextSection) => {
        setSectionFilter(nextSection);
        navigate({ section: nextSection });
    };

    const handleResetFilters = () => {
        setSearch('');
        const nextSec = isPurchase ? 'all' : 'cn';
        setSectionFilter(nextSec);
        navigate({ search: '', section: nextSec });
    };

    const openAddModal = (initialSection = null) => {
        const chosen = isPurchase
            ? initialSection ||
              (sectionFilter === 'supplier_debt' || sectionFilter === 'expedition_debt'
                  ? sectionFilter
                  : 'trading_cash')
            : 'cn';
        setAddSection(chosen);
        setAddCompany(defaultCompany);
        setAddRows([makeEmptyRowForSection(chosen, todayStr)]);
        setAddError('');
        setShowAddModal(true);
    };

    const closeAddModal = () => {
        if (submittingAdd) return;
        setShowAddModal(false);
    };

    const handleSwitchAddSection = (nextSec) => {
        if (nextSec === addSection) return;
        setAddSection(nextSec);
        setAddRows([makeEmptyRowForSection(nextSec, todayStr)]);
        setAddError('');
    };

    const updateAddRow = (idx, field, value) => {
        setAddRows((prev) =>
            prev.map((row, i) => {
                if (i !== idx) return row;
                if (addSection === 'supplier_debt' && field === 'nama_penyedia') {
                    const nextResolved = resolveSupplierDebtFromComparisons(
                        { nama_penyedia: value },
                        hutangComparisons
                    );
                    const prevResolved = resolveSupplierDebtFromComparisons(row, hutangComparisons);
                    let nextTotal = row.total_hutang;
                    if (nextResolved.fromComparison) {
                        nextTotal = toInitialDecimalField(nextResolved.totalHutang);
                    } else if (prevResolved.fromComparison) {
                        nextTotal = '';
                    }
                    return { ...row, nama_penyedia: value, total_hutang: nextTotal };
                }
                return { ...row, [field]: value };
            })
        );
        if (addError) setAddError('');
    };

    const addNewRow = () => {
        setAddRows((prev) => [...prev, makeEmptyRowForSection(addSection, todayStr)]);
    };

    const removeAddRow = (idx) => {
        setAddRows((prev) =>
            prev.length > 1
                ? prev.filter((_, i) => i !== idx)
                : [makeEmptyRowForSection(addSection, todayStr)]
        );
    };

    const batchTotal = useMemo(
        () => round2(addRows.reduce((sum, r) => sum + rowAmountForSection(addSection, r), 0)),
        [addRows, addSection]
    );

    const handleSubmitAdd = (e) => {
        e.preventDefault();
        if (submittingAdd) return;

        setSubmittingAdd(true);
        setAddError('');
        router.post(
            route(storeRoute),
            {
                section: addSection,
                company_name: addCompany,
                items: addRows,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowAddModal(false);
                    setAddRows([makeEmptyRowForSection(addSection, todayStr)]);
                    fireToast('Draft berhasil disimpan.');
                },
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    setAddError(
                        typeof first === 'string' ? first : 'Periksa kembali isian draft.'
                    );
                },
                onFinish: () => setSubmittingAdd(false),
            }
        );
    };

    const openEditModal = (item) => {
        if (item.status !== 'draft') return;
        setEditingItem(item);
        setEditCompany(item.company_name || defaultCompany);
        setEditPayload(toEditFormPayload(item, hutangComparisons));
        setEditError('');
    };

    const closeEditModal = () => {
        if (submittingEdit) return;
        setEditingItem(null);
    };

    const updateEditField = (field, value) => {
        setEditPayload((prev) => {
            if (editingItem?.section === 'supplier_debt' && field === 'nama_penyedia') {
                const nextResolved = resolveSupplierDebtFromComparisons(
                    { nama_penyedia: value },
                    hutangComparisons
                );
                const prevResolved = resolveSupplierDebtFromComparisons(prev, hutangComparisons);
                let nextTotal = prev.total_hutang;
                if (nextResolved.fromComparison) {
                    nextTotal = toInitialDecimalField(nextResolved.totalHutang);
                } else if (prevResolved.fromComparison) {
                    nextTotal = '';
                }
                return { ...prev, nama_penyedia: value, total_hutang: nextTotal };
            }
            return { ...prev, [field]: value };
        });
        if (editError) setEditError('');
    };

    const handleSubmitEdit = (e) => {
        e.preventDefault();
        if (!editingItem || submittingEdit) return;
        setSubmittingEdit(true);
        setEditError('');
        router.put(
            route(updateRoute, editingItem.id),
            {
                company_name: editCompany,
                payload: editPayload,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingItem(null);
                    fireToast('Draft diperbarui.');
                },
                onError: (errs) => {
                    const first = Object.values(errs || {})[0];
                    setEditError(typeof first === 'string' ? first : 'Gagal memperbarui draft.');
                },
                onFinish: () => setSubmittingEdit(false),
            }
        );
    };

    const handleDelete = (item) => {
        if (item.status !== 'draft' || deletingId) return;
        const p = item.payload || {};
        const label =
            item.section === 'trading_cash'
                ? p.nama_produk || p.nama_outlet || 'item ini'
                : item.section === 'supplier_debt'
                  ? p.nama_penyedia || 'item ini'
                  : item.section === 'expedition_debt'
                    ? p.nama_ekspedisi || 'item ini'
                    : p.nama_tujuan || 'item ini';

        Swal.fire({
            icon: 'warning',
            title: 'Hapus Draft?',
            text: `Item "${label}" akan dihapus dari daftar draft.`,
            showCancelButton: true,
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#dc2626',
        }).then((res) => {
            if (!res.isConfirmed) return;
            setDeletingId(item.id);
            router.delete(route(destroyRoute, item.id), {
                preserveScroll: true,
                onSuccess: () => fireToast('Draft dihapus.'),
                onFinish: () => setDeletingId(null),
            });
        });
    };

    const tcItems = useMemo(
        () => items.filter((it) => it.section === 'trading_cash'),
        [items]
    );
    const sdItems = useMemo(
        () => items.filter((it) => it.section === 'supplier_debt'),
        [items]
    );
    const edItems = useMemo(
        () => items.filter((it) => it.section === 'expedition_debt'),
        [items]
    );
    const cnItems = useMemo(() => items.filter((it) => it.section === 'cn'), [items]);

    const hasActiveFilters = Boolean(search || (isPurchase && sectionFilter !== 'all'));

    const statusTabs = [
        { key: 'draft', label: 'Draft', count: summary?.draft_count || 0 },
        { key: 'submitted', label: 'Terkirim', count: summary?.submitted_count || 0 },
        { key: 'all', label: 'Semua', count: summary?.total_count || 0 },
    ];

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">
                    {pageTitle}
                </h2>
            }
        >
            <Head title={`${pageTitle} - Direksi`} />

            <div className="w-full py-2 space-y-4">
                {/* Top Summary Header */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        {canBackToPengajuan && (
                            <Link
                                href={route('direksi.pengajuan')}
                                aria-label="Kembali ke Pengajuan Direksi"
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                        )}
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                                {pageTitle}
                            </h1>
                            <p className="text-xs text-slate-600 mt-0.5">
                                {isPurchase
                                    ? 'Trading Cash, Hutang Penyedia & Hutang Ekspedisi (Draft Sementara)'
                                    : 'Pengajuan CN (Draft Sementara)'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-6 tabular-nums">
                            <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                    Draft Aktif
                                </span>
                                <span className="text-lg sm:text-xl font-black text-slate-900 block mt-0.5">
                                    {summary?.draft_count || 0} item
                                </span>
                            </div>
                            <div className="min-w-0 border-l border-slate-200 pl-4 sm:pl-6 text-right sm:text-left">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                                    Total Draft
                                </span>
                                <span className="text-base sm:text-xl font-black text-blue-700 block mt-0.5 break-words">
                                    {formatRupiah(summary?.draft_amount || 0)}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => openAddModal()}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 shrink-0"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            <span>Tambah Draft</span>
                        </button>
                    </div>
                </div>

                {/* Filter + Data Container */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="p-3.5 sm:p-5 border-b border-slate-200 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                            <div
                                role="tablist"
                                aria-label="Filter status draft"
                                className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5"
                            >
                                {statusTabs.map((tab) => {
                                    const isActive = statusFilter === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => handleStatusChange(tab.key)}
                                            className={`min-h-[44px] lg:min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 tabular-nums ${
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

                            <div className="relative w-full lg:w-80">
                                <Search
                                    className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                    aria-hidden="true"
                                />
                                <TextInput
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder={
                                        isPurchase
                                            ? 'Cari outlet, produk, penyedia...'
                                            : 'Cari outlet atau keterangan CN...'
                                    }
                                    aria-label="Cari item draft"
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
                        </div>

                        {isPurchase && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                                {[
                                    { key: 'all', label: 'Semua Seksi' },
                                    {
                                        key: 'trading_cash',
                                        label: `01 Trading Cash (${summary?.trading_cash_draft_count || 0})`,
                                    },
                                    {
                                        key: 'supplier_debt',
                                        label: `02 Hutang Penyedia (${summary?.supplier_debt_draft_count || 0})`,
                                    },
                                    {
                                        key: 'expedition_debt',
                                        label: `03 Hutang Ekspedisi (${summary?.expedition_debt_draft_count || 0})`,
                                    },
                                ].map((sec) => {
                                    const active = sectionFilter === sec.key;
                                    return (
                                        <button
                                            key={sec.key}
                                            type="button"
                                            onClick={() => handleSectionChange(sec.key)}
                                            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 tabular-nums border ${
                                                active
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                            }`}
                                        >
                                            {sec.label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Items Body */}
                    {items.length === 0 ? (
                        <div className="p-6">
                            <div className="py-10 px-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl space-y-3">
                                <p className="text-sm font-bold text-slate-900">
                                    {hasActiveFilters
                                        ? 'Tidak ada item yang cocok dengan filter.'
                                        : statusFilter === 'submitted'
                                          ? 'Belum ada item yang dikirim ke Direksi.'
                                          : 'Belum ada draft sementara.'}
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    {hasActiveFilters && (
                                        <button
                                            type="button"
                                            onClick={handleResetFilters}
                                            className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
                                        >
                                            Reset Filter
                                        </button>
                                    )}
                                    {statusFilter !== 'submitted' && (
                                        <button
                                            type="button"
                                            onClick={() => openAddModal()}
                                            className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Plus className="w-4 h-4" /> Tambah Draft
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-200">
                            {/* Purchase: 01 Trading Cash */}
                            {isPurchase && tcItems.length > 0 && (
                                <DraftSectionBlock
                                    code="01"
                                    title="Trading Cash"
                                    count={tcItems.length}
                                    total={round2(
                                        tcItems.reduce((s, it) => s + toNumber(it.amount), 0)
                                    )}
                                    onQuickAdd={() => openAddModal('trading_cash')}
                                >
                                    <TradingCashList
                                        items={tcItems}
                                        deletingId={deletingId}
                                        onEdit={openEditModal}
                                        onDelete={handleDelete}
                                    />
                                </DraftSectionBlock>
                            )}

                            {/* Purchase: 02 Hutang Penyedia */}
                            {isPurchase && sdItems.length > 0 && (
                                <DraftSectionBlock
                                    code="02"
                                    title="Hutang Penyedia"
                                    count={sdItems.length}
                                    total={round2(
                                        sdItems.reduce((s, it) => s + toNumber(it.amount), 0)
                                    )}
                                    onQuickAdd={() => openAddModal('supplier_debt')}
                                >
                                    <SupplierDebtList
                                        items={sdItems}
                                        hutangComparisons={hutangComparisons}
                                        deletingId={deletingId}
                                        onEdit={openEditModal}
                                        onDelete={handleDelete}
                                    />
                                </DraftSectionBlock>
                            )}

                            {/* Purchase: 03 Hutang Ekspedisi */}
                            {isPurchase && edItems.length > 0 && (
                                <DraftSectionBlock
                                    code="03"
                                    title="Hutang Ekspedisi"
                                    count={edItems.length}
                                    total={round2(
                                        edItems.reduce((s, it) => s + toNumber(it.amount), 0)
                                    )}
                                    onQuickAdd={() => openAddModal('expedition_debt')}
                                >
                                    <ExpeditionDebtList
                                        items={edItems}
                                        deletingId={deletingId}
                                        onEdit={openEditModal}
                                        onDelete={handleDelete}
                                    />
                                </DraftSectionBlock>
                            )}

                            {/* Marketing Support: 05 Pengajuan CN */}
                            {!isPurchase && cnItems.length > 0 && (
                                <DraftSectionBlock
                                    code="05"
                                    title="Pengajuan CN"
                                    count={cnItems.length}
                                    total={round2(
                                        cnItems.reduce((s, it) => s + toNumber(it.amount), 0)
                                    )}
                                    onQuickAdd={() => openAddModal('cn')}
                                >
                                    <CnList
                                        items={cnItems}
                                        deletingId={deletingId}
                                        onEdit={openEditModal}
                                        onDelete={handleDelete}
                                    />
                                </DraftSectionBlock>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Modal Tambah Draft */}
            <Modal show={showAddModal} onClose={closeAddModal} maxWidth="2xl">
                <form onSubmit={handleSubmitAdd} className="flex flex-col max-h-[90vh]">
                    <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900">
                            Tambah Draft {pageTitle}
                        </h3>
                        <button
                            type="button"
                            onClick={closeAddModal}
                            aria-label="Tutup modal"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            {isPurchase && (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:w-auto">
                                    {[
                                        { key: 'trading_cash', label: '01 Trading Cash' },
                                        { key: 'supplier_debt', label: '02 Hutang Penyedia' },
                                        { key: 'expedition_debt', label: '03 Hutang Ekspedisi' },
                                    ].map((opt) => (
                                        <button
                                            key={opt.key}
                                            type="button"
                                            onClick={() => handleSwitchAddSection(opt.key)}
                                            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                                                addSection === opt.key
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {companyOptions.length > 1 && (
                                <div className="w-full sm:w-64">
                                    <CustomSelect
                                        value={addCompany}
                                        onChange={setAddCompany}
                                        options={companyOptions}
                                    />
                                </div>
                            )}
                        </div>

                        {addError && (
                            <div
                                role="alert"
                                className="p-3 bg-white border-2 border-red-600 rounded-xl text-xs sm:text-sm font-semibold text-red-700"
                            >
                                {addError}
                            </div>
                        )}

                        <div className="space-y-3">
                            {addRows.map((row, idx) => (
                                <div
                                    key={idx}
                                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                                >
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span className="text-xs font-bold text-slate-900 tabular-nums">
                                            Baris #{idx + 1}
                                        </span>
                                        {addRows.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeAddRow(idx)}
                                                className="min-h-[36px] px-2.5 text-xs font-semibold text-red-700 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" /> Hapus
                                            </button>
                                        )}
                                    </div>
                                    <DraftRowFields
                                        section={addSection}
                                        row={row}
                                        hutangComparisons={hutangComparisons}
                                        onChange={(field, val) => updateAddRow(idx, field, val)}
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                            <button
                                type="button"
                                onClick={addNewRow}
                                className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" /> Tambah Baris
                            </button>
                            <div className="text-right text-sm tabular-nums">
                                <span className="text-slate-600 mr-2">Total Draft:</span>
                                <strong className="text-slate-900">{formatRupiah(batchTotal)}</strong>
                            </div>
                        </div>
                    </div>

                    <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                        <button
                            type="button"
                            onClick={closeAddModal}
                            disabled={submittingAdd}
                            className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-sm font-semibold cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={submittingAdd}
                            className="w-full sm:w-auto min-h-[44px] px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                        >
                            {submittingAdd ? 'Menyimpan...' : 'Simpan Draft'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Edit Draft */}
            <Modal show={Boolean(editingItem)} onClose={closeEditModal} maxWidth="lg">
                {editingItem && (
                    <form onSubmit={handleSubmitEdit} className="flex flex-col max-h-[90vh]">
                        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                            <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                Edit Draft{' '}
                                {editingItem.section === 'trading_cash'
                                    ? 'Trading Cash'
                                    : editingItem.section === 'supplier_debt'
                                      ? 'Hutang Penyedia'
                                      : editingItem.section === 'expedition_debt'
                                        ? 'Hutang Ekspedisi'
                                        : 'Pengajuan CN'}
                            </h3>
                            <button
                                type="button"
                                onClick={closeEditModal}
                                aria-label="Tutup modal edit"
                                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
                            {companyOptions.length > 1 && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Perusahaan / PT
                                    </label>
                                    <CustomSelect
                                        value={editCompany}
                                        onChange={setEditCompany}
                                        options={companyOptions}
                                    />
                                </div>
                            )}

                            {editError && (
                                <div
                                    role="alert"
                                    className="p-3 bg-white border-2 border-red-600 rounded-xl text-xs sm:text-sm font-semibold text-red-700"
                                >
                                    {editError}
                                </div>
                            )}

                            <DraftRowFields
                                section={editingItem.section}
                                row={editPayload}
                                hutangComparisons={hutangComparisons}
                                onChange={updateEditField}
                            />
                        </div>

                        <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                            <button
                                type="button"
                                onClick={closeEditModal}
                                disabled={submittingEdit}
                                className="w-full sm:w-auto min-h-[44px] px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-sm font-semibold cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={submittingEdit}
                                className="w-full sm:w-auto min-h-[44px] px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                            >
                                {submittingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            <datalist id="draft-outlets">
                {outlets.map((name, i) => (
                    <option key={i} value={name} />
                ))}
            </datalist>
            <datalist id="draft-products">
                {products.map((name, i) => (
                    <option key={i} value={name} />
                ))}
            </datalist>
            <datalist id="draft-providers">
                {providers.map((name, i) => (
                    <option key={i} value={name} />
                ))}
            </datalist>
        </AuthenticatedLayout>
    );
}

function DraftSectionBlock({ code, title, count, total, onQuickAdd, children }) {
    return (
        <div>
            <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold tabular-nums">
                        {code}
                    </span>
                    <h2 className="text-sm font-bold text-slate-900">
                        {title} ({count})
                    </h2>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                        {formatRupiah(total)}
                    </span>
                    <button
                        type="button"
                        onClick={onQuickAdd}
                        className="min-h-[36px] px-2.5 py-1 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" /> Tambah
                    </button>
                </div>
            </div>
            {children}
        </div>
    );
}

function RowActions({ item, deletingId, onEdit, onDelete }) {
    if (item.status !== 'draft') {
        return null;
    }
    const isBusy = deletingId === item.id;
    return (
        <div className="inline-flex items-center gap-1.5">
            <button
                type="button"
                onClick={() => onEdit(item)}
                aria-label="Edit draft"
                className="min-w-[40px] min-h-[40px] lg:min-w-[34px] lg:min-h-[34px] inline-flex items-center justify-center text-blue-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
                <Edit className="w-4 h-4" />
            </button>
            <button
                type="button"
                disabled={isBusy}
                onClick={() => onDelete(item)}
                aria-label="Hapus draft"
                className="min-w-[40px] min-h-[40px] lg:min-w-[34px] lg:min-h-[34px] inline-flex items-center justify-center text-red-700 bg-white hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
                <Trash2 className="w-4 h-4" />
            </button>
        </div>
    );
}

function TradingCashList({ items, deletingId, onEdit, onDelete }) {
    return (
        <>
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-white text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                        <tr>
                            <th className="px-4 py-2.5 w-28">Tgl</th>
                            <th className="px-3 py-2.5">Outlet & Produk</th>
                            <th className="px-3 py-2.5 w-24 text-right">Qty</th>
                            <th className="px-3 py-2.5">Penyedia</th>
                            <th className="px-3 py-2.5 text-right">Total</th>
                            <th className="px-3 py-2.5">Penginput</th>
                            <th className="px-3 py-2.5 text-right">Status</th>
                            <th className="px-4 py-2.5 text-right w-24">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {items.map((item) => {
                            const p = item.payload || {};
                            return (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap tabular-nums">
                                        {p.tanggal_pengajuan
                                            ? dayjs(p.tanggal_pengajuan).format('DD MMM YYYY')
                                            : item.draft_date
                                              ? dayjs(item.draft_date).format('DD MMM YYYY')
                                              : '-'}
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="font-semibold text-slate-900">
                                            {p.nama_produk || '-'}
                                        </div>
                                        {p.nama_outlet && (
                                            <div className="text-xs text-slate-600 mt-0.5">
                                                {p.nama_outlet}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-3 text-right text-xs text-slate-700 whitespace-nowrap tabular-nums">
                                        {formatQty(p.qty)} {p.satuan || ''}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700">
                                        {p.penyedia || '-'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                        {formatRupiah(p.total_pengajuan)}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                        {item.creator_name}
                                    </td>
                                    <td className="px-3 py-3 text-right whitespace-nowrap">
                                        <StatusBadge item={item} />
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        <RowActions
                                            item={item}
                                            deletingId={deletingId}
                                            onEdit={onEdit}
                                            onDelete={onDelete}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="block lg:hidden divide-y divide-slate-200">
                {items.map((item) => {
                    const p = item.payload || {};
                    return (
                        <div key={item.id} className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-slate-900">
                                        {p.nama_produk || p.nama_outlet || '-'}
                                    </p>
                                    {p.nama_outlet && p.nama_produk && (
                                        <p className="text-xs text-slate-600 mt-0.5">
                                            {p.nama_outlet}
                                        </p>
                                    )}
                                </div>
                                <StatusBadge item={item} />
                            </div>
                            <p className="text-xs text-slate-600">
                                {p.penyedia || '-'}
                                {' · '}
                                {formatQty(p.qty)} {p.satuan || ''}
                                {' · '}
                                {item.creator_name}
                            </p>
                            <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-sm font-black text-slate-900 tabular-nums">
                                    {formatRupiah(p.total_pengajuan)}
                                </span>
                                <RowActions
                                    item={item}
                                    deletingId={deletingId}
                                    onEdit={onEdit}
                                    onDelete={onDelete}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function SupplierDebtList({ items, hutangComparisons, deletingId, onEdit, onDelete }) {
    return (
        <>
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-white text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                        <tr>
                            <th className="px-4 py-2.5">Nama Penyedia</th>
                            <th className="px-3 py-2.5 text-right">Total Hutang</th>
                            <th className="px-3 py-2.5 text-right">Rencana Realisasi</th>
                            <th className="px-3 py-2.5">Keterangan</th>
                            <th className="px-3 py-2.5">Penginput</th>
                            <th className="px-3 py-2.5 text-right">Status</th>
                            <th className="px-4 py-2.5 text-right w-24">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {items.map((item) => {
                            const p = item.payload || {};
                            const debt = resolveSupplierDebtFromComparisons(p, hutangComparisons);
                            return (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-3 font-semibold text-slate-900">
                                        {p.nama_penyedia || '-'}
                                    </td>
                                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                                        <div className="text-slate-700 font-medium">
                                            {formatRupiah(debt.totalHutang)}
                                        </div>
                                        {debt.fromComparison && (
                                            <div className="text-[11px] text-slate-600">
                                                {debt.count} inv
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                        {formatRupiah(p.rencana_realisasi)}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700">
                                        {p.keterangan || '-'}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                        {item.creator_name}
                                    </td>
                                    <td className="px-3 py-3 text-right whitespace-nowrap">
                                        <StatusBadge item={item} />
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        <RowActions
                                            item={item}
                                            deletingId={deletingId}
                                            onEdit={onEdit}
                                            onDelete={onDelete}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="block lg:hidden divide-y divide-slate-200">
                {items.map((item) => {
                    const p = item.payload || {};
                    const debt = resolveSupplierDebtFromComparisons(p, hutangComparisons);
                    return (
                        <div key={item.id} className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold text-slate-900">
                                    {p.nama_penyedia || '-'}
                                </p>
                                <StatusBadge item={item} />
                            </div>
                            <p className="text-xs text-slate-600 tabular-nums">
                                Total Hutang: {formatRupiah(debt.totalHutang)}
                                {debt.fromComparison ? ` (${debt.count} inv)` : ''}
                                {' · '}
                                {item.creator_name}
                            </p>
                            {p.keterangan && (
                                <p className="text-xs text-slate-700">{p.keterangan}</p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1">
                                <div className="tabular-nums">
                                    <span className="text-[11px] text-slate-600 block">
                                        Realisasi
                                    </span>
                                    <span className="text-sm font-black text-slate-900">
                                        {formatRupiah(p.rencana_realisasi)}
                                    </span>
                                </div>
                                <RowActions
                                    item={item}
                                    deletingId={deletingId}
                                    onEdit={onEdit}
                                    onDelete={onDelete}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function ExpeditionDebtList({ items, deletingId, onEdit, onDelete }) {
    return (
        <>
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-white text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                        <tr>
                            <th className="px-4 py-2.5">Nama Ekspedisi</th>
                            <th className="px-3 py-2.5 text-right">Total Hutang</th>
                            <th className="px-3 py-2.5">Penginput</th>
                            <th className="px-3 py-2.5 text-right">Status</th>
                            <th className="px-4 py-2.5 text-right w-24">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {items.map((item) => {
                            const p = item.payload || {};
                            return (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-3 font-semibold text-slate-900">
                                        {p.nama_ekspedisi || '-'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                        {formatRupiah(p.total_hutang)}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                        {item.creator_name}
                                    </td>
                                    <td className="px-3 py-3 text-right whitespace-nowrap">
                                        <StatusBadge item={item} />
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        <RowActions
                                            item={item}
                                            deletingId={deletingId}
                                            onEdit={onEdit}
                                            onDelete={onDelete}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="block lg:hidden divide-y divide-slate-200">
                {items.map((item) => {
                    const p = item.payload || {};
                    return (
                        <div key={item.id} className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold text-slate-900">
                                    {p.nama_ekspedisi || '-'}
                                </p>
                                <StatusBadge item={item} />
                            </div>
                            <p className="text-xs text-slate-600">{item.creator_name}</p>
                            <div className="flex items-center justify-between gap-2 pt-1">
                                <span className="text-sm font-black text-slate-900 tabular-nums">
                                    {formatRupiah(p.total_hutang)}
                                </span>
                                <RowActions
                                    item={item}
                                    deletingId={deletingId}
                                    onEdit={onEdit}
                                    onDelete={onDelete}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function CnList({ items, deletingId, onEdit, onDelete }) {
    return (
        <>
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-white text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                        <tr>
                            <th className="px-4 py-2.5">Outlet / Tujuan</th>
                            <th className="px-3 py-2.5 text-right">Nilai INV</th>
                            <th className="px-3 py-2.5 w-28">Tgl Bayar</th>
                            <th className="px-3 py-2.5 text-right">Nilai CN</th>
                            <th className="px-3 py-2.5 w-20 text-center">Metode</th>
                            <th className="px-3 py-2.5">Keterangan</th>
                            <th className="px-3 py-2.5">Penginput</th>
                            <th className="px-3 py-2.5 text-right">Status</th>
                            <th className="px-4 py-2.5 text-right w-24">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                        {items.map((item) => {
                            const p = item.payload || {};
                            return (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-3 font-semibold text-slate-900">
                                        {p.nama_tujuan || '-'}
                                    </td>
                                    <td className="px-3 py-3 text-right text-slate-700 whitespace-nowrap tabular-nums">
                                        {formatRupiah(p.nilai_inv)}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap tabular-nums">
                                        {p.tanggal_bayar
                                            ? dayjs(p.tanggal_bayar).format('DD MMM YYYY')
                                            : '-'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                        {formatRupiah(p.nilai_cn)}
                                    </td>
                                    <td className="px-3 py-3 text-center text-xs font-bold text-slate-700">
                                        {p.metode_bayar === 'CASH' ? 'CASH' : 'TF'}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700">
                                        {p.keterangan || '-'}
                                    </td>
                                    <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                        {item.creator_name}
                                    </td>
                                    <td className="px-3 py-3 text-right whitespace-nowrap">
                                        <StatusBadge item={item} />
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                        <RowActions
                                            item={item}
                                            deletingId={deletingId}
                                            onEdit={onEdit}
                                            onDelete={onDelete}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="block lg:hidden divide-y divide-slate-200">
                {items.map((item) => {
                    const p = item.payload || {};
                    return (
                        <div key={item.id} className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold text-slate-900">
                                    {p.nama_tujuan || '-'}
                                </p>
                                <StatusBadge item={item} />
                            </div>
                            <p className="text-xs text-slate-600 tabular-nums">
                                INV: {formatRupiah(p.nilai_inv)}
                                {' · '}
                                {p.metode_bayar === 'CASH' ? 'CASH' : 'TF'}
                                {p.tanggal_bayar
                                    ? ` · ${dayjs(p.tanggal_bayar).format('DD MMM YYYY')}`
                                    : ''}
                                {' · '}
                                {item.creator_name}
                            </p>
                            {p.keterangan && (
                                <p className="text-xs text-slate-700">{p.keterangan}</p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1">
                                <div className="tabular-nums">
                                    <span className="text-[11px] text-slate-600 block">
                                        Nilai CN
                                    </span>
                                    <span className="text-sm font-black text-slate-900">
                                        {formatRupiah(p.nilai_cn)}
                                    </span>
                                </div>
                                <RowActions
                                    item={item}
                                    deletingId={deletingId}
                                    onEdit={onEdit}
                                    onDelete={onDelete}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function DraftRowFields({ section, row, hutangComparisons, onChange }) {
    if (section === 'trading_cash') {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tanggal Pengajuan
                    </label>
                    <input
                        type="date"
                        value={row.tanggal_pengajuan || ''}
                        onChange={(e) => onChange('tanggal_pengajuan', e.target.value)}
                        className={inputCls}
                    />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Outlet
                    </label>
                    <input
                        type="text"
                        list="draft-outlets"
                        placeholder="Nama outlet / RS"
                        value={row.nama_outlet || ''}
                        onChange={(e) => onChange('nama_outlet', e.target.value)}
                        className={inputCls}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Produk *
                    </label>
                    <input
                        type="text"
                        list="draft-products"
                        placeholder="Nama produk / barang"
                        value={row.nama_produk || ''}
                        onChange={(e) => onChange('nama_produk', e.target.value)}
                        className={inputCls}
                    />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Qty
                        </label>
                        <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="0"
                            value={row.qty || ''}
                            onChange={(e) => onChange('qty', e.target.value)}
                            className={`${inputCls} text-right tabular-nums`}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Satuan
                        </label>
                        <input
                            type="text"
                            placeholder="Box / Pcs"
                            value={row.satuan || ''}
                            onChange={(e) => onChange('satuan', e.target.value)}
                            className={inputCls}
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Penyedia
                    </label>
                    <input
                        type="text"
                        list="draft-providers"
                        placeholder="Nama penyedia"
                        value={row.penyedia || ''}
                        onChange={(e) => onChange('penyedia', e.target.value)}
                        className={inputCls}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Total Pengajuan (Rp)
                    </label>
                    <RupiahInput
                        ariaLabel="Total pengajuan trading cash"
                        value={row.total_pengajuan || ''}
                        onChange={(val) => onChange('total_pengajuan', val)}
                    />
                </div>
            </div>
        );
    }

    if (section === 'supplier_debt') {
        const debtMatch = resolveSupplierDebtFromComparisons(row, hutangComparisons);
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Penyedia *
                    </label>
                    <input
                        type="text"
                        list="draft-providers"
                        placeholder="Nama penyedia / vendor"
                        value={row.nama_penyedia || ''}
                        onChange={(e) => onChange('nama_penyedia', e.target.value)}
                        className={inputCls}
                    />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Total Hutang (Rp)
                    </label>
                    {debtMatch.fromComparison ? (
                        <div className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-2 tabular-nums">
                            <span className="text-[11px] text-slate-600">
                                Otomatis ({debtMatch.count} inv)
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                                {formatRupiah(debtMatch.totalHutang)}
                            </span>
                        </div>
                    ) : (
                        <RupiahInput
                            allowDecimal
                            ariaLabel="Total hutang penyedia"
                            value={row.total_hutang || ''}
                            onChange={(val) => onChange('total_hutang', val)}
                        />
                    )}
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Rencana Realisasi (Rp)
                    </label>
                    <RupiahInput
                        allowDecimal
                        ariaLabel="Rencana realisasi hutang penyedia"
                        value={row.rencana_realisasi || ''}
                        onChange={(val) => onChange('rencana_realisasi', val)}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Keterangan
                    </label>
                    <input
                        type="text"
                        placeholder="No. faktur / jatuh tempo"
                        value={row.keterangan || ''}
                        onChange={(e) => onChange('keterangan', e.target.value)}
                        className={inputCls}
                    />
                </div>
            </div>
        );
    }

    if (section === 'expedition_debt') {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Ekspedisi *
                    </label>
                    <input
                        type="text"
                        placeholder="Nama jasa ekspedisi / kargo"
                        value={row.nama_ekspedisi || ''}
                        onChange={(e) => onChange('nama_ekspedisi', e.target.value)}
                        className={inputCls}
                    />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Total Hutang (Rp)
                    </label>
                    <RupiahInput
                        ariaLabel="Total hutang ekspedisi"
                        value={row.total_hutang || ''}
                        onChange={(val) => onChange('total_hutang', val)}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Outlet / Tujuan CN *
                </label>
                <input
                    type="text"
                    list="draft-outlets"
                    placeholder="Nama outlet / RS"
                    value={row.nama_tujuan || ''}
                    onChange={(e) => onChange('nama_tujuan', e.target.value)}
                    className={inputCls}
                />
            </div>
            <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nilai INV (Rp)
                </label>
                <RupiahInput
                    allowDecimal
                    placeholder="0,00"
                    ariaLabel="Nilai invoice CN"
                    value={row.nilai_inv || ''}
                    onChange={(val) => onChange('nilai_inv', val)}
                />
            </div>
            <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nilai CN (Rp)
                </label>
                <RupiahInput
                    allowDecimal
                    placeholder="0,00"
                    ariaLabel="Nilai CN"
                    value={row.nilai_cn || ''}
                    onChange={(val) => onChange('nilai_cn', val)}
                />
            </div>
            <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Bayar
                </label>
                <input
                    type="date"
                    value={row.tanggal_bayar || ''}
                    onChange={(e) => onChange('tanggal_bayar', e.target.value)}
                    className={inputCls}
                />
            </div>
            <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Metode Bayar
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {['TF', 'CASH'].map((m) => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => onChange('metode_bayar', m)}
                            className={`min-h-[44px] rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                (row.metode_bayar || 'TF') === m
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                        >
                            {m}
                        </button>
                    ))}
                </div>
            </div>
            <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan Detail
                </label>
                <input
                    type="text"
                    placeholder="Keterangan tambahan"
                    value={row.keterangan || ''}
                    onChange={(e) => onChange('keterangan', e.target.value)}
                    className={inputCls}
                />
            </div>
        </div>
    );
}

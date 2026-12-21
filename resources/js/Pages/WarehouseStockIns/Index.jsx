import React, { useEffect, useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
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
    Box,
    Calendar,
    Edit,
    PackagePlus,
    Plus,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Trash2,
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

const formatDateOnly = (val) => {
    if (!val) return '';
    return String(val).slice(0, 10);
};

export default function Index({
    auth,
    items = [],
    summary = { total_transaksi: 0, total_qty: 0, total_barang_unik: 0, bulan_ini_qty: 0 },
    warehouseStocks = [],
    providers = [],
    providerFilterOptions = [],
    availableYears = [],
    filters = { search: '', bulan: '', tahun: '', provider: '' },
}) {
    const currentAuth = auth || usePage().props.auth;
    const safeFilters =
        filters && typeof filters === 'object' && !Array.isArray(filters) ? filters : {};

    const [filterSearch, setFilterSearch] = useState(safeFilters.search || '');
    const [filterBulan, setFilterBulan] = useState(safeFilters.bulan || '');
    const [filterTahun, setFilterTahun] = useState(safeFilters.tahun || '');
    const [filterProvider, setFilterProvider] = useState(safeFilters.provider || '');
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);

    const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        incoming_date: todayStr,
        warehouse_stock_id: '',
        item_name: '',
        provider_name: '',
        quantity: '',
        unit: '',
        notes: '',
    });

    useEffect(() => {
        setFilterSearch(safeFilters.search || '');
        setFilterBulan(safeFilters.bulan || '');
        setFilterTahun(safeFilters.tahun || '');
        setFilterProvider(safeFilters.provider || '');
    }, [safeFilters.search, safeFilters.bulan, safeFilters.tahun, safeFilters.provider]);

    const safeItems = useMemo(() => (Array.isArray(items) ? items : []), [items]);

    const paginatedItems = useMemo(
        () => safeItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
        [safeItems, currentPage]
    );

    const yearOptions = useMemo(
        () => [
            { value: '', label: 'Semua Tahun' },
            ...(Array.isArray(availableYears) ? availableYears : []).map((y) => ({
                value: String(y),
                label: String(y),
            })),
        ],
        [availableYears]
    );

    const providerSelectOptions = useMemo(
        () => [
            { value: '', label: 'Semua Penyedia' },
            ...(Array.isArray(providerFilterOptions) ? providerFilterOptions : []).map((name) => ({
                value: name,
                label: name,
            })),
        ],
        [providerFilterOptions]
    );

    const stockSelectOptions = useMemo(
        () => [
            { value: '', label: 'Ketik barang baru (atau pilih dari Stok Gudang)' },
            ...(Array.isArray(warehouseStocks) ? warehouseStocks : []).map((s) => ({
                value: String(s.id),
                label: `${s.name} (Stok: ${s.quantity}${s.unit ? ' ' + s.unit : ''})`,
            })),
        ],
        [warehouseStocks]
    );

    const matchedStock = useMemo(() => {
        if (data.warehouse_stock_id) {
            return warehouseStocks.find((s) => String(s.id) === String(data.warehouse_stock_id)) || null;
        }
        const trimmed = (data.item_name || '').trim().toLowerCase();
        if (!trimmed) return null;
        return warehouseStocks.find((s) => (s.name || '').trim().toLowerCase() === trimmed) || null;
    }, [data.warehouse_stock_id, data.item_name, warehouseStocks]);

    const activeAdvancedFilterCount =
        (filterBulan ? 1 : 0) + (filterTahun ? 1 : 0) + (filterProvider ? 1 : 0);
    const hasAnyFilter = Boolean(filterSearch.trim() || activeAdvancedFilterCount > 0);

    const filterParams = {
        search: filterSearch,
        bulan: filterBulan,
        tahun: filterTahun,
        provider: filterProvider,
    };

    const applyFilter = (overrides = {}) => {
        const nextParams = {
            search: overrides.search !== undefined ? overrides.search : filterSearch,
            bulan: overrides.bulan !== undefined ? overrides.bulan : filterBulan,
            tahun: overrides.tahun !== undefined ? overrides.tahun : filterTahun,
            provider: overrides.provider !== undefined ? overrides.provider : filterProvider,
        };
        setCurrentPage(1);
        router.get(route('warehouse-stock-ins.index'), nextParams, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const resetFilter = () => {
        setCurrentPage(1);
        setFilterSearch('');
        setFilterBulan('');
        setFilterTahun('');
        setFilterProvider('');
        setMobileFiltersOpen(false);
        router.get(route('warehouse-stock-ins.index'), {}, { preserveState: true, replace: true });
    };

    const openCreateModal = () => {
        setEditingItem(null);
        reset();
        clearErrors();
        setData({
            incoming_date: todayStr,
            warehouse_stock_id: '',
            item_name: '',
            provider_name: '',
            quantity: '',
            unit: '',
            notes: '',
        });
        setIsModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            incoming_date: formatDateOnly(item.incoming_date) || todayStr,
            warehouse_stock_id: item.warehouse_stock_id ? String(item.warehouse_stock_id) : '',
            item_name: item.item_name || '',
            provider_name: item.provider_name || item.provider?.name || '',
            quantity: item.quantity !== null && item.quantity !== undefined ? String(item.quantity) : '',
            unit: item.unit || '',
            notes: item.notes || '',
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (processing) return;
        setIsModalOpen(false);
        setEditingItem(null);
        reset();
        clearErrors();
    };

    const handleSelectWarehouseStock = (stockId) => {
        if (!stockId) {
            setData('warehouse_stock_id', '');
            return;
        }
        const stock = warehouseStocks.find((s) => String(s.id) === String(stockId));
        if (!stock) {
            setData('warehouse_stock_id', '');
            return;
        }
        setData((prev) => ({
            ...prev,
            warehouse_stock_id: String(stock.id),
            item_name: stock.name || prev.item_name,
            unit: stock.unit || prev.unit,
            provider_name: prev.provider_name || stock.provider?.name || '',
        }));
    };

    const handleItemNameChange = (val) => {
        const match = warehouseStocks.find(
            (s) => (s.name || '').trim().toLowerCase() === val.trim().toLowerCase()
        );
        setData((prev) => ({
            ...prev,
            item_name: val,
            warehouse_stock_id: match ? String(match.id) : '',
            unit: match && !prev.unit ? match.unit || '' : prev.unit,
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setIsModalOpen(false);
                setEditingItem(null);
                reset();
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: editingItem
                        ? 'Data barang masuk diperbarui & stok disesuaikan.'
                        : 'Barang masuk dicatat & stok gudang bertambah.',
                    showConfirmButton: false,
                    timer: 1600,
                });
            },
        };

        if (editingItem) {
            put(route('warehouse-stock-ins.update', editingItem.id), options);
        } else {
            post(route('warehouse-stock-ins.store'), options);
        }
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Hapus Barang Masuk?',
            text: `Data "${item.item_name}" (${item.quantity} ${item.unit || 'unit'}) akan dihapus dan stok gudang otomatis dikurangi kembali.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (!result.isConfirmed) return;
            router.delete(route('warehouse-stock-ins.destroy', item.id), {
                preserveScroll: true,
                onSuccess: () => {
                    Swal.fire({
                        icon: 'success',
                        title: 'Terhapus',
                        text: 'Barang masuk dihapus & stok disesuaikan.',
                        showConfirmButton: false,
                        timer: 1600,
                    });
                },
            });
        });
    };

    const numericQty = Math.max(0, parseInt(data.quantity || '0', 10) || 0);
    const prevStockQty = matchedStock ? Number(matchedStock.quantity || 0) : 0;
    const oldSameStockQty =
        editingItem &&
        matchedStock &&
        String(editingItem.warehouse_stock_id || '') === String(matchedStock.id)
            ? Number(editingItem.quantity || 0)
            : 0;
    const projectedStockQty = Math.max(0, prevStockQty - oldSameStockQty) + numericQty;

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">
                    Barang Masuk
                </h2>
            }
        >
            <Head title="Barang Masuk" />

            <datalist id="stock-in-provider-list">
                {(Array.isArray(providers) ? providers : []).map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>
            <datalist id="stock-in-item-list">
                {(Array.isArray(warehouseStocks) ? warehouseStocks : []).map((s) => (
                    <option key={s.id} value={s.name} />
                ))}
            </datalist>

            <div className="pb-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Header & Actions */}
                    <div className="p-4 sm:p-5 lg:p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                                <PackagePlus className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                                <span className="truncate">Riwayat Barang Masuk Gudang</span>
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                {summary.total_transaksi} transaksi · Otomatis menambah stok di{' '}
                                <Link
                                    href={route('warehouse-stocks.index')}
                                    className="font-semibold text-blue-700 hover:underline"
                                >
                                    Stok Gudang
                                </Link>
                            </p>
                        </div>
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full md:w-auto">
                            <ExportDropdown
                                pdfRoute={route('warehouse-stock-ins.export.pdf', filterParams)}
                                excelRoute={route('warehouse-stock-ins.export.excel', filterParams)}
                                className="w-full sm:w-auto min-h-[44px] justify-center"
                            />
                            <PrimaryButton
                                type="button"
                                onClick={openCreateModal}
                                className="w-full sm:w-auto justify-center min-h-[44px] whitespace-nowrap"
                            >
                                <Plus className="w-4 h-4 mr-1.5 shrink-0" aria-hidden="true" />
                                Catat Barang Masuk
                            </PrimaryButton>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                            <div className="bg-slate-900 text-white border border-slate-800 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between min-w-0">
                                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                    Total Qty Masuk
                                </h4>
                                <p className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1.5">
                                    {new Intl.NumberFormat('id-ID').format(summary.total_qty || 0)}
                                </p>
                                <p className="text-[11px] text-slate-300 mt-2">
                                    Sesuai filter aktif
                                </p>
                            </div>

                            <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between min-w-0">
                                <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                                    Total Transaksi
                                </h4>
                                <p className="text-2xl sm:text-3xl font-extrabold text-blue-700 tabular-nums mt-1.5">
                                    {new Intl.NumberFormat('id-ID').format(summary.total_transaksi || 0)}
                                </p>
                                <p className="text-xs text-slate-600 mt-2 tabular-nums">
                                    {summary.total_barang_unik || 0} jenis barang unik
                                </p>
                            </div>

                            <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between min-w-0">
                                <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                                    Qty Masuk Bulan Ini
                                </h4>
                                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums mt-1.5">
                                    {new Intl.NumberFormat('id-ID').format(summary.bulan_ini_qty || 0)}
                                </p>
                                <p className="text-xs text-slate-600 mt-2">
                                    {dayjs().format('MMMM YYYY')}
                                </p>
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
                                        placeholder="Cari barang, penyedia..."
                                        aria-label="Cari barang masuk"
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
                                    className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer ${
                                        mobileFiltersOpen || activeAdvancedFilterCount > 0
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                    }`}
                                >
                                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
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
                                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl cursor-pointer shrink-0"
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
                                } md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end`}
                            >
                                <div className="hidden md:block lg:col-span-4">
                                    <InputLabel value="Cari Barang / Penyedia / Catatan" />
                                    <TextInput
                                        type="text"
                                        className="w-full mt-1"
                                        placeholder="Ketik kata kunci..."
                                        value={filterSearch}
                                        onChange={(e) => setFilterSearch(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                                    />
                                </div>
                                <div className="lg:col-span-2">
                                    <InputLabel value="Bulan" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterBulan}
                                            onChange={setFilterBulan}
                                            options={MONTH_OPTIONS}
                                            searchable={false}
                                            icon={Calendar}
                                        />
                                    </div>
                                </div>
                                <div className="lg:col-span-2">
                                    <InputLabel value="Tahun" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterTahun}
                                            onChange={setFilterTahun}
                                            options={yearOptions}
                                            searchable={false}
                                        />
                                    </div>
                                </div>
                                <div className="lg:col-span-2">
                                    <InputLabel value="Penyedia" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={filterProvider}
                                            onChange={setFilterProvider}
                                            options={providerSelectOptions}
                                            placeholder="Semua Penyedia"
                                        />
                                    </div>
                                </div>
                                <div className="lg:col-span-2 grid grid-cols-2 sm:flex sm:justify-end gap-2">
                                    <PrimaryButton
                                        type="button"
                                        onClick={() => applyFilter()}
                                        className="min-h-[44px] justify-center"
                                    >
                                        Terapkan
                                    </PrimaryButton>
                                    {hasAnyFilter && (
                                        <SecondaryButton
                                            type="button"
                                            onClick={resetFilter}
                                            className="min-h-[44px] justify-center"
                                            title="Reset filter"
                                        >
                                            <RotateCcw className="w-4 h-4" />
                                        </SecondaryButton>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Mobile Card List (< md) */}
                        <div className="md:hidden space-y-3">
                            {paginatedItems.length > 0 ? (
                                paginatedItems.map((item) => (
                                    <div
                                        key={item.id}
                                        className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <span className="text-[11px] font-semibold text-slate-600 tabular-nums block">
                                                    {item.incoming_date
                                                        ? dayjs(item.incoming_date).format('DD MMM YYYY')
                                                        : '-'}
                                                </span>
                                                <h4 className="text-sm font-bold text-slate-900 leading-snug break-words mt-0.5">
                                                    {item.item_name}
                                                </h4>
                                                <p className="text-xs text-slate-600 mt-0.5 truncate">
                                                    Penyedia: {item.provider_name || '-'}
                                                </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span className="block text-[11px] font-semibold text-slate-500">
                                                    Qty Masuk
                                                </span>
                                                <span className="text-base font-extrabold text-emerald-700 tabular-nums">
                                                    +{new Intl.NumberFormat('id-ID').format(item.quantity || 0)}
                                                    {item.unit ? ` ${item.unit}` : ''}
                                                </span>
                                            </div>
                                        </div>

                                        {item.notes && (
                                            <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 break-words">
                                                {item.notes}
                                            </p>
                                        )}

                                        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer"
                                            >
                                                <Edit className="w-4 h-4 text-blue-700 shrink-0" />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-red-300 text-red-700 hover:bg-red-600 hover:text-white cursor-pointer"
                                            >
                                                <Trash2 className="w-4 h-4 shrink-0" />
                                                <span>Hapus</span>
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <EmptyStockInState
                                    hasAnyFilter={hasAnyFilter}
                                    onReset={resetFilter}
                                    onAdd={openCreateModal}
                                />
                            )}
                        </div>

                        {/* Desktop Table (md+) */}
                        <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold">
                                    <tr>
                                        <th className="px-4 py-3.5 w-12 text-center">No</th>
                                        <th className="px-4 py-3.5 w-36 whitespace-nowrap">
                                            Tanggal Masuk
                                        </th>
                                        <th className="px-4 py-3.5">Nama Barang</th>
                                        <th className="px-4 py-3.5">Penyedia</th>
                                        <th className="px-4 py-3.5 text-right w-24 whitespace-nowrap">
                                            Qty
                                        </th>
                                        <th className="px-4 py-3.5 w-24 whitespace-nowrap">Satuan</th>
                                        <th className="px-4 py-3.5">Catatan</th>
                                        <th className="px-4 py-3.5 text-center w-28">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 bg-white">
                                    {paginatedItems.length > 0 ? (
                                        paginatedItems.map((item, idx) => (
                                            <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-4 py-3.5 text-center text-xs text-slate-600 tabular-nums">
                                                    {(currentPage - 1) * itemsPerPage + idx + 1}
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap tabular-nums">
                                                    {item.incoming_date
                                                        ? dayjs(item.incoming_date).format('DD MMM YYYY')
                                                        : '-'}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="font-semibold text-slate-900">
                                                        {item.item_name}
                                                    </div>
                                                    {item.warehouse_stock && (
                                                        <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                            Stok gudang saat ini: {item.warehouse_stock.quantity}{' '}
                                                            {item.warehouse_stock.unit || ''}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-800">
                                                    {item.provider_name || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-bold text-emerald-700 whitespace-nowrap tabular-nums">
                                                    +{new Intl.NumberFormat('id-ID').format(item.quantity || 0)}
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                                                    {item.unit || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-700 max-w-xs break-words">
                                                    {item.notes || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                    <div className="inline-flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            title="Edit"
                                                            aria-label={`Edit ${item.item_name}`}
                                                            className="p-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-blue-700 hover:bg-slate-100 border border-slate-300 rounded-xl cursor-pointer transition-colors"
                                                        >
                                                            <Edit className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(item)}
                                                            title="Hapus"
                                                            aria-label={`Hapus ${item.item_name}`}
                                                            className="p-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-red-700 hover:bg-red-600 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl cursor-pointer transition-colors"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={8} className="p-6">
                                                <EmptyStockInState
                                                    hasAnyFilter={hasAnyFilter}
                                                    onReset={resetFilter}
                                                    onAdd={openCreateModal}
                                                />
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {safeItems.length > 0 && (
                        <ClientPagination
                            total={safeItems.length}
                            itemsPerPage={itemsPerPage}
                            currentPage={currentPage}
                            onPageChange={setCurrentPage}
                        />
                    )}
                </div>
            </div>

            {/* Modal Catat / Edit Barang Masuk */}
            <Modal show={isModalOpen} onClose={closeModal} maxWidth="2xl">
                <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                {editingItem ? 'Edit Barang Masuk' : 'Catat Barang Masuk'}
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5">
                                Jumlah stok di Stok Gudang akan otomatis diperbarui saat disimpan.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={closeModal}
                            aria-label="Tutup modal"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <InputLabel htmlFor="incoming_date" value="Tanggal Masuk *" />
                                <input
                                    id="incoming_date"
                                    type="date"
                                    value={data.incoming_date}
                                    onChange={(e) => setData('incoming_date', e.target.value)}
                                    required
                                    className="mt-1 block w-full min-h-[44px] px-3 border border-slate-300 rounded-xl text-sm text-slate-900 bg-white focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                                />
                                <InputError message={errors.incoming_date} className="mt-1" />
                            </div>

                            <div>
                                <InputLabel value="Pilih dari Stok Gudang (Opsional)" />
                                <div className="mt-1">
                                    <SearchableSelect
                                        options={stockSelectOptions}
                                        value={data.warehouse_stock_id}
                                        onChange={handleSelectWarehouseStock}
                                        placeholder="Cari barang di Stok Gudang..."
                                    />
                                </div>
                            </div>
                        </div>

                        <div>
                            <InputLabel htmlFor="item_name" value="Nama Barang *" />
                            <TextInput
                                id="item_name"
                                list="stock-in-item-list"
                                className="mt-1 block w-full min-h-[44px]"
                                placeholder="Pilih di atas atau ketik nama barang baru..."
                                value={data.item_name}
                                onChange={(e) => handleItemNameChange(e.target.value)}
                                required
                            />
                            <InputError message={errors.item_name} className="mt-1" />
                            {data.item_name.trim() !== '' && (
                                <div className="mt-1.5 text-xs flex items-center gap-1.5 text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 tabular-nums">
                                    <Box className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                                    {matchedStock ? (
                                        <span>
                                            Barang sudah ada di Stok Gudang (stok saat ini:{' '}
                                            <strong>
                                                {prevStockQty} {matchedStock.unit || data.unit || ''}
                                            </strong>
                                            {numericQty > 0 && (
                                                <>
                                                    {' '}
                                                    -&gt; setelah simpan:{' '}
                                                    <strong className="text-emerald-700">
                                                        {projectedStockQty} {matchedStock.unit || data.unit || ''}
                                                    </strong>
                                                </>
                                            )}
                                            ).
                                        </span>
                                    ) : (
                                        <span>
                                            Barang baru akan otomatis ditambahkan ke daftar{' '}
                                            <strong>Stok Gudang</strong>.
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        <div>
                            <InputLabel htmlFor="provider_name" value="Penyedia (Supplier)" />
                            <TextInput
                                id="provider_name"
                                list="stock-in-provider-list"
                                className="mt-1 block w-full min-h-[44px]"
                                placeholder="Nama penyedia..."
                                value={data.provider_name}
                                onChange={(e) => setData('provider_name', e.target.value)}
                            />
                            <InputError message={errors.provider_name} className="mt-1" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <InputLabel htmlFor="quantity" value="Qty Masuk *" />
                                <TextInput
                                    id="quantity"
                                    type="number"
                                    min="1"
                                    className="mt-1 block w-full min-h-[44px] tabular-nums"
                                    placeholder="0"
                                    value={data.quantity}
                                    onChange={(e) => setData('quantity', e.target.value)}
                                    required
                                />
                                <InputError message={errors.quantity} className="mt-1" />
                            </div>
                            <div>
                                <InputLabel htmlFor="unit" value="Satuan" />
                                <TextInput
                                    id="unit"
                                    className="mt-1 block w-full min-h-[44px]"
                                    placeholder="Contoh: Box, Pcs, Unit"
                                    value={data.unit}
                                    onChange={(e) => setData('unit', e.target.value)}
                                />
                                <InputError message={errors.unit} className="mt-1" />
                            </div>
                        </div>

                        <div>
                            <InputLabel htmlFor="notes" value="Catatan" />
                            <textarea
                                id="notes"
                                rows="3"
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                placeholder="Catatan tambahan (opsional)..."
                                className="mt-1 block w-full border-slate-300 focus:border-blue-600 focus:ring-blue-600 rounded-xl text-sm text-slate-900 shadow-sm"
                            />
                            <InputError message={errors.notes} className="mt-1" />
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-slate-200">
                        <SecondaryButton
                            type="button"
                            onClick={closeModal}
                            className="min-h-[44px] justify-center"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton
                            disabled={processing}
                            className="min-h-[44px] justify-center"
                        >
                            {processing ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Barang Masuk'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

function EmptyStockInState({ hasAnyFilter, onReset, onAdd }) {
    return (
        <div className="px-4 py-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-700">
                {hasAnyFilter
                    ? 'Tidak ada data barang masuk yang cocok dengan filter.'
                    : 'Belum ada data barang masuk tercatat.'}
            </p>
            <div className="flex items-center justify-center gap-2">
                {hasAnyFilter ? (
                    <SecondaryButton type="button" onClick={onReset} className="min-h-[44px]">
                        Reset Filter
                    </SecondaryButton>
                ) : (
                    <PrimaryButton type="button" onClick={onAdd} className="min-h-[44px]">
                        <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                        Catat Barang Masuk
                    </PrimaryButton>
                )}
            </div>
        </div>
    );
}

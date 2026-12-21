import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import React, { useState, useMemo } from 'react';
import { Head, Link, usePage, useForm, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Fuse from 'fuse.js';
import {
    Search,
    Edit,
    Trash2,
    Box,
    X,
    Share2,
    Copy,
    CheckCircle,
    Info,
    Boxes,
    Banknote,
    PackagePlus,
} from 'lucide-react';
import Swal from 'sweetalert2';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import useEscapeKey from '@/Hooks/useEscapeKey';

const formatDateField = (val) => {
    if (!val) return '';
    return String(val).slice(0, 10);
};

export default function Index({ items = [], isShared = false, providers = [] }) {
    const { auth } = usePage().props;
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

    useEscapeKey(isModalOpen || isDetailModalOpen, () => {
        if (isModalOpen) setIsModalOpen(false);
        if (isDetailModalOpen) setIsDetailModalOpen(false);
    });

    const [copied, setCopied] = useState(false);
    const [selectedColumns, setSelectedColumns] = useState({
        code: true,
        name: true,
        category: true,
        price: true,
        quantity: true,
        unit: true,
        link: true,
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    const { data, setData, put, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        name: '',
        code: '',
        category: '',
        quantity: '',
        unit: '',
        minimum_stock: '',
        location: '',
        notes: '',
        link: '',
        incoming_date: '',
        po_date: '',
        provider_name: '',
        price: '',
    });

    const safeItems = useMemo(() => (Array.isArray(items) ? items : []), [items]);

    const fuse = useMemo(
        () =>
            new Fuse(safeItems, {
                keys: ['name', 'code', 'category', 'link'],
                threshold: 0.3,
                ignoreLocation: true,
            }),
        [safeItems]
    );

    const filteredItems = useMemo(() => {
        if (!searchTerm.trim()) return safeItems;
        return fuse.search(searchTerm.trim()).map((result) => result.item);
    }, [fuse, searchTerm, safeItems]);

    const paginatedItems = useMemo(
        () => filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
        [filteredItems, currentPage, itemsPerPage]
    );

    const totalStock = useMemo(
        () => safeItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
        [safeItems]
    );

    const totalNilaiGudang = useMemo(
        () =>
            safeItems.reduce((sum, item) => {
                const qty = Number(item.quantity) || 0;
                const price = Number(item.price) || 0;
                return sum + qty * price;
            }, 0),
        [safeItems]
    );

    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    const fillFormFromItem = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            name: item.name || '',
            code: item.code || '',
            category: item.category || '',
            quantity: item.quantity !== null && item.quantity !== undefined ? String(item.quantity) : '0',
            unit: item.unit || '',
            minimum_stock:
                item.minimum_stock !== null && item.minimum_stock !== undefined
                    ? String(item.minimum_stock)
                    : '0',
            location: item.location || '',
            notes: item.notes || '',
            link: item.link || '',
            incoming_date: formatDateField(item.incoming_date),
            po_date: formatDateField(item.po_date),
            provider_name: item.provider ? item.provider.name : '',
            price: item.price !== null && item.price !== undefined ? String(item.price) : '',
        });
    };

    const openEditModal = (item) => {
        fillFormFromItem(item);
        setIsModalOpen(true);
    };

    const openDetailModal = (item) => {
        fillFormFromItem(item);
        setIsDetailModalOpen(true);
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Hapus Barang dari Stok Gudang?',
            text: `"${item.name}" akan dihapus permanen dan tidak dapat dikembalikan.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('warehouse-stocks.destroy', item.id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus',
                            text: 'Data barang berhasil dihapus.',
                            showConfirmButton: false,
                            timer: 1600,
                        });
                    },
                });
            }
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!editingItem) return;

        put(route('warehouse-stocks.update', editingItem.id), {
            preserveScroll: true,
            onSuccess: () => {
                setIsModalOpen(false);
                setIsDetailModalOpen(false);
                setEditingItem(null);
                reset();
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: 'Data barang berhasil diperbarui.',
                    showConfirmButton: false,
                    timer: 1600,
                });
            },
        });
    };

    const handleToggleShare = () => {
        router.post(
            route('warehouse-stocks.toggleShare'),
            { is_active: !isShared },
            { preserveScroll: true }
        );
    };

    const copyToClipboard = () => {
        const activeCols = Object.entries(selectedColumns)
            .filter(([_, isActive]) => isActive)
            .map(([col]) => col)
            .join(',');
        const queryParams = activeCols ? `?cols=${activeCols}` : '';
        const publicUrl = window.location.origin + '/shared/stok-gudang' + queryParams;
        navigator.clipboard.writeText(publicUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const formatIdr = (val) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(Number(val) || 0);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight">
                    Stok Gudang
                </h2>
            }
        >
            <Head title="Stok Gudang" />

            <datalist id="warehouse-provider-list">
                {(Array.isArray(providers) ? providers : []).map((p) => (
                    <option key={p.id} value={p.name} />
                ))}
            </datalist>

            <div className="pb-6 pt-0 space-y-5">
                {/* Header & Actions */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 lg:p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2.5">
                            <Box className="w-5 h-5 text-blue-600 shrink-0" aria-hidden="true" />
                            <span className="truncate">Daftar Stok Gudang</span>
                        </h1>
                        <p className="mt-1 text-xs sm:text-sm text-slate-600">
                            Kelola dan edit detail barang gudang. Penambahan barang atau stok baru dilakukan lewat menu Barang Masuk.
                        </p>
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full md:w-auto">
                        <ExportDropdown
                            pdfRoute={route('warehouse-stocks.export.pdf')}
                            excelRoute={route('warehouse-stocks.export.excel')}
                            className="w-full sm:w-auto min-h-[44px] justify-center"
                        />
                        <Link
                            href={route('warehouse-stock-ins.index')}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs sm:text-sm transition-colors shadow-sm w-full sm:w-auto whitespace-nowrap"
                        >
                            <PackagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Barang Masuk</span>
                        </Link>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-sm flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                                Total Nilai Gudang
                            </p>
                            <h3 className="text-xl sm:text-2xl font-extrabold text-white tabular-nums mt-1 break-words">
                                {formatIdr(totalNilaiGudang)}
                            </h3>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                            <Banknote className="w-5 h-5 text-slate-200" aria-hidden="true" />
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                                Total Stok Barang
                            </p>
                            <h3 className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                                {new Intl.NumberFormat('id-ID').format(totalStock)}
                            </h3>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                            <Boxes className="w-5 h-5 text-slate-700" aria-hidden="true" />
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                                Jenis Barang
                            </p>
                            <h3 className="text-2xl font-extrabold text-blue-700 tabular-nums mt-1">
                                {new Intl.NumberFormat('id-ID').format(safeItems.length)}
                            </h3>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                            <Box className="w-5 h-5 text-slate-700" aria-hidden="true" />
                        </div>
                    </div>
                </div>

                {/* Public Share Panel */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col gap-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                            <div
                                className={`p-3 rounded-xl shrink-0 ${
                                    isShared
                                        ? 'bg-emerald-700 text-white'
                                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                                }`}
                            >
                                <Share2 className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                                    Berbagi Link Publik
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-600">
                                    {isShared
                                        ? 'Link publik aktif dan dapat diakses oleh siapa saja.'
                                        : 'Link publik saat ini nonaktif.'}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                            {isShared && (
                                <button
                                    type="button"
                                    onClick={copyToClipboard}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 transition-colors cursor-pointer"
                                >
                                    {copied ? (
                                        <CheckCircle className="w-4 h-4 text-emerald-700" />
                                    ) : (
                                        <Copy className="w-4 h-4" />
                                    )}
                                    <span>{copied ? 'Tersalin!' : 'Salin Link'}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleToggleShare}
                                className={`px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-bold shadow-sm transition-colors cursor-pointer ${
                                    isShared
                                        ? 'bg-red-600 text-white hover:bg-red-700'
                                        : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                            >
                                {isShared ? 'Matikan Link' : 'Aktifkan Link'}
                            </button>
                        </div>
                    </div>
                    {isShared && (
                        <div className="pt-3 border-t border-slate-200">
                            <p className="text-xs sm:text-sm font-semibold text-slate-700 mb-2.5">
                                Pilih kolom yang ditampilkan pada link publik:
                            </p>
                            <div className="flex flex-wrap gap-3 sm:gap-4">
                                {Object.keys(selectedColumns).map((col) => (
                                    <label
                                        key={col}
                                        className="flex items-center gap-2 cursor-pointer text-xs sm:text-sm text-slate-700"
                                    >
                                        <input
                                            type="checkbox"
                                            className="rounded border-slate-300 text-blue-600 shadow-sm focus:ring-blue-600"
                                            checked={selectedColumns[col]}
                                            onChange={(e) =>
                                                setSelectedColumns({
                                                    ...selectedColumns,
                                                    [col]: e.target.checked,
                                                })
                                            }
                                        />
                                        <span>
                                            {col === 'code'
                                                ? 'AKL/AKD'
                                                : col === 'name'
                                                  ? 'Nama Barang'
                                                  : col === 'category'
                                                    ? 'Kategori'
                                                    : col === 'price'
                                                      ? 'Harga Satuan (Rp)'
                                                      : col === 'quantity'
                                                        ? 'Stok'
                                                        : col === 'unit'
                                                          ? 'Satuan'
                                                          : col === 'link'
                                                            ? 'Link E-Katalog'
                                                            : col}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Directory Container */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-slate-50">
                        <div className="relative w-full sm:w-96">
                            <Search
                                className="h-4 w-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                            />
                            <input
                                type="text"
                                className="block w-full min-h-[44px] pl-10 pr-3 py-2 border border-slate-300 rounded-xl bg-white text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                                placeholder="Cari nama barang, AKL/AKD, kategori..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="text-xs sm:text-sm font-medium text-slate-600 bg-white px-4 py-2.5 rounded-xl border border-slate-200 tabular-nums text-center sm:text-left">
                            Total Data:{' '}
                            <span className="text-slate-900 font-bold">{filteredItems.length}</span>
                        </div>
                    </div>

                    {/* Mobile Cards (< md) */}
                    <div className="md:hidden p-3.5 space-y-3 bg-slate-50">
                        {paginatedItems.length > 0 ? (
                            paginatedItems.map((item) => {
                                const isLow =
                                    item.minimum_stock !== null &&
                                    item.minimum_stock !== undefined &&
                                    Number(item.quantity) <= Number(item.minimum_stock);
                                return (
                                    <div
                                        key={item.id}
                                        className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
                                    >
                                        <div
                                            onClick={() => openDetailModal(item)}
                                            className="cursor-pointer space-y-2"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <h4 className="font-bold text-slate-900 text-sm leading-snug break-words">
                                                        {item.name}
                                                    </h4>
                                                    <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                        AKL/AKD: {item.code || '-'} · {item.category || '-'}
                                                    </p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="block text-[11px] font-semibold text-slate-500">
                                                        Stok
                                                    </span>
                                                    <span
                                                        className={`text-base font-extrabold tabular-nums ${
                                                            isLow ? 'text-red-700' : 'text-slate-900'
                                                        }`}
                                                    >
                                                        {item.quantity} {item.unit || ''}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-slate-700 pt-2 border-t border-slate-100 tabular-nums">
                                                <span>
                                                    Harga:{' '}
                                                    <strong>
                                                        {item.price ? formatIdr(item.price) : '-'}
                                                    </strong>
                                                </span>
                                                {item.link && (
                                                    <a
                                                        href={item.link}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="text-blue-700 font-semibold hover:underline"
                                                    >
                                                        E-Katalog
                                                    </a>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                                            >
                                                <Edit className="w-4 h-4 shrink-0" />
                                                <span>Edit Barang</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                aria-label={`Hapus ${item.name}`}
                                                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-red-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
                                <p className="text-sm text-slate-600">
                                    Tidak ada data stok gudang yang ditemukan.
                                </p>
                                <Link
                                    href={route('warehouse-stock-ins.index')}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold"
                                >
                                    <PackagePlus className="w-4 h-4" />
                                    <span>Catat lewat Barang Masuk</span>
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Desktop Table (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-700">
                            <thead className="text-[11px] font-bold text-slate-600 uppercase tracking-wider bg-slate-100 border-b border-slate-200">
                                <tr>
                                    <th className="px-5 py-3.5">AKL/AKD</th>
                                    <th className="px-5 py-3.5">Nama Barang</th>
                                    <th className="px-4 py-3.5">Kategori</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">
                                        Harga Satuan (Rp)
                                    </th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Stok</th>
                                    <th className="px-4 py-3.5">Satuan</th>
                                    <th className="px-4 py-3.5">Link E-Katalog</th>
                                    <th className="px-5 py-3.5 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {paginatedItems.length > 0 ? (
                                    paginatedItems.map((item) => {
                                        const isLow =
                                            item.minimum_stock !== null &&
                                            item.minimum_stock !== undefined &&
                                            Number(item.quantity) <= Number(item.minimum_stock);
                                        return (
                                            <tr
                                                key={item.id}
                                                onClick={() => openDetailModal(item)}
                                                className="hover:bg-slate-50 transition-colors cursor-pointer"
                                            >
                                                <td className="px-5 py-3.5 whitespace-nowrap text-slate-600 font-medium">
                                                    {item.code || '-'}
                                                </td>
                                                <td className="px-5 py-3.5 font-bold text-slate-900">
                                                    {item.name}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                                                    {item.category || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-right font-medium text-slate-900 tabular-nums">
                                                    {item.price ? formatIdr(item.price) : '-'}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums">
                                                    <span
                                                        className={`font-bold ${
                                                            isLow ? 'text-red-700' : 'text-slate-900'
                                                        }`}
                                                    >
                                                        {item.quantity}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                                                    {item.unit || '-'}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    {item.link ? (
                                                        <a
                                                            href={item.link}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="text-blue-700 font-semibold hover:underline"
                                                        >
                                                            Buka E-Katalog
                                                        </a>
                                                    ) : (
                                                        <span className="text-slate-500">-</span>
                                                    )}
                                                </td>
                                                <td
                                                    className="px-5 py-3.5 text-right whitespace-nowrap"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                                                            title="Edit Barang"
                                                        >
                                                            <Edit className="w-3.5 h-3.5 shrink-0" />
                                                            <span>Edit Barang</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(item)}
                                                            aria-label={`Hapus ${item.name}`}
                                                            className="p-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-red-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer"
                                                            title="Hapus Barang"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td
                                            colSpan="8"
                                            className="px-6 py-10 text-center text-slate-600"
                                        >
                                            Tidak ada data stok yang ditemukan. Gunakan menu{' '}
                                            <Link
                                                href={route('warehouse-stock-ins.index')}
                                                className="font-semibold text-blue-700 hover:underline"
                                            >
                                                Barang Masuk
                                            </Link>{' '}
                                            untuk menambahkan barang dan stok baru.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {filteredItems.length > 0 && (
                        <div className="border-t border-slate-200">
                            <ClientPagination
                                total={filteredItems.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                            />
                        </div>
                    )}
                </div>

                {/* MODAL EDIT BARANG */}
                <Modal
                    show={isModalOpen && Boolean(editingItem)}
                    onClose={() => setIsModalOpen(false)}
                    maxWidth="2xl"
                >
                    {editingItem && (
                        <form onSubmit={handleSubmit} className="overflow-hidden">
                            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
                                <h3 className="text-base sm:text-lg font-bold flex items-center gap-2">
                                    <Edit className="w-5 h-5 text-white shrink-0" />
                                    <span>Edit Barang</span>
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    aria-label="Tutup modal edit"
                                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                                <div className="p-5 sm:p-6 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-2">
                                            <InputLabel htmlFor="name" value="Nama Barang *" />
                                            <TextInput
                                                id="name"
                                                type="text"
                                                value={data.name}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('name', e.target.value)}
                                                required
                                            />
                                            <InputError message={errors.name} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="code" value="AKL/AKD" />
                                            <TextInput
                                                id="code"
                                                type="text"
                                                value={data.code}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('code', e.target.value)}
                                            />
                                            <InputError message={errors.code} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="category" value="Kategori" />
                                            <TextInput
                                                id="category"
                                                type="text"
                                                value={data.category}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('category', e.target.value)}
                                            />
                                            <InputError message={errors.category} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="price" value="Harga Satuan (Rp)" />
                                            <div className="relative mt-1">
                                                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-600 text-sm">
                                                    Rp
                                                </span>
                                                <TextInput
                                                    id="price"
                                                    type="number"
                                                    min="0"
                                                    value={data.price}
                                                    className="block w-full pl-9 min-h-[44px] tabular-nums"
                                                    onChange={(e) => setData('price', e.target.value)}
                                                />
                                            </div>
                                            <InputError message={errors.price} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="quantity" value="Jumlah Stok (Koreksi) *" />
                                            <TextInput
                                                id="quantity"
                                                type="number"
                                                min="0"
                                                value={data.quantity}
                                                className="mt-1 block w-full min-h-[44px] tabular-nums"
                                                onChange={(e) => setData('quantity', e.target.value)}
                                                required
                                            />
                                            <InputError message={errors.quantity} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="unit" value="Satuan" />
                                            <TextInput
                                                id="unit"
                                                type="text"
                                                value={data.unit}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('unit', e.target.value)}
                                            />
                                            <InputError message={errors.unit} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="minimum_stock" value="Batas Minimum Stok" />
                                            <TextInput
                                                id="minimum_stock"
                                                type="number"
                                                min="0"
                                                value={data.minimum_stock}
                                                className="mt-1 block w-full min-h-[44px] tabular-nums"
                                                onChange={(e) => setData('minimum_stock', e.target.value)}
                                            />
                                            <InputError message={errors.minimum_stock} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="location" value="Lokasi Rak / Gudang" />
                                            <TextInput
                                                id="location"
                                                type="text"
                                                value={data.location}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('location', e.target.value)}
                                            />
                                            <InputError message={errors.location} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="provider_name_edit" value="Nama Penyedia" />
                                            <TextInput
                                                id="provider_name_edit"
                                                list="warehouse-provider-list"
                                                type="text"
                                                value={data.provider_name}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('provider_name', e.target.value)}
                                            />
                                            <InputError message={errors.provider_name} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="incoming_date_edit" value="Tanggal Masuk Terakhir" />
                                            <TextInput
                                                id="incoming_date_edit"
                                                type="date"
                                                value={data.incoming_date}
                                                className="mt-1 block w-full min-h-[44px] tabular-nums"
                                                onChange={(e) => setData('incoming_date', e.target.value)}
                                            />
                                            <InputError message={errors.incoming_date} className="mt-1" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="po_date_edit" value="Tanggal PO" />
                                            <TextInput
                                                id="po_date_edit"
                                                type="date"
                                                value={data.po_date}
                                                className="mt-1 block w-full min-h-[44px] tabular-nums"
                                                onChange={(e) => setData('po_date', e.target.value)}
                                            />
                                            <InputError message={errors.po_date} className="mt-1" />
                                        </div>

                                        <div className="md:col-span-2">
                                            <InputLabel htmlFor="link" value="Link E-Katalog (Opsional)" />
                                            <TextInput
                                                id="link"
                                                type="url"
                                                value={data.link}
                                                className="mt-1 block w-full min-h-[44px]"
                                                onChange={(e) => setData('link', e.target.value)}
                                                placeholder="https://..."
                                            />
                                            <InputError message={errors.link} className="mt-1" />
                                        </div>

                                        <div className="md:col-span-2">
                                            <InputLabel htmlFor="notes" value="Keterangan" />
                                            <textarea
                                                id="notes"
                                                value={data.notes}
                                                className="mt-1 block w-full border-slate-300 focus:border-blue-600 focus:ring-blue-600 rounded-xl text-sm shadow-sm"
                                                onChange={(e) => setData('notes', e.target.value)}
                                                rows="3"
                                            />
                                            <InputError message={errors.notes} className="mt-1" />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 px-5 py-4 border-t border-slate-200 bg-slate-50">
                                    <SecondaryButton
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="min-h-[44px] justify-center"
                                    >
                                        Batal
                                    </SecondaryButton>
                                    <PrimaryButton
                                        disabled={processing}
                                        className="min-h-[44px] justify-center"
                                    >
                                        {processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                    </PrimaryButton>
                                </div>
                            </form>
                        )}
                </Modal>

                {/* DETAIL MODAL */}
                <Modal
                    show={isDetailModalOpen && Boolean(editingItem)}
                    onClose={() => setIsDetailModalOpen(false)}
                    maxWidth="2xl"
                >
                    {editingItem && (
                        <form onSubmit={handleSubmit} className="overflow-hidden">
                            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
                                <h3 className="text-base sm:text-lg font-bold flex items-center gap-2">
                                    <Info className="w-5 h-5 text-white shrink-0" />
                                    <span>Detail &amp; Info Tambahan Barang</span>
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setIsDetailModalOpen(false)}
                                    aria-label="Tutup detail"
                                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors cursor-pointer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                                <div className="p-5 sm:p-6 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                        <h4 className="font-bold text-slate-900 text-base sm:text-lg">
                                            {editingItem.name}
                                        </h4>
                                        <p className="text-blue-700 text-xs sm:text-sm font-medium mt-0.5">
                                            AKL/AKD: {editingItem.code || '-'}
                                        </p>
                                    </div>

                                    <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                                        <h5 className="font-bold text-sm text-slate-900 border-b border-slate-200 pb-2">
                                            Informasi Utama
                                        </h5>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                                            <div>
                                                <span className="block text-xs text-slate-500">Kategori</span>
                                                <span className="font-semibold text-slate-900">
                                                    {editingItem.category || '-'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-xs text-slate-500">Lokasi</span>
                                                <span className="font-semibold text-slate-900">
                                                    {editingItem.location || '-'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-xs text-slate-500">Harga Satuan</span>
                                                <span className="font-semibold text-slate-900 tabular-nums">
                                                    {editingItem.price ? formatIdr(editingItem.price) : '-'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-xs text-slate-500">Jumlah Stok</span>
                                                <span className="font-semibold text-slate-900 tabular-nums">
                                                    {editingItem.quantity} {editingItem.unit || ''}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-xs text-slate-500">Total Nilai</span>
                                                <span className="font-bold text-emerald-700 tabular-nums">
                                                    {editingItem.price && editingItem.quantity
                                                        ? formatIdr(editingItem.price * editingItem.quantity)
                                                        : '-'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-xs text-slate-500">Stok Minimum</span>
                                                <span className="font-semibold text-slate-900 tabular-nums">
                                                    {editingItem.minimum_stock ?? 0} {editingItem.unit || ''}
                                                </span>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <span className="block text-xs text-slate-500">Keterangan</span>
                                                <span className="font-medium text-slate-900 whitespace-pre-wrap">
                                                    {editingItem.notes || '-'}
                                                </span>
                                            </div>
                                            {editingItem.link && (
                                                <div className="sm:col-span-2">
                                                    <span className="block text-xs text-slate-500">
                                                        Link E-Katalog
                                                    </span>
                                                    <a
                                                        href={editingItem.link}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-blue-700 font-semibold hover:underline break-all"
                                                    >
                                                        {editingItem.link}
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="pt-2 border-t border-slate-200">
                                        <h5 className="font-bold text-sm text-slate-900 mb-3">
                                            Informasi Tambahan
                                        </h5>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <InputLabel htmlFor="incoming_date" value="Tanggal Barang Masuk" />
                                                <TextInput
                                                    id="incoming_date"
                                                    type="date"
                                                    value={data.incoming_date}
                                                    className="mt-1 block w-full min-h-[44px] tabular-nums"
                                                    onChange={(e) => setData('incoming_date', e.target.value)}
                                                />
                                                <InputError message={errors.incoming_date} className="mt-1" />
                                            </div>
                                            <div>
                                                <InputLabel htmlFor="po_date" value="Tanggal PO" />
                                                <TextInput
                                                    id="po_date"
                                                    type="date"
                                                    value={data.po_date}
                                                    className="mt-1 block w-full min-h-[44px] tabular-nums"
                                                    onChange={(e) => setData('po_date', e.target.value)}
                                                />
                                                <InputError message={errors.po_date} className="mt-1" />
                                            </div>
                                            <div className="sm:col-span-2">
                                                <InputLabel htmlFor="provider_name" value="Nama Penyedia" />
                                                <TextInput
                                                    id="provider_name"
                                                    list="warehouse-provider-list"
                                                    type="text"
                                                    value={data.provider_name}
                                                    className="mt-1 block w-full min-h-[44px]"
                                                    onChange={(e) => setData('provider_name', e.target.value)}
                                                />
                                                <InputError message={errors.provider_name} className="mt-1" />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col-reverse sm:flex-row justify-between gap-2.5 px-5 py-4 border-t border-slate-200 bg-slate-50">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const item = editingItem;
                                            setIsDetailModalOpen(false);
                                            openEditModal(item);
                                        }}
                                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 bg-white hover:bg-slate-100 text-blue-700 border border-blue-600 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                                    >
                                        <Edit className="w-4 h-4" />
                                        <span>Edit Barang Lengkap</span>
                                    </button>
                                    <div className="flex flex-col-reverse sm:flex-row gap-2">
                                        <SecondaryButton
                                            type="button"
                                            onClick={() => setIsDetailModalOpen(false)}
                                            className="min-h-[44px] justify-center"
                                        >
                                            Tutup
                                        </SecondaryButton>
                                        <PrimaryButton
                                            disabled={processing}
                                            className="min-h-[44px] justify-center"
                                        >
                                            {processing ? 'Menyimpan...' : 'Simpan Info'}
                                        </PrimaryButton>
                                    </div>
                                </div>
                            </form>
                        )}
                </Modal>
            </div>
        </AuthenticatedLayout>
    );
}

import { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import Swal from 'sweetalert2';
import Modal from '@/Components/Modal';
import MoneyInput from './Components/MoneyInput';
import { formatRp, formatDateId, todayIso } from './direksiUtils';

const createEmptyCnRow = () => ({
    outlet_name: '',
    invoice_value: '',
    item_date: todayIso(),
    requested_amount: '',
    payment_method: 'TF',
    description: '',
});

export default function DraftMarketing({
    auth,
    items = [],
    summary = {},
    filters = {},
    outletNames = [],
}) {
    const [searchText, setSearchText] = useState(filters.search || '');
    const [showAddModal, setShowAddModal] = useState(false);
    const [addRows, setAddRows] = useState([createEmptyCnRow()]);
    const [submitting, setSubmitting] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [editData, setEditData] = useState({});

    const applyFilters = (next) => {
        router.get(
            route('direksi.marketing-support.index'),
            {
                status: next.status ?? filters.status ?? 'draft',
                search: next.search !== undefined ? next.search : searchText,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const updateAddRow = (idx, field, val) => {
        setAddRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
    };

    const submitAdd = (e) => {
        e.preventDefault();
        setSubmitting(true);
        router.post(
            route('direksi.drafts.store'),
            {
                source_module: 'marketing_support',
                section_code: '05',
                rows: addRows,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowAddModal(false);
                    setAddRows([createEmptyCnRow()]);
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const openEditModal = (item) => {
        setEditItem(item);
        setEditData({
            outlet_name: item.outlet_name || '',
            invoice_value: String(Math.round(item.invoice_value || 0)),
            item_date: item.item_date || todayIso(),
            requested_amount: String(Math.round(item.requested_amount || 0)),
            payment_method: item.payment_method || 'TF',
            description: item.description || '',
        });
    };

    const submitEdit = (e) => {
        e.preventDefault();
        if (!editItem) return;
        setSubmitting(true);
        router.put(route('direksi.drafts.update', editItem.id), editData, {
            preserveScroll: true,
            onSuccess: () => setEditItem(null),
            onFinish: () => setSubmitting(false),
        });
    };

    const handleDelete = (item) => {
        Swal.fire({
            icon: 'warning',
            title: 'Hapus Draft CN?',
            text: 'Baris draft CN ini akan dihapus permanen.',
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
        }).then((res) => {
            if (res.isConfirmed) {
                router.delete(route('direksi.drafts.destroy', item.id), { preserveScroll: true });
            }
        });
    };

    const statusTabs = [
        { key: 'draft', label: 'Draft', count: summary.active_count || 0 },
        { key: 'submitted', label: 'Terkirim', count: summary.submitted_count || 0 },
        { key: 'all', label: 'Semua', count: summary.all_count || 0 },
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl text-slate-900">Marketing Support</h2>}
        >
            <Head title="Marketing Support - Direksi" />

            <datalist id="direksi-cn-outlet-list">
                {outletNames.map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>

            <div className="space-y-5 pb-6">
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={() => {
                            setAddRows([createEmptyCnRow()]);
                            setShowAddModal(true);
                        }}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 transition-colors"
                    >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>Tambah Draft CN</span>
                    </button>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Draft CN Aktif</p>
                        <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                            {summary.active_count || 0} item
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Nominal Draft CN</p>
                        <p className="mt-1.5 text-2xl font-bold text-[#1d4ed8] tabular-nums">
                            {formatRp(summary.active_total || 0)}
                        </p>
                    </div>
                </div>

                {/* Filters */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {statusTabs.map((t) => {
                            const active = (filters.status || 'draft') === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => applyFilters({ status: t.key })}
                                    className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors ${
                                        active
                                            ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                    }`}
                                >
                                    {t.label} ({t.count})
                                </button>
                            );
                        })}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters({ search: searchText });
                        }}
                        className="flex gap-2"
                    >
                        <div className="relative flex-1 min-w-0">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                placeholder="Cari outlet / tujuan CN, keterangan..."
                                className="w-full min-h-[44px] pl-9 pr-3 rounded-lg border-slate-300 text-sm text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            />
                        </div>
                        <button
                            type="submit"
                            className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                        >
                            Cari
                        </button>
                    </form>
                </div>

                {/* List */}
                {items.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                        <p className="text-sm font-semibold text-slate-800">Belum ada data draft CN.</p>
                        <p className="text-xs text-slate-500 mt-1">Klik Tambah Draft CN untuk menginput pengajuan baru.</p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table */}
                        <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold">Outlet / Tujuan CN</th>
                                        <th className="px-4 py-3 font-semibold text-right">Nilai INV</th>
                                        <th className="px-4 py-3 font-semibold">Tgl Bayar</th>
                                        <th className="px-4 py-3 font-semibold text-right">Nilai CN</th>
                                        <th className="px-4 py-3 font-semibold text-center">Metode</th>
                                        <th className="px-4 py-3 font-semibold">Status</th>
                                        <th className="px-4 py-3 font-semibold text-right w-32">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {items.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3.5 align-top">
                                                <div className="font-semibold text-slate-900">{item.outlet_name || '-'}</div>
                                                {item.description && (
                                                    <div className="text-xs text-slate-500 mt-0.5">{item.description}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 align-top text-right tabular-nums text-slate-700 whitespace-nowrap">
                                                {formatRp(item.invoice_value)}
                                            </td>
                                            <td className="px-4 py-3.5 align-top text-slate-700 whitespace-nowrap">
                                                {formatDateId(item.item_date)}
                                            </td>
                                            <td className="px-4 py-3.5 align-top text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRp(item.requested_amount)}
                                            </td>
                                            <td className="px-4 py-3.5 align-top text-center font-semibold text-slate-700">
                                                {item.payment_method || 'TF'}
                                            </td>
                                            <td className="px-4 py-3.5 align-top">
                                                {item.status === 'submitted' ? (
                                                    <div>
                                                        <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded border border-emerald-700 text-emerald-800 bg-white">
                                                            Terkirim
                                                        </span>
                                                        <div className="text-xs text-slate-500 mt-1">
                                                            {formatDateId(item.submitted_date)}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded border border-slate-300 text-slate-700 bg-white">
                                                        Draft
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 align-top text-right">
                                                {item.status === 'draft' ? (
                                                    <div className="inline-flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            aria-label="Edit draft CN"
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(item)}
                                                            aria-label="Hapus draft CN"
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-red-800 hover:border-red-700"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-500">Terkunci</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Vertical Cards */}
                        <div className="lg:hidden space-y-3">
                            {items.map((item) => (
                                <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 break-words">{item.outlet_name || '-'}</p>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                Bayar {formatDateId(item.item_date)} · {item.payment_method || 'TF'}
                                            </p>
                                        </div>
                                        {item.status === 'submitted' ? (
                                            <div className="text-right shrink-0">
                                                <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded border border-emerald-700 text-emerald-800 bg-white">
                                                    Terkirim
                                                </span>
                                                <p className="text-xs text-slate-500 mt-0.5">{formatDateId(item.submitted_date)}</p>
                                            </div>
                                        ) : (
                                            <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded border border-slate-300 text-slate-700 bg-white shrink-0">
                                                Draft
                                            </span>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                                        <div>
                                            <span className="text-slate-500 block">Nilai INV</span>
                                            <span className="font-semibold text-slate-800 tabular-nums">{formatRp(item.invoice_value)}</span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-slate-500 block">Nilai CN</span>
                                            <span className="font-bold text-[#1d4ed8] tabular-nums">{formatRp(item.requested_amount)}</span>
                                        </div>
                                    </div>

                                    {item.description && (
                                        <p className="text-xs text-slate-600">{item.description}</p>
                                    )}

                                    {item.status === 'draft' && (
                                        <div className="flex gap-2 pt-2 border-t border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
                                            >
                                                <Pencil className="w-4 h-4" />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-red-800"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                <span>Hapus</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* Modal Multi-Baris Tambah Draft CN */}
            <Modal show={showAddModal} onClose={() => setShowAddModal(false)} maxWidth="5xl">
                <form onSubmit={submitAdd} className="p-5 sm:p-6 bg-white space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                        <h3 className="text-lg font-bold text-slate-900">Tambah Draft 05 Pengajuan CN</h3>
                        <button
                            type="button"
                            onClick={() => setShowAddModal(false)}
                            aria-label="Tutup modal"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                        {addRows.map((row, idx) => (
                            <div key={idx} className="p-4 border border-slate-200 rounded-xl space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                        Baris #{idx + 1}
                                    </span>
                                    {addRows.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setAddRows((prev) => prev.filter((_, i) => i !== idx))}
                                            className="min-h-[44px] px-3 text-xs font-semibold text-red-800 hover:underline"
                                        >
                                            Hapus Baris
                                        </button>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Outlet / Tujuan CN</label>
                                        <input
                                            type="text"
                                            list="direksi-cn-outlet-list"
                                            value={row.outlet_name}
                                            onChange={(e) => updateAddRow(idx, 'outlet_name', e.target.value)}
                                            placeholder="Nama outlet / tujuan"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai INV (Rp)</label>
                                        <MoneyInput
                                            value={row.invoice_value}
                                            onChange={(v) => updateAddRow(idx, 'invoice_value', v)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Bayar</label>
                                        <input
                                            type="date"
                                            value={row.item_date}
                                            onChange={(e) => updateAddRow(idx, 'item_date', e.target.value)}
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai CN (Rp)</label>
                                        <MoneyInput
                                            value={row.requested_amount}
                                            onChange={(v) => updateAddRow(idx, 'requested_amount', v)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Metode Bayar</label>
                                        <select
                                            value={row.payment_method}
                                            onChange={(e) => updateAddRow(idx, 'payment_method', e.target.value)}
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                        >
                                            <option value="TF">TF</option>
                                            <option value="CASH">CASH</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan Detail</label>
                                        <input
                                            type="text"
                                            value={row.description}
                                            onChange={(e) => updateAddRow(idx, 'description', e.target.value)}
                                            placeholder="Keterangan"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={() => setAddRows((prev) => [...prev, createEmptyCnRow()])}
                            className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                        >
                            + Tambah Baris
                        </button>
                        <div className="flex flex-col-reverse sm:flex-row gap-2">
                            <button
                                type="button"
                                onClick={() => setShowAddModal(false)}
                                className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                            >
                                {submitting ? 'Menyimpan...' : 'Simpan Draft'}
                            </button>
                        </div>
                    </div>
                </form>
            </Modal>

            {/* Modal Edit Draft CN */}
            <Modal show={Boolean(editItem)} onClose={() => setEditItem(null)} maxWidth="2xl">
                {editItem && (
                    <form onSubmit={submitEdit} className="p-5 sm:p-6 bg-white space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <h3 className="text-lg font-bold text-slate-900">Edit Draft CN</h3>
                            <button
                                type="button"
                                onClick={() => setEditItem(null)}
                                aria-label="Tutup modal edit"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Outlet / Tujuan CN</label>
                                <input
                                    type="text"
                                    list="direksi-cn-outlet-list"
                                    value={editData.outlet_name}
                                    onChange={(e) => setEditData((p) => ({ ...p, outlet_name: e.target.value }))}
                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai INV (Rp)</label>
                                <MoneyInput
                                    value={editData.invoice_value}
                                    onChange={(v) => setEditData((p) => ({ ...p, invoice_value: v }))}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Bayar</label>
                                <input
                                    type="date"
                                    value={editData.item_date}
                                    onChange={(e) => setEditData((p) => ({ ...p, item_date: e.target.value }))}
                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai CN (Rp)</label>
                                <MoneyInput
                                    value={editData.requested_amount}
                                    onChange={(v) => setEditData((p) => ({ ...p, requested_amount: v }))}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Metode Bayar</label>
                                <select
                                    value={editData.payment_method}
                                    onChange={(e) => setEditData((p) => ({ ...p, payment_method: e.target.value }))}
                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                >
                                    <option value="TF">TF</option>
                                    <option value="CASH">CASH</option>
                                </select>
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan Detail</label>
                                <input
                                    type="text"
                                    value={editData.description}
                                    onChange={(e) => setEditData((p) => ({ ...p, description: e.target.value }))}
                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setEditItem(null)}
                                className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                            >
                                {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}

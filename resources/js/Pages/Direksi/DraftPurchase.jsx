import { useState, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import Swal from 'sweetalert2';
import Modal from '@/Components/Modal';
import MoneyInput from './Components/MoneyInput';
import { formatRp, formatDateId, formatNumber, normalizePartyName, SECTION_META, todayIso } from './direksiUtils';

const createEmptyRow = (sectionCode) => {
    if (sectionCode === '01') {
        return {
            item_date: todayIso(),
            outlet_name: '',
            product_name: '',
            qty: '',
            unit: '',
            provider_name: '',
            requested_amount: '',
        };
    }
    if (sectionCode === '02') {
        return {
            provider_name: '',
            total_debt: '',
            requested_amount: '',
            description: '',
        };
    }
    return {
        provider_name: '',
        requested_amount: '',
    };
};

export default function DraftPurchase({
    auth,
    items = [],
    summary = {},
    filters = {},
    pembandingHutang = {},
    providerNames = [],
    outletNames = [],
}) {
    const [searchText, setSearchText] = useState(filters.search || '');
    const [showAddModal, setShowAddModal] = useState(false);
    const [addSection, setAddSection] = useState('01');
    const [addRows, setAddRows] = useState([createEmptyRow('01')]);
    const [submitting, setSubmitting] = useState(false);

    const [editItem, setEditItem] = useState(null);
    const [editData, setEditData] = useState({});

    const allProviderOptions = useMemo(() => {
        const set = new Set(providerNames);
        Object.values(pembandingHutang || {}).forEach((g) => {
            if (g?.party_name) set.add(g.party_name);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [providerNames, pembandingHutang]);

    const applyFilters = (next) => {
        router.get(
            route('direksi.purchase.index'),
            {
                status: next.status ?? filters.status ?? 'draft',
                section: next.section ?? filters.section ?? 'all',
                search: next.search !== undefined ? next.search : searchText,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const getPembandingMatch = (providerName) => {
        const norm = normalizePartyName(providerName);
        if (!norm) return null;
        return pembandingHutang[norm] || null;
    };

    const openAddModal = () => {
        const initialSec = ['01', '02', '03'].includes(filters.section) ? filters.section : '01';
        setAddSection(initialSec);
        setAddRows([createEmptyRow(initialSec)]);
        setShowAddModal(true);
    };

    const handleSectionSwitch = (sec) => {
        setAddSection(sec);
        setAddRows([createEmptyRow(sec)]);
    };

    const updateAddRow = (idx, field, val) => {
        setAddRows((prev) =>
            prev.map((row, i) => {
                if (i !== idx) return row;
                const next = { ...row, [field]: val };
                if (addSection === '02' && field === 'provider_name') {
                    const match = getPembandingMatch(val);
                    if (match) {
                        next.total_debt = String(Math.round(match.total_amount));
                    }
                }
                return next;
            })
        );
    };

    const submitAdd = (e) => {
        e.preventDefault();
        setSubmitting(true);
        router.post(
            route('direksi.drafts.store'),
            {
                source_module: 'purchase',
                section_code: addSection,
                rows: addRows,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowAddModal(false);
                    setAddRows([createEmptyRow(addSection)]);
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const openEditModal = (item) => {
        setEditItem(item);
        setEditData({
            section_code: item.section_code,
            item_date: item.item_date || todayIso(),
            outlet_name: item.outlet_name || '',
            product_name: item.product_name || '',
            qty: item.qty !== null && item.qty !== undefined ? String(item.qty) : '',
            unit: item.unit || '',
            provider_name: item.provider_name || '',
            total_debt: item.total_debt !== null && item.total_debt !== undefined ? String(Math.round(item.total_debt)) : '',
            requested_amount: String(Math.round(item.requested_amount || 0)),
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
            title: 'Hapus Draft?',
            text: 'Baris draft ini akan dihapus permanen.',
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

    const sectionOptions = [
        { key: 'all', label: 'Semua Seksi' },
        { key: '01', label: '01 Trading Cash' },
        { key: '02', label: '02 Hutang Penyedia' },
        { key: '03', label: '03 Hutang Ekspedisi' },
    ];

    const renderPrimaryText = (item) => {
        if (item.section_code === '01') {
            return (
                <div className="space-y-0.5">
                    <div className="font-semibold text-slate-900">{item.outlet_name || '-'}</div>
                    <div className="text-xs text-slate-600">
                        {item.product_name || '-'}
                        {item.qty !== null ? ` (${formatNumber(item.qty)} ${item.unit || ''})` : ''}
                    </div>
                    <div className="text-xs text-slate-500">
                        Penyedia: {item.provider_name || '-'} · {formatDateId(item.item_date)}
                    </div>
                </div>
            );
        }
        if (item.section_code === '02') {
            return (
                <div className="space-y-0.5">
                    <div className="font-semibold text-slate-900">{item.provider_name || '-'}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                        Total Hutang: {formatRp(item.total_debt)}
                        {item.has_pembanding_match ? ' (Pembanding)' : ''}
                    </div>
                    {item.description && <div className="text-xs text-slate-500">{item.description}</div>}
                </div>
            );
        }
        return <div className="font-semibold text-slate-900">{item.provider_name || '-'}</div>;
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl text-slate-900">Purchase</h2>}
        >
            <Head title="Purchase - Direksi" />

            <datalist id="direksi-provider-list">
                {allProviderOptions.map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>
            <datalist id="direksi-outlet-list">
                {outletNames.map((name) => (
                    <option key={name} value={name} />
                ))}
            </datalist>

            <div className="space-y-5 pb-6">
                {/* Primary Action */}
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={openAddModal}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 transition-colors"
                    >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>Tambah Draft</span>
                    </button>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Draft Aktif</p>
                        <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                            {summary.active_count || 0} item
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Nominal Draft</p>
                        <p className="mt-1.5 text-2xl font-bold text-[#1d4ed8] tabular-nums">
                            {formatRp(summary.active_total || 0)}
                        </p>
                    </div>
                </div>

                {/* Filter Bar */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {statusTabs.map((t) => {
                            const active = (filters.status || 'draft') === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => applyFilters({ status: t.key })}
                                    className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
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

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-4">
                            <select
                                aria-label="Filter seksi"
                                value={filters.section || 'all'}
                                onChange={(e) => applyFilters({ section: e.target.value })}
                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm text-slate-800 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            >
                                {sectionOptions.map((opt) => (
                                    <option key={opt.key} value={opt.key}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search: searchText });
                            }}
                            className="md:col-span-8 flex gap-2"
                        >
                            <div className="relative flex-1 min-w-0">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={searchText}
                                    onChange={(e) => setSearchText(e.target.value)}
                                    placeholder="Cari outlet, produk, penyedia, ekspedisi..."
                                    className="w-full min-h-[44px] pl-9 pr-3 rounded-lg border-slate-300 text-sm text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                />
                            </div>
                            <button
                                type="submit"
                                className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                            >
                                Cari
                            </button>
                        </form>
                    </div>
                </div>

                {/* Data List: Empty State / Desktop Table / Mobile Cards */}
                {items.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                        <p className="text-sm font-semibold text-slate-800">Belum ada data draft Purchase.</p>
                        <p className="text-xs text-slate-500 mt-1">Klik Tambah Draft untuk menginput item baru.</p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table */}
                        <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold w-44">Seksi</th>
                                        <th className="px-4 py-3 font-semibold">Rincian Item</th>
                                        <th className="px-4 py-3 font-semibold text-right w-40">Nominal</th>
                                        <th className="px-4 py-3 font-semibold w-40">Status</th>
                                        <th className="px-4 py-3 font-semibold text-right w-36">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {items.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3.5 align-top">
                                                <span className="font-semibold text-slate-800">
                                                    {SECTION_META[item.section_code]?.title || item.section_code}
                                                </span>
                                                <div className="text-xs text-slate-500 mt-0.5">{item.creator_name}</div>
                                            </td>
                                            <td className="px-4 py-3.5 align-top">{renderPrimaryText(item)}</td>
                                            <td className="px-4 py-3.5 align-top text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                {formatRp(item.requested_amount)}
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
                                                            aria-label="Edit draft"
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(item)}
                                                            aria-label="Hapus draft"
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-red-800 hover:border-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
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
                                <div
                                    key={item.id}
                                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                                {SECTION_META[item.section_code]?.title || item.section_code}
                                            </p>
                                            <p className="text-base font-bold text-slate-900 tabular-nums mt-0.5">
                                                {formatRp(item.requested_amount)}
                                            </p>
                                        </div>
                                        {item.status === 'submitted' ? (
                                            <div className="text-right shrink-0">
                                                <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded border border-emerald-700 text-emerald-800 bg-white">
                                                    Terkirim
                                                </span>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {formatDateId(item.submitted_date)}
                                                </p>
                                            </div>
                                        ) : (
                                            <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded border border-slate-300 text-slate-700 bg-white shrink-0">
                                                Draft
                                            </span>
                                        )}
                                    </div>

                                    <div className="text-sm">{renderPrimaryText(item)}</div>

                                    {item.status === 'draft' && (
                                        <div className="flex gap-2 pt-2 border-t border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                                            >
                                                <Pencil className="w-4 h-4" />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-red-800 hover:border-red-700"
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

            {/* Modal Multi-Baris Tambah Draft */}
            <Modal show={showAddModal} onClose={() => setShowAddModal(false)} maxWidth="5xl">
                <form onSubmit={submitAdd} className="p-5 sm:p-6 bg-white space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                        <h3 className="text-lg font-bold text-slate-900">Tambah Draft Purchase</h3>
                        <button
                            type="button"
                            onClick={() => setShowAddModal(false)}
                            aria-label="Tutup modal"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {['01', '02', '03'].map((code) => (
                            <button
                                key={code}
                                type="button"
                                onClick={() => handleSectionSwitch(code)}
                                className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors ${
                                    addSection === code
                                        ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                        : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                                }`}
                            >
                                {SECTION_META[code].title}
                            </button>
                        ))}
                    </div>

                    <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                        {addRows.map((row, idx) => {
                            const match = addSection === '02' ? getPembandingMatch(row.provider_name) : null;
                            return (
                                <div key={idx} className="p-4 border border-slate-200 rounded-xl space-y-3 bg-white">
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

                                    {addSection === '01' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Tgl Pengajuan</label>
                                                <input
                                                    type="date"
                                                    value={row.item_date}
                                                    onChange={(e) => updateAddRow(idx, 'item_date', e.target.value)}
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Outlet</label>
                                                <input
                                                    type="text"
                                                    list="direksi-outlet-list"
                                                    value={row.outlet_name}
                                                    onChange={(e) => updateAddRow(idx, 'outlet_name', e.target.value)}
                                                    placeholder="Nama outlet"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Produk</label>
                                                <input
                                                    type="text"
                                                    value={row.product_name}
                                                    onChange={(e) => updateAddRow(idx, 'product_name', e.target.value)}
                                                    placeholder="Nama produk"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Qty</label>
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        min="0"
                                                        value={row.qty}
                                                        onChange={(e) => updateAddRow(idx, 'qty', e.target.value)}
                                                        placeholder="0"
                                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm tabular-nums focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Satuan</label>
                                                    <input
                                                        type="text"
                                                        value={row.unit}
                                                        onChange={(e) => updateAddRow(idx, 'unit', e.target.value)}
                                                        placeholder="Box / Pcs"
                                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                    />
                                                </div>
                                            </div>
                                            <div className="sm:col-span-1 lg:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Penyedia</label>
                                                <input
                                                    type="text"
                                                    list="direksi-provider-list"
                                                    value={row.provider_name}
                                                    onChange={(e) => updateAddRow(idx, 'provider_name', e.target.value)}
                                                    placeholder="Nama penyedia"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                            <div className="sm:col-span-1 lg:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Total Pengajuan (Rp)</label>
                                                <MoneyInput
                                                    value={row.requested_amount}
                                                    onChange={(v) => updateAddRow(idx, 'requested_amount', v)}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {addSection === '02' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Penyedia</label>
                                                <input
                                                    type="text"
                                                    list="direksi-provider-list"
                                                    value={row.provider_name}
                                                    onChange={(e) => updateAddRow(idx, 'provider_name', e.target.value)}
                                                    placeholder="Nama penyedia"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                    Total Hutang {match ? `(${match.invoice_count} inv)` : '(Manual)'}
                                                </label>
                                                <MoneyInput
                                                    value={match ? String(Math.round(match.total_amount)) : row.total_debt}
                                                    onChange={(v) => updateAddRow(idx, 'total_debt', v)}
                                                    disabled={Boolean(match)}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Rencana Realisasi (Rp)</label>
                                                <MoneyInput
                                                    value={row.requested_amount}
                                                    onChange={(v) => updateAddRow(idx, 'requested_amount', v)}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
                                                <input
                                                    type="text"
                                                    value={row.description}
                                                    onChange={(e) => updateAddRow(idx, 'description', e.target.value)}
                                                    placeholder="Keterangan"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {addSection === '03' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Ekspedisi</label>
                                                <input
                                                    type="text"
                                                    value={row.provider_name}
                                                    onChange={(e) => updateAddRow(idx, 'provider_name', e.target.value)}
                                                    placeholder="Nama ekspedisi"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Total Hutang (Rp)</label>
                                                <MoneyInput
                                                    value={row.requested_amount}
                                                    onChange={(v) => updateAddRow(idx, 'requested_amount', v)}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={() => setAddRows((prev) => [...prev, createEmptyRow(addSection)])}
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

            {/* Modal Edit Draft */}
            <Modal show={Boolean(editItem)} onClose={() => setEditItem(null)} maxWidth="2xl">
                {editItem && (
                    <form onSubmit={submitEdit} className="p-5 sm:p-6 bg-white space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <h3 className="text-lg font-bold text-slate-900">
                                Edit {SECTION_META[editData.section_code]?.title}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setEditItem(null)}
                                aria-label="Tutup modal edit"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {editData.section_code === '01' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Tgl Pengajuan</label>
                                    <input
                                        type="date"
                                        value={editData.item_date}
                                        onChange={(e) => setEditData((p) => ({ ...p, item_date: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Outlet</label>
                                    <input
                                        type="text"
                                        list="direksi-outlet-list"
                                        value={editData.outlet_name}
                                        onChange={(e) => setEditData((p) => ({ ...p, outlet_name: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Produk</label>
                                    <input
                                        type="text"
                                        value={editData.product_name}
                                        onChange={(e) => setEditData((p) => ({ ...p, product_name: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Qty</label>
                                    <input
                                        type="number"
                                        step="any"
                                        value={editData.qty}
                                        onChange={(e) => setEditData((p) => ({ ...p, qty: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Satuan</label>
                                    <input
                                        type="text"
                                        value={editData.unit}
                                        onChange={(e) => setEditData((p) => ({ ...p, unit: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Penyedia</label>
                                    <input
                                        type="text"
                                        list="direksi-provider-list"
                                        value={editData.provider_name}
                                        onChange={(e) => setEditData((p) => ({ ...p, provider_name: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Total Pengajuan (Rp)</label>
                                    <MoneyInput
                                        value={editData.requested_amount}
                                        onChange={(v) => setEditData((p) => ({ ...p, requested_amount: v }))}
                                    />
                                </div>
                            </div>
                        )}

                        {editData.section_code === '02' && (() => {
                            const match = getPembandingMatch(editData.provider_name);
                            return (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Penyedia</label>
                                        <input
                                            type="text"
                                            list="direksi-provider-list"
                                            value={editData.provider_name}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                const m = getPembandingMatch(v);
                                                setEditData((p) => ({
                                                    ...p,
                                                    provider_name: v,
                                                    total_debt: m ? String(Math.round(m.total_amount)) : p.total_debt,
                                                }));
                                            }}
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                                            Total Hutang {match ? `(${match.invoice_count} inv)` : '(Manual)'}
                                        </label>
                                        <MoneyInput
                                            value={match ? String(Math.round(match.total_amount)) : editData.total_debt}
                                            onChange={(v) => setEditData((p) => ({ ...p, total_debt: v }))}
                                            disabled={Boolean(match)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Rencana Realisasi (Rp)</label>
                                        <MoneyInput
                                            value={editData.requested_amount}
                                            onChange={(v) => setEditData((p) => ({ ...p, requested_amount: v }))}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
                                        <input
                                            type="text"
                                            value={editData.description}
                                            onChange={(e) => setEditData((p) => ({ ...p, description: e.target.value }))}
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                </div>
                            );
                        })()}

                        {editData.section_code === '03' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Ekspedisi</label>
                                    <input
                                        type="text"
                                        value={editData.provider_name}
                                        onChange={(e) => setEditData((p) => ({ ...p, provider_name: e.target.value }))}
                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Total Hutang (Rp)</label>
                                    <MoneyInput
                                        value={editData.requested_amount}
                                        onChange={(v) => setEditData((p) => ({ ...p, requested_amount: v }))}
                                    />
                                </div>
                            </div>
                        )}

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

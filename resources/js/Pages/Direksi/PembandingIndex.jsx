import { useState, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Plus, Search, Pencil, Trash2, X, Check } from 'lucide-react';
import Swal from 'sweetalert2';
import Modal from '@/Components/Modal';
import MoneyInput from './Components/MoneyInput';
import { formatRp, formatDateId, todayIso } from './direksiUtils';

const createRow = (tab) =>
    tab === 'hutang'
        ? { invoice_date: todayIso(), invoice_number: '', amount: '' }
        : { invoice_value: '', amount: '' };

export default function PembandingIndex({
    auth,
    activeTab = 'hutang',
    search = '',
    hutangGroups = [],
    cnGroups = [],
    summary = {},
    providerNames = [],
    outletNames = [],
}) {
    const [tab, setTab] = useState(activeTab);
    const [searchText, setSearchText] = useState(search || '');

    // Add new party modal
    const [showNewModal, setShowNewModal] = useState(false);
    const [newPartyName, setNewPartyName] = useState('');
    const [newRows, setNewRows] = useState([createRow(activeTab)]);
    const [saving, setSaving] = useState(false);

    // Detail modal per grouped party
    const [selectedNorm, setSelectedNorm] = useState(null);
    const [modalAddRows, setModalAddRows] = useState([createRow(activeTab)]);
    const [showInlineAdd, setShowInlineAdd] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [editRowData, setEditRowData] = useState({});

    const groups = tab === 'hutang' ? hutangGroups : cnGroups;

    const selectedGroup = useMemo(() => {
        if (!selectedNorm) return null;
        return groups.find((g) => g.normalized_name === selectedNorm) || null;
    }, [selectedNorm, groups]);

    const switchTab = (nextTab) => {
        setTab(nextTab);
        setSelectedNorm(null);
        router.get(
            route('direksi.pembanding.index'),
            { tab: nextTab, search: searchText },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const runSearch = (e) => {
        e.preventDefault();
        router.get(
            route('direksi.pembanding.index'),
            { tab, search: searchText },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const openNewModal = () => {
        setNewPartyName('');
        setNewRows([createRow(tab)]);
        setShowNewModal(true);
    };

    const submitNew = (e) => {
        e.preventDefault();
        setSaving(true);
        router.post(
            route('direksi.pembanding.store'),
            {
                type: tab,
                party_name: newPartyName,
                rows: newRows,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowNewModal(false);
                    setNewPartyName('');
                    setNewRows([createRow(tab)]);
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const openDetailModal = (group) => {
        setSelectedNorm(group.normalized_name);
        setShowInlineAdd(false);
        setModalAddRows([createRow(tab)]);
        setEditingId(null);
    };

    const submitModalAdd = (e) => {
        e.preventDefault();
        if (!selectedGroup) return;
        setSaving(true);
        router.post(
            route('direksi.pembanding.store'),
            {
                type: tab,
                party_name: selectedGroup.party_name,
                rows: modalAddRows,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowInlineAdd(false);
                    setModalAddRows([createRow(tab)]);
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const startInlineEdit = (inv) => {
        setEditingId(inv.id);
        setEditRowData({
            party_name: inv.party_name,
            invoice_date: inv.invoice_date || '',
            invoice_number: inv.invoice_number || '',
            invoice_value: String(Math.round(inv.invoice_value || 0)),
            amount: String(Math.round(inv.amount || 0)),
        });
    };

    const saveInlineEdit = (id) => {
        setSaving(true);
        router.put(route('direksi.pembanding.update', id), editRowData, {
            preserveScroll: true,
            onSuccess: () => setEditingId(null),
            onFinish: () => setSaving(false),
        });
    };

    const deleteInvoice = (inv) => {
        Swal.fire({
            icon: 'warning',
            title: 'Hapus Rincian Invoice?',
            text: inv.invoice_number ? `Invoice ${inv.invoice_number} akan dihapus.` : 'Baris pembanding ini akan dihapus.',
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
        }).then((res) => {
            if (res.isConfirmed) {
                router.delete(route('direksi.pembanding.destroy', inv.id), { preserveScroll: true });
            }
        });
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl text-slate-900">Data Pembanding</h2>}
        >
            <Head title="Data Pembanding - Direksi" />

            <datalist id="pembanding-provider-list">
                {providerNames.map((n) => (
                    <option key={n} value={n} />
                ))}
            </datalist>
            <datalist id="pembanding-outlet-list">
                {outletNames.map((n) => (
                    <option key={n} value={n} />
                ))}
            </datalist>

            <div className="space-y-5 pb-6">
                {/* Top Navigation & Primary CTA */}
                <div className="flex items-center justify-between gap-3">
                    <Link
                        href={route('direksi.pengajuan.index')}
                        className="min-h-[44px] px-3.5 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Pengajuan</span>
                    </Link>
                    <button
                        type="button"
                        onClick={openNewModal}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
                    >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>Tambah {tab === 'hutang' ? 'Hutang' : 'CN'}</span>
                    </button>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Total Pembanding Hutang ({summary.hutang_parties || 0} penyedia)
                        </p>
                        <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
                            {formatRp(summary.hutang_total || 0)}
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Total Pembanding CN ({summary.cn_parties || 0} outlet)
                        </p>
                        <p className="mt-1.5 text-2xl font-bold text-[#1d4ed8] tabular-nums">
                            {formatRp(summary.cn_total || 0)}
                        </p>
                    </div>
                </div>

                {/* Tabs + Search */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => switchTab('hutang')}
                            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors ${
                                tab === 'hutang'
                                    ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                        >
                            Hutang ({hutangGroups.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => switchTab('cn')}
                            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors ${
                                tab === 'cn'
                                    ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                        >
                            CN ({cnGroups.length})
                        </button>
                    </div>

                    <form onSubmit={runSearch} className="flex gap-2">
                        <div className="relative flex-1 min-w-0">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                                placeholder={tab === 'hutang' ? 'Cari nama penyedia atau no. invoice...' : 'Cari nama outlet...'}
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

                {/* Grouped List: 1 row per party, plain invoice count without badge */}
                {groups.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                            Belum ada data pembanding {tab === 'hutang' ? 'Hutang' : 'CN'}.
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                            Klik tombol Tambah {tab === 'hutang' ? 'Hutang' : 'CN'} untuk memulai.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Grouped Table */}
                        <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold">
                                            {tab === 'hutang' ? 'Nama Penyedia' : 'Nama Outlet'}
                                        </th>
                                        <th className="px-4 py-3 font-semibold w-40">Jumlah Invoice</th>
                                        {tab === 'cn' && (
                                            <th className="px-4 py-3 font-semibold text-right w-44">Total Nilai INV</th>
                                        )}
                                        <th className="px-4 py-3 font-semibold text-right w-48">
                                            {tab === 'hutang' ? 'Total Hutang' : 'Total Nilai CN'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {groups.map((g) => (
                                        <tr
                                            key={g.normalized_name}
                                            tabIndex={0}
                                            role="button"
                                            onClick={() => openDetailModal(g)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    openDetailModal(g);
                                                }
                                            }}
                                            className="cursor-pointer hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-100 transition-colors"
                                        >
                                            <td className="px-4 py-3.5 font-semibold text-slate-900">{g.party_name}</td>
                                            <td className="px-4 py-3.5 text-slate-600 tabular-nums">
                                                {g.invoice_count} invoice
                                            </td>
                                            {tab === 'cn' && (
                                                <td className="px-4 py-3.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                                                    {formatRp(g.total_invoice_value)}
                                                </td>
                                            )}
                                            <td className="px-4 py-3.5 text-right font-bold text-[#1d4ed8] tabular-nums whitespace-nowrap">
                                                {formatRp(g.total_amount)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Vertical Cards */}
                        <div className="md:hidden space-y-2.5">
                            {groups.map((g) => (
                                <button
                                    key={g.normalized_name}
                                    type="button"
                                    onClick={() => openDetailModal(g)}
                                    className="w-full text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-[#1d4ed8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] transition-colors"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-900 break-words">{g.party_name}</p>
                                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                                {g.invoice_count} invoice
                                            </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="font-bold text-[#1d4ed8] tabular-nums">{formatRp(g.total_amount)}</p>
                                            {tab === 'cn' && (
                                                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                                                    INV {formatRp(g.total_invoice_value)}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* Modal Tambah Data Pembanding Baru (Multi-Baris) */}
            <Modal show={showNewModal} onClose={() => setShowNewModal(false)} maxWidth="3xl">
                <form onSubmit={submitNew} className="p-5 sm:p-6 bg-white space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                        <h3 className="text-lg font-bold text-slate-900">
                            Tambah Pembanding {tab === 'hutang' ? 'Hutang' : 'CN'}
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowNewModal(false)}
                            aria-label="Tutup modal"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                            {tab === 'hutang' ? 'Nama Penyedia' : 'Nama Outlet'}
                        </label>
                        <input
                            type="text"
                            required
                            list={tab === 'hutang' ? 'pembanding-provider-list' : 'pembanding-outlet-list'}
                            value={newPartyName}
                            onChange={(e) => setNewPartyName(e.target.value)}
                            placeholder={tab === 'hutang' ? 'Masukkan nama penyedia' : 'Masukkan nama outlet'}
                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                        />
                    </div>

                    <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                        {newRows.map((row, idx) => (
                            <div key={idx} className="p-3.5 border border-slate-200 rounded-xl space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-600">Invoice #{idx + 1}</span>
                                    {newRows.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => setNewRows((p) => p.filter((_, i) => i !== idx))}
                                            className="min-h-[44px] px-2 text-xs font-semibold text-red-800"
                                        >
                                            Hapus
                                        </button>
                                    )}
                                </div>
                                {tab === 'hutang' ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
                                            <input
                                                type="date"
                                                value={row.invoice_date}
                                                onChange={(e) =>
                                                    setNewRows((p) =>
                                                        p.map((r, i) => (i === idx ? { ...r, invoice_date: e.target.value } : r))
                                                    )
                                                }
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">No. Inv</label>
                                            <input
                                                type="text"
                                                value={row.invoice_number}
                                                onChange={(e) =>
                                                    setNewRows((p) =>
                                                        p.map((r, i) => (i === idx ? { ...r, invoice_number: e.target.value } : r))
                                                    )
                                                }
                                                placeholder="Nomor invoice"
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai (Rp)</label>
                                            <MoneyInput
                                                value={row.amount}
                                                onChange={(v) =>
                                                    setNewRows((p) =>
                                                        p.map((r, i) => (i === idx ? { ...r, amount: v } : r))
                                                    )
                                                }
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai INV (Rp)</label>
                                            <MoneyInput
                                                value={row.invoice_value}
                                                onChange={(v) =>
                                                    setNewRows((p) =>
                                                        p.map((r, i) => (i === idx ? { ...r, invoice_value: v } : r))
                                                    )
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai CN (Rp)</label>
                                            <MoneyInput
                                                value={row.amount}
                                                onChange={(v) =>
                                                    setNewRows((p) =>
                                                        p.map((r, i) => (i === idx ? { ...r, amount: v } : r))
                                                    )
                                                }
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={() => setNewRows((p) => [...p, createRow(tab)])}
                            className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                        >
                            + Tambah Baris
                        </button>
                        <div className="flex flex-col-reverse sm:flex-row gap-2">
                            <button
                                type="button"
                                onClick={() => setShowNewModal(false)}
                                className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </div>
                </form>
            </Modal>

            {/* Modal Rincian Per Invoice saat baris grup diklik */}
            <Modal show={Boolean(selectedGroup)} onClose={() => setSelectedNorm(null)} maxWidth="4xl">
                {selectedGroup && (
                    <div className="p-5 sm:p-6 bg-white space-y-4">
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    Rincian {tab === 'hutang' ? 'Hutang Penyedia' : 'CN Outlet'}
                                </p>
                                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{selectedGroup.party_name}</h3>
                                <p className="text-sm text-slate-600 tabular-nums mt-0.5">
                                    {selectedGroup.invoice_count} invoice · Total {formatRp(selectedGroup.total_amount)}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedNorm(null)}
                                aria-label="Tutup rincian"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowInlineAdd((v) => !v);
                                    setModalAddRows([createRow(tab)]);
                                }}
                                className="min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold inline-flex items-center gap-1.5"
                            >
                                <Plus className="w-4 h-4" />
                                <span>{showInlineAdd ? 'Tutup Form Tambah' : 'Tambah Invoice'}</span>
                            </button>
                        </div>

                        {showInlineAdd && (
                            <form onSubmit={submitModalAdd} className="p-4 border border-slate-200 rounded-xl space-y-3 bg-slate-50/50">
                                {modalAddRows.map((row, idx) => (
                                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                        {tab === 'hutang' ? (
                                            <>
                                                <div className="sm:col-span-3">
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
                                                    <input
                                                        type="date"
                                                        value={row.invoice_date}
                                                        onChange={(e) =>
                                                            setModalAddRows((p) =>
                                                                p.map((r, i) => (i === idx ? { ...r, invoice_date: e.target.value } : r))
                                                            )
                                                        }
                                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm bg-white"
                                                    />
                                                </div>
                                                <div className="sm:col-span-4">
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">No. Inv</label>
                                                    <input
                                                        type="text"
                                                        value={row.invoice_number}
                                                        onChange={(e) =>
                                                            setModalAddRows((p) =>
                                                                p.map((r, i) => (i === idx ? { ...r, invoice_number: e.target.value } : r))
                                                            )
                                                        }
                                                        placeholder="Nomor invoice"
                                                        className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm bg-white"
                                                    />
                                                </div>
                                                <div className="sm:col-span-4">
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai (Rp)</label>
                                                    <MoneyInput
                                                        value={row.amount}
                                                        onChange={(v) =>
                                                            setModalAddRows((p) =>
                                                                p.map((r, i) => (i === idx ? { ...r, amount: v } : r))
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="sm:col-span-1 flex justify-end">
                                                    {modalAddRows.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setModalAddRows((p) => p.filter((_, i) => i !== idx))}
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-red-800"
                                                            aria-label="Hapus baris"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="sm:col-span-5">
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai INV (Rp)</label>
                                                    <MoneyInput
                                                        value={row.invoice_value}
                                                        onChange={(v) =>
                                                            setModalAddRows((p) =>
                                                                p.map((r, i) => (i === idx ? { ...r, invoice_value: v } : r))
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="sm:col-span-6">
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai CN (Rp)</label>
                                                    <MoneyInput
                                                        value={row.amount}
                                                        onChange={(v) =>
                                                            setModalAddRows((p) =>
                                                                p.map((r, i) => (i === idx ? { ...r, amount: v } : r))
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="sm:col-span-1 flex justify-end">
                                                    {modalAddRows.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setModalAddRows((p) => p.filter((_, i) => i !== idx))}
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-red-800"
                                                            aria-label="Hapus baris"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setModalAddRows((p) => [...p, createRow(tab)])}
                                        className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                                    >
                                        + Baris Lain
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                                    >
                                        {saving ? 'Menyimpan...' : 'Simpan Tambahan'}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* Invoice List */}
                        <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                            {selectedGroup.items.map((inv) => {
                                const isEditing = editingId === inv.id;
                                return (
                                    <div
                                        key={inv.id}
                                        className="p-3.5 border border-slate-200 rounded-xl bg-white"
                                    >
                                        {isEditing ? (
                                            <div className="space-y-3">
                                                {tab === 'hutang' ? (
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                        <input
                                                            type="date"
                                                            value={editRowData.invoice_date}
                                                            onChange={(e) => setEditRowData((p) => ({ ...p, invoice_date: e.target.value }))}
                                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={editRowData.invoice_number}
                                                            onChange={(e) => setEditRowData((p) => ({ ...p, invoice_number: e.target.value }))}
                                                            placeholder="No. Inv"
                                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                                        />
                                                        <MoneyInput
                                                            value={editRowData.amount}
                                                            onChange={(v) => setEditRowData((p) => ({ ...p, amount: v }))}
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                        <MoneyInput
                                                            value={editRowData.invoice_value}
                                                            onChange={(v) => setEditRowData((p) => ({ ...p, invoice_value: v }))}
                                                        />
                                                        <MoneyInput
                                                            value={editRowData.amount}
                                                            onChange={(v) => setEditRowData((p) => ({ ...p, amount: v }))}
                                                        />
                                                    </div>
                                                )}
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingId(null)}
                                                        className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                                                    >
                                                        Batal
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={saving}
                                                        onClick={() => saveInlineEdit(inv.id)}
                                                        className="min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] text-white text-xs font-semibold inline-flex items-center gap-1"
                                                    >
                                                        <Check className="w-4 h-4" />
                                                        <span>Simpan</span>
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                                                <div className="min-w-0">
                                                    {tab === 'hutang' ? (
                                                        <>
                                                            <p className="font-semibold text-slate-900 break-words">
                                                                {inv.invoice_number || 'Tanpa No. Invoice'}
                                                            </p>
                                                            <p className="text-xs text-slate-500 mt-0.5">
                                                                {formatDateId(inv.invoice_date)}
                                                            </p>
                                                        </>
                                                    ) : (
                                                        <p className="text-sm text-slate-700 tabular-nums">
                                                            Nilai INV: <strong className="text-slate-900">{formatRp(inv.invoice_value)}</strong>
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center justify-between sm:justify-end gap-3">
                                                    <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                        {formatRp(inv.amount)}
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => startInlineEdit(inv)}
                                                            aria-label="Edit invoice"
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteInvoice(inv)}
                                                            aria-label="Hapus invoice"
                                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-red-800 hover:border-red-700"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}

import { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { Plus, Search, Eye, Pencil, Trash2, Database, ShoppingCart, Megaphone } from 'lucide-react';
import Swal from 'sweetalert2';
import PdfDownloadButton from './Components/PdfDownloadButton';
import { formatRp, formatDateId, STATUS_META } from './direksiUtils';

export default function PengajuanIndex({
    auth,
    requests = [],
    statusCounts = {},
    companies = [],
    filters = {},
    draftCounts = {},
    access = {},
}) {
    const [searchText, setSearchText] = useState(filters.search || '');
    const canPdf = auth?.can_download_pdf !== false;

    const applyFilters = (next) => {
        router.get(
            route('direksi.pengajuan.index'),
            {
                status: next.status ?? filters.status ?? 'all',
                company_id: next.company_id !== undefined ? next.company_id : (filters.company_id || ''),
                month: next.month !== undefined ? next.month : (filters.month || ''),
                search: next.search !== undefined ? next.search : searchText,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const handleDelete = (item) => {
        Swal.fire({
            icon: 'warning',
            title: 'Hapus Pengajuan?',
            text: 'Pengajuan ini akan dihapus dan seluruh item draft yang tertaut akan kembali ke status Draft.',
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
        }).then((res) => {
            if (res.isConfirmed) {
                router.delete(route('direksi.destroy', item.id), { preserveScroll: true });
            }
        });
    };

    const tabs = [
        { key: 'all', label: 'Semua', count: statusCounts.all || 0 },
        { key: 'pending', label: 'Belum', count: statusCounts.pending || 0 },
        { key: 'partial', label: 'Sebagian', count: statusCounts.partial || 0 },
        { key: 'approved', label: 'Approve', count: statusCounts.approved || 0 },
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl text-slate-900">Pengajuan Direksi</h2>}
        >
            <Head title="Pengajuan Direksi" />

            <div className="space-y-5 pb-6">
                {/* Header Shortcuts & Primary CTA */}
                <div className="flex flex-wrap items-center justify-end gap-2">
                        {access.purchase ? (
                            <Link
                                href={route('direksi.purchase.index')}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] transition-colors"
                            >
                                <ShoppingCart className="w-4 h-4 shrink-0" />
                                <span>Purchase ({draftCounts.purchase || 0})</span>
                            </Link>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 tabular-nums">
                                Draft Purchase: {draftCounts.purchase || 0}
                            </span>
                        )}

                        {access.marketing_support ? (
                            <Link
                                href={route('direksi.marketing-support.index')}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] transition-colors"
                            >
                                <Megaphone className="w-4 h-4 shrink-0" />
                                <span>Marketing Support ({draftCounts.marketing_support || 0})</span>
                            </Link>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 tabular-nums">
                                Draft CN: {draftCounts.marketing_support || 0}
                            </span>
                        )}

                        <Link
                            href={route('direksi.pembanding.index')}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] transition-colors"
                        >
                            <Database className="w-4 h-4 shrink-0" />
                            <span>Data</span>
                        </Link>

                        <Link
                            href={route('direksi.create')}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 transition-colors"
                        >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span>Buat Pengajuan</span>
                        </Link>
                </div>

                {/* Filter Bar */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {tabs.map((t) => {
                            const active = (filters.status || 'all') === t.key;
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

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-3">
                            <select
                                aria-label="Filter PT"
                                value={filters.company_id || ''}
                                onChange={(e) => applyFilters({ company_id: e.target.value })}
                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm text-slate-800 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            >
                                <option value="">Semua PT</option>
                                {companies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="md:col-span-3">
                            <input
                                type="month"
                                aria-label="Filter bulan"
                                value={filters.month || ''}
                                onChange={(e) => applyFilters({ month: e.target.value })}
                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm text-slate-800 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            />
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilters({ search: searchText });
                            }}
                            className="md:col-span-6 flex gap-2"
                        >
                            <div className="relative flex-1 min-w-0">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={searchText}
                                    onChange={(e) => setSearchText(e.target.value)}
                                    placeholder="Cari PT, pengaju, outlet, penyedia..."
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
                </div>

                {/* Data List */}
                {requests.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                        <p className="text-sm font-semibold text-slate-800">Belum ada pengajuan anggaran.</p>
                        <p className="text-xs text-slate-500 mt-1">Klik Buat Pengajuan untuk menyusun anggaran baru.</p>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table */}
                        <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold">Perusahaan &amp; Tanggal</th>
                                        <th className="px-4 py-3 font-semibold text-right">Pengajuan</th>
                                        <th className="px-4 py-3 font-semibold text-right">Disetujui</th>
                                        <th className="px-4 py-3 font-semibold">Status</th>
                                        <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {requests.map((item) => {
                                        const st = STATUS_META[item.status] || STATUS_META.pending;
                                        return (
                                            <tr key={item.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3.5 align-top">
                                                    <div className="font-bold text-slate-900">{item.company_name}</div>
                                                    <div className="text-xs text-slate-600 mt-0.5">
                                                        {formatDateId(item.request_date)} · {item.creator_name} · {item.total_items_count} item
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 align-top text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                    {formatRp(item.grand_total)}
                                                </td>
                                                <td className="px-4 py-3.5 align-top text-right font-semibold text-[#1d4ed8] tabular-nums whitespace-nowrap">
                                                    {formatRp(item.total_approved)}
                                                </td>
                                                <td className="px-4 py-3.5 align-top">
                                                    <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded ${st.className}`}>
                                                        {st.label}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 align-top text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Link
                                                            href={route('direksi.pengajuan.show', item.id)}
                                                            className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                            <span>Detail</span>
                                                        </Link>
                                                        {item.can_modify && (
                                                            <>
                                                                <Link
                                                                    href={route('direksi.edit', item.id)}
                                                                    aria-label="Edit pengajuan"
                                                                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                                                                >
                                                                    <Pencil className="w-4 h-4" />
                                                                </Link>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(item)}
                                                                    aria-label="Hapus pengajuan"
                                                                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-red-800 hover:border-red-700"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </>
                                                        )}
                                                        {canPdf && <PdfDownloadButton requestId={item.id} label="PDF" compact />}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Vertical Cards */}
                        <div className="lg:hidden space-y-3">
                            {requests.map((item) => {
                                const st = STATUS_META[item.status] || STATUS_META.pending;
                                return (
                                    <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-bold text-slate-900 break-words">{item.company_name}</p>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {formatDateId(item.request_date)} · {item.total_items_count} item
                                                </p>
                                            </div>
                                            <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded shrink-0 ${st.className}`}>
                                                {st.label}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                                            <div>
                                                <span className="text-slate-500 block">Pengajuan</span>
                                                <span className="font-bold text-slate-900 tabular-nums">{formatRp(item.grand_total)}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-slate-500 block">Disetujui</span>
                                                <span className="font-bold text-[#1d4ed8] tabular-nums">{formatRp(item.total_approved)}</span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                                            <Link
                                                href={route('direksi.pengajuan.show', item.id)}
                                                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1d4ed8] text-white text-sm font-semibold"
                                            >
                                                <Eye className="w-4 h-4" />
                                                <span>Detail</span>
                                            </Link>
                                            {item.can_modify && (
                                                <>
                                                    <Link
                                                        href={route('direksi.edit', item.id)}
                                                        aria-label="Edit pengajuan"
                                                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700"
                                                    >
                                                        <Pencil className="w-4 h-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(item)}
                                                        aria-label="Hapus pengajuan"
                                                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 text-red-800"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </>
                                            )}
                                            {canPdf && <PdfDownloadButton requestId={item.id} label="PDF" compact />}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

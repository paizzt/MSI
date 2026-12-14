import { useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import PdfDownloadButton from './Components/PdfDownloadButton';
import { formatRp, formatDateId, formatNumber, SECTION_META, STATUS_META } from './direksiUtils';

export default function PengajuanShow({ auth, direksiRequest }) {
    const canPdf = auth?.can_download_pdf !== false;
    const st = STATUS_META[direksiRequest.status] || STATUS_META.pending;

    const grouped = useMemo(() => {
        const map = { '01': [], '02': [], '03': [], '04': [], '05': [], '06': [] };
        (direksiRequest.items || []).forEach((it) => {
            if (map[it.section_code]) map[it.section_code].push(it);
        });
        return map;
    }, [direksiRequest.items]);

    const handleDelete = () => {
        Swal.fire({
            icon: 'warning',
            title: 'Hapus Pengajuan?',
            text: 'Draft yang tertaut akan dikembalikan ke status Draft.',
            showCancelButton: true,
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
        }).then((res) => {
            if (res.isConfirmed) {
                router.delete(route('direksi.destroy', direksiRequest.id));
            }
        });
    };

    const renderItemHeadline = (item) => {
        if (item.section_code === '01') {
            return (
                <div>
                    <div className="font-semibold text-slate-900">{item.outlet_name || '-'}</div>
                    <div className="text-xs text-slate-600">
                        {item.product_name || '-'}
                        {item.qty !== null ? ` (${formatNumber(item.qty)} ${item.unit || ''})` : ''} · {item.provider_name || '-'}
                    </div>
                    <div className="text-xs text-slate-500">{formatDateId(item.item_date)}</div>
                </div>
            );
        }
        if (item.section_code === '02') {
            return (
                <div>
                    <div className="font-semibold text-slate-900">{item.provider_name || '-'}</div>
                    <div className="text-xs text-slate-600 tabular-nums">Total Hutang: {formatRp(item.total_debt)}</div>
                    {item.description && <div className="text-xs text-slate-500">{item.description}</div>}
                </div>
            );
        }
        if (item.section_code === '03') {
            return <div className="font-semibold text-slate-900">{item.provider_name || '-'}</div>;
        }
        if (item.section_code === '04') {
            return (
                <div>
                    <div className="text-xs font-bold uppercase text-slate-500">{item.group_name}</div>
                    <div className="font-semibold text-slate-900">{item.description || '-'}</div>
                </div>
            );
        }
        if (item.section_code === '05') {
            return (
                <div>
                    <div className="font-semibold text-slate-900">{item.outlet_name || '-'}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                        Nilai INV: {formatRp(item.invoice_value)} · {item.payment_method} · {formatDateId(item.item_date)}
                    </div>
                    {item.description && <div className="text-xs text-slate-500">{item.description}</div>}
                </div>
            );
        }
        return (
            <div>
                <div className="font-semibold text-slate-900">{item.provider_name || '-'}</div>
                <div className="text-xs text-slate-600 tabular-nums">
                    DP {formatRp(item.dp_amount)} · Pelunasan {formatRp(item.settlement_amount)}
                </div>
                {item.description && <div className="text-xs text-slate-500">{item.description}</div>}
            </div>
        );
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl text-slate-900">Detail Pengajuan Direksi</h2>}
        >
            <Head title={`Pengajuan Direksi - ${direksiRequest.company_name}`} />

            <div className="space-y-5 pb-8">
                {/* Top bar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('direksi.pengajuan.index')}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                            aria-label="Kembali"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900">{direksiRequest.company_name}</h1>
                            <p className="text-xs text-slate-600">
                                {formatDateId(direksiRequest.request_date)} · Pengaju: {direksiRequest.creator_name}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center min-h-[44px] px-3.5 text-xs font-bold rounded-lg ${st.className}`}>
                            {st.label}
                        </span>
                        {direksiRequest.can_modify && (
                            <>
                                <Link
                                    href={route('direksi.edit', direksiRequest.id)}
                                    className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                                >
                                    <Pencil className="w-4 h-4" />
                                    <span>Edit</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-red-800 hover:border-red-700"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Hapus</span>
                                </button>
                            </>
                        )}
                        {canPdf && <PdfDownloadButton requestId={direksiRequest.id} />}
                    </div>
                </div>

                {/* Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Saldo Saat Ini</p>
                        <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">{formatRp(direksiRequest.current_balance)}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Pengajuan</p>
                        <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">{formatRp(direksiRequest.grand_total)}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Disetujui</p>
                        <p className="mt-1 text-lg font-bold text-[#1d4ed8] tabular-nums">{formatRp(direksiRequest.total_approved)}</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Update Saldo ({direksiRequest.remaining_balance >= 0 ? 'Cukup' : 'Defisit'})
                        </p>
                        <p
                            className={`mt-1 text-lg font-bold tabular-nums ${
                                direksiRequest.remaining_balance >= 0 ? 'text-emerald-800' : 'text-red-800'
                            }`}
                        >
                            {formatRp(direksiRequest.remaining_balance)}
                        </p>
                    </div>
                </div>

                {/* Notes */}
                {(direksiRequest.requester_notes || direksiRequest.direksi_notes) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {direksiRequest.requester_notes && (
                            <div className="bg-white border border-slate-200 rounded-xl p-4">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Catatan Pengaju</p>
                                <p className="text-sm text-slate-800 whitespace-pre-line">{direksiRequest.requester_notes}</p>
                            </div>
                        )}
                        {direksiRequest.direksi_notes && (
                            <div className="bg-white border border-slate-200 rounded-xl p-4">
                                <p className="text-xs font-semibold uppercase tracking-wider text-[#1d4ed8] mb-1">Keterangan Direksi</p>
                                <p className="text-sm text-slate-900 whitespace-pre-line">{direksiRequest.direksi_notes}</p>
                            </div>
                        )}
                    </div>
                )}

                {/* 6 Sections */}
                {['01', '02', '03', '04', '05', '06'].map((code) => {
                    const list = grouped[code] || [];
                    if (list.length === 0) return null;
                    const secReq = list.reduce((a, b) => a + Number(b.requested_amount || 0), 0);
                    const secApp = list.reduce((a, b) => a + Number(b.approved_amount || 0), 0);
                    return (
                        <section key={code} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-slate-900">{SECTION_META[code].title}</h3>
                                <div className="text-xs font-semibold text-slate-600 tabular-nums">
                                    Pengajuan {formatRp(secReq)} · Disetujui{' '}
                                    <span className="text-[#1d4ed8]">{formatRp(secApp)}</span>
                                </div>
                            </div>

                            <div className="divide-y divide-slate-200">
                                {list.map((item) => {
                                    const ist = STATUS_META[item.approval_status] || STATUS_META.pending;
                                    const isDiff =
                                        item.approval_status === 'partial' ||
                                        (item.approval_status === 'approved' &&
                                            Math.abs(item.approved_amount - item.requested_amount) > 0.001);
                                    return (
                                        <div
                                            key={item.id}
                                            className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                                        >
                                            <div className="min-w-0 flex-1 space-y-1">
                                                {renderItemHeadline(item)}
                                                {item.direksi_note && (
                                                    <p className="text-xs font-medium text-[#1d4ed8] pt-1">
                                                        Ket. Direksi: {item.direksi_note}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                                <div className="text-right tabular-nums">
                                                    {isDiff ? (
                                                        <>
                                                            <div className="text-xs text-slate-500 line-through">
                                                                {formatRp(item.requested_amount)}
                                                            </div>
                                                            <div className="text-sm font-bold text-[#1d4ed8]">
                                                                {formatRp(item.approved_amount)}
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <div className="text-sm font-bold text-slate-900">
                                                            {formatRp(item.requested_amount)}
                                                        </div>
                                                    )}
                                                </div>
                                                <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded ${ist.className}`}>
                                                    {ist.label}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    );
                })}

                {/* Logs */}
                {direksiRequest.logs?.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                        <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
                            Riwayat Perubahan
                        </h3>
                        <ul className="divide-y divide-slate-100 text-xs">
                            {direksiRequest.logs.map((log) => (
                                <li key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                                    <span className="text-slate-800">
                                        <strong>{log.user_name}</strong>: {log.summary}
                                    </span>
                                    <span className="text-slate-500 shrink-0 tabular-nums">{log.created_at}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

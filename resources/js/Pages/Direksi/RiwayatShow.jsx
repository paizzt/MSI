import { useState, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Check, MessageSquare, X } from 'lucide-react';
import Modal from '@/Components/Modal';
import MoneyInput from './Components/MoneyInput';
import PdfDownloadButton from './Components/PdfDownloadButton';
import {
    formatRp,
    formatDateId,
    formatNumber,
    normalizePartyName,
    parseNumericInput,
    SECTION_META,
    STATUS_META,
} from './direksiUtils';

export default function RiwayatShow({
    auth,
    direksiRequest,
    pembandingHutang = {},
    pembandingCn = {},
}) {
    const canPdf = auth?.can_download_pdf !== false;
    const st = STATUS_META[direksiRequest.status] || STATUS_META.pending;

    const [docNote, setDocNote] = useState(direksiRequest.direksi_notes || '');
    const [busyKey, setBusyKey] = useState('');

    // Modal Approve Sebagian (TANPA batas maksimal, boleh <, =, atau > pengajuan termasuk Rp 0)
    const [partialModalItem, setPartialModalItem] = useState(null);
    const [partialAmount, setPartialAmount] = useState('');
    const [partialNote, setPartialNote] = useState('');

    // Modal Keterangan Direksi per baris item (semua 6 seksi)
    const [noteModalItem, setNoteModalItem] = useState(null);
    const [itemNoteText, setItemNoteText] = useState('');

    // Modal Pembanding (khusus klik langsung baris 02 Hutang Penyedia & 05 Pengajuan CN, tanpa baris selisih)
    const [pembandingModal, setPembandingModal] = useState(null);

    const grouped = useMemo(() => {
        const map = { '01': [], '02': [], '03': [], '04': [], '05': [], '06': [] };
        (direksiRequest.items || []).forEach((it) => {
            if (map[it.section_code]) map[it.section_code].push(it);
        });
        return map;
    }, [direksiRequest.items]);

    const saldoAfterApproved = Number(direksiRequest.current_balance || 0) - Number(direksiRequest.total_approved || 0);

    const postAction = (url, payload, key, onDone) => {
        setBusyKey(key);
        router.post(url, payload, {
            preserveScroll: true,
            onSuccess: () => {
                if (onDone) onDone();
            },
            onFinish: () => setBusyKey(''),
        });
    };

    const toggleApprove = (item) => {
        postAction(route('direksi.riwayat.items.approve', [direksiRequest.id, item.id]), {}, `app_${item.id}`);
    };

    const openPartialModal = (item) => {
        setPartialModalItem(item);
        setPartialAmount(
            item.approval_status === 'partial'
                ? String(Math.round(item.approved_amount || 0))
                : String(Math.round(item.requested_amount || 0))
        );
        setPartialNote(item.direksi_note || '');
    };

    const submitPartial = (e) => {
        e.preventDefault();
        if (!partialModalItem) return;
        const val = parseNumericInput(partialAmount);
        postAction(
            route('direksi.riwayat.items.partial', [direksiRequest.id, partialModalItem.id]),
            {
                approved_amount: Math.max(0, val),
                direksi_note: partialNote,
            },
            `part_${partialModalItem.id}`,
            () => setPartialModalItem(null)
        );
    };

    const openNoteModal = (item) => {
        setNoteModalItem(item);
        setItemNoteText(item.direksi_note || '');
    };

    const submitItemNote = (e) => {
        e.preventDefault();
        if (!noteModalItem) return;
        postAction(
            route('direksi.riwayat.items.note', [direksiRequest.id, noteModalItem.id]),
            { direksi_note: itemNoteText },
            `note_${noteModalItem.id}`,
            () => setNoteModalItem(null)
        );
    };

    const submitDocNote = (e) => {
        e.preventDefault();
        postAction(
            route('direksi.riwayat.note', direksiRequest.id),
            { direksi_notes: docNote },
            'doc_note'
        );
    };

    const handleSectionBulk = (sectionCode, action) => {
        postAction(
            route('direksi.riwayat.sections.bulk', [direksiRequest.id, sectionCode]),
            { action },
            `sec_${sectionCode}_${action}`
        );
    };

    const handleDocBulk = (action) => {
        postAction(route('direksi.riwayat.bulk', direksiRequest.id), { action }, `doc_${action}`);
    };

    const openPembandingForRow = (item) => {
        if (item.section_code === '02') {
            const norm = normalizePartyName(item.provider_name);
            const match = pembandingHutang[norm] || null;
            setPembandingModal({
                type: 'hutang',
                partyName: item.provider_name || '-',
                requestedAmount: Number(item.requested_amount || 0),
                totalDebt: match ? Number(match.total_amount || 0) : Number(item.total_debt || 0),
                invoiceCount: match ? Number(match.invoice_count || 0) : 0,
                invoices: match ? match.items || [] : [],
            });
        } else if (item.section_code === '05') {
            const norm = normalizePartyName(item.outlet_name);
            const match = pembandingCn[norm] || null;
            setPembandingModal({
                type: 'cn',
                partyName: item.outlet_name || '-',
                requestedAmount: Number(item.requested_amount || 0),
                totalDebt: match ? Number(match.total_amount || 0) : 0,
                invoiceCount: match ? Number(match.invoice_count || 0) : 0,
                invoices: match ? match.items || [] : [],
            });
        }
    };

    const renderRowContent = (item) => {
        if (item.section_code === '01') {
            return (
                <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-slate-900 break-words">{item.outlet_name || '-'}</div>
                    <div className="text-xs text-slate-600 break-words">
                        {item.product_name || '-'}
                        {item.qty !== null ? ` (${formatNumber(item.qty)} ${item.unit || ''})` : ''} · {item.provider_name || '-'}
                    </div>
                    <div className="text-xs text-slate-500">{formatDateId(item.item_date)}</div>
                </div>
            );
        }
        if (item.section_code === '02') {
            const norm = normalizePartyName(item.provider_name);
            const match = pembandingHutang[norm];
            return (
                <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-slate-900 break-words">{item.provider_name || '-'}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                        Total Hutang: {formatRp(item.total_debt)}
                        {match ? ` (${match.invoice_count} invoice)` : ''}
                    </div>
                    {item.description && <div className="text-xs text-slate-500 break-words">{item.description}</div>}
                </div>
            );
        }
        if (item.section_code === '03') {
            return <div className="font-semibold text-slate-900 break-words">{item.provider_name || '-'}</div>;
        }
        if (item.section_code === '04') {
            return (
                <div className="space-y-0.5 min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{item.group_name}</div>
                    <div className="font-semibold text-slate-900 break-words">{item.description || '-'}</div>
                </div>
            );
        }
        if (item.section_code === '05') {
            const norm = normalizePartyName(item.outlet_name);
            const match = pembandingCn[norm];
            return (
                <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-slate-900 break-words">{item.outlet_name || '-'}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                        INV {formatRp(item.invoice_value)} · {item.payment_method || 'TF'} · {formatDateId(item.item_date)}
                        {match ? ` (${match.invoice_count} invoice)` : ''}
                    </div>
                    {item.description && <div className="text-xs text-slate-500 break-words">{item.description}</div>}
                </div>
            );
        }
        return (
            <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-slate-900 break-words">{item.provider_name || '-'}</div>
                <div className="text-xs text-slate-600 tabular-nums">
                    DP {formatRp(item.dp_amount)} · Pelunasan {formatRp(item.settlement_amount)}
                </div>
                {item.description && <div className="text-xs text-slate-500 break-words">{item.description}</div>}
            </div>
        );
    };

    const renderRowNominal = (item) => {
        const isDiff =
            item.approval_status === 'partial' ||
            (item.approval_status === 'approved' && Math.abs(item.approved_amount - item.requested_amount) > 0.001);
        const ist = STATUS_META[item.approval_status] || STATUS_META.pending;

        return (
            <div className="flex items-center justify-between lg:justify-end gap-2.5">
                <div className="text-left lg:text-right tabular-nums">
                    {isDiff ? (
                        <>
                            <div className="text-xs text-slate-500 line-through">{formatRp(item.requested_amount)}</div>
                            <div className="text-sm font-bold text-[#1d4ed8]">{formatRp(item.approved_amount)}</div>
                        </>
                    ) : (
                        <div className="text-sm font-bold text-slate-900">{formatRp(item.requested_amount)}</div>
                    )}
                </div>
                <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded shrink-0 ${ist.className}`}>
                    {ist.label}
                </span>
            </div>
        );
    };

    const renderRowButtons = (item) => {
        const isFullApproved = item.approval_status === 'approved';
        const isPartial = item.approval_status === 'partial';
        const hasNote = Boolean(item.direksi_note);
        return (
            <div
                className="flex flex-wrap items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    disabled={busyKey === `app_${item.id}`}
                    onClick={() => toggleApprove(item)}
                    className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                        isFullApproved
                            ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white hover:bg-[#1e40af]'
                            : 'bg-white border-slate-300 text-slate-800 hover:border-[#1d4ed8] hover:text-[#1d4ed8]'
                    }`}
                >
                    {isFullApproved ? 'Batal' : 'Approve'}
                </button>
                <button
                    type="button"
                    onClick={() => openPartialModal(item)}
                    className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                        isPartial
                            ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white hover:bg-[#1e40af]'
                            : 'bg-white border-slate-300 text-slate-800 hover:border-[#1d4ed8] hover:text-[#1d4ed8]'
                    }`}
                >
                    Sebagian
                </button>
                <button
                    type="button"
                    onClick={() => openNoteModal(item)}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                        hasNote
                            ? 'border-[#1d4ed8] text-[#1d4ed8] bg-white'
                            : 'border-slate-300 text-slate-700 bg-white hover:border-[#1d4ed8] hover:text-[#1d4ed8]'
                    }`}
                >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Ket.</span>
                </button>
            </div>
        );
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl text-slate-900">Detail Pengajuan</h2>}
        >
            <Head title={`Tinjau Pengajuan - ${direksiRequest.company_name}`} />

            <div className="space-y-5 pb-10">
                {/* Header (No reference number, No Pembanding management button) */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('direksi.riwayat.index')}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                            aria-label="Kembali ke Riwayat Pengajuan"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl font-bold text-slate-900">{direksiRequest.company_name}</h1>
                                <span className={`inline-block px-2.5 py-0.5 text-xs font-bold rounded ${st.className}`}>
                                    {st.label}
                                </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">
                                {formatDateId(direksiRequest.request_date)} · Pengaju: {direksiRequest.creator_name}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={busyKey === 'doc_approve'}
                            onClick={() => handleDocBulk('approve')}
                            className="min-h-[44px] px-4 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                            <Check className="w-4 h-4 shrink-0" />
                            <span>Approve Semua</span>
                        </button>
                        <button
                            type="button"
                            disabled={busyKey === 'doc_revert'}
                            onClick={() => handleDocBulk('revert')}
                            className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-red-700 hover:text-red-800 text-xs sm:text-sm font-semibold disabled:opacity-60"
                        >
                            Batal Semua
                        </button>
                        {canPdf && <PdfDownloadButton requestId={direksiRequest.id} />}
                    </div>
                </div>

                {/* Clean White Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Saldo Saat Ini</p>
                        <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                            {formatRp(direksiRequest.current_balance)}
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Pengajuan</p>
                        <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                            {formatRp(direksiRequest.grand_total)}
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Approve</p>
                        <p className="mt-1 text-lg font-bold text-[#1d4ed8] tabular-nums">
                            {formatRp(direksiRequest.total_approved)}
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Saldo Setelah Approve ({saldoAfterApproved >= 0 ? 'Cukup' : 'Defisit'})
                        </p>
                        <p
                            className={`mt-1 text-lg font-bold tabular-nums ${
                                saldoAfterApproved >= 0 ? 'text-emerald-800' : 'text-red-800'
                            }`}
                        >
                            {formatRp(saldoAfterApproved)}
                        </p>
                    </div>
                </div>

                {direksiRequest.requester_notes && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Catatan Pengaju</p>
                        <p className="text-sm text-slate-800 whitespace-pre-line">{direksiRequest.requester_notes}</p>
                    </div>
                )}

                {/* 6 Budget Sections */}
                {['01', '02', '03', '04', '05', '06'].map((code) => {
                    const list = grouped[code] || [];
                    if (list.length === 0) return null;
                    const secReq = list.reduce((a, b) => a + Number(b.requested_amount || 0), 0);
                    const secApp = list.reduce((a, b) => a + Number(b.approved_amount || 0), 0);
                    const isPembandingSection = code === '02' || code === '05';

                    return (
                        <section key={code} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                        {SECTION_META[code].title}
                                    </h2>
                                    <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                                        Pengajuan {formatRp(secReq)} · Approve{' '}
                                        <span className="font-bold text-[#1d4ed8]">{formatRp(secApp)}</span>
                                        {isPembandingSection ? ' · Klik baris untuk rincian invoice' : ''}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        disabled={busyKey === `sec_${code}_approve`}
                                        onClick={() => handleSectionBulk(code, 'approve')}
                                        className="min-h-[44px] px-3.5 rounded-lg border border-[#1d4ed8] bg-white text-xs font-semibold text-[#1d4ed8] hover:bg-[#1d4ed8] hover:text-white transition-colors"
                                    >
                                        Approve Semua
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyKey === `sec_${code}_revert`}
                                        onClick={() => handleSectionBulk(code, 'revert')}
                                        className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-red-700 hover:text-red-800 transition-colors"
                                    >
                                        Batal Semua
                                    </button>
                                </div>
                            </div>

                            <div className="divide-y divide-slate-200">
                                {list.map((item) => (
                                    <div
                                        key={item.id}
                                        role={isPembandingSection ? 'button' : undefined}
                                        tabIndex={isPembandingSection ? 0 : undefined}
                                        onClick={isPembandingSection ? () => openPembandingForRow(item) : undefined}
                                        onKeyDown={
                                            isPembandingSection
                                                ? (e) => {
                                                      if (e.key === 'Enter' || e.key === ' ') {
                                                          e.preventDefault();
                                                          openPembandingForRow(item);
                                                      }
                                                  }
                                                : undefined
                                        }
                                        className={`p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 ${
                                            isPembandingSection
                                                ? 'cursor-pointer hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-100 transition-colors'
                                                : ''
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1 space-y-1">
                                            {renderRowContent(item)}
                                            {item.direksi_note && (
                                                <p className="text-xs font-medium text-[#1d4ed8] pt-1 break-words">
                                                    Ket. Direksi: {item.direksi_note}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex flex-col sm:flex-row sm:items-center lg:justify-end gap-3 shrink-0">
                                            {renderRowNominal(item)}
                                            {renderRowButtons(item)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    );
                })}

                {/* Keterangan Direksi Level Dokumen */}
                <form onSubmit={submitDocNote} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                    <label htmlFor="direksi-doc-note" className="block text-sm font-bold text-slate-900">
                        Keterangan Direksi (Dokumen)
                    </label>
                    <textarea
                        id="direksi-doc-note"
                        rows={3}
                        value={docNote}
                        onChange={(e) => setDocNote(e.target.value)}
                        placeholder="Tulis arahan atau catatan Direksi..."
                        className="w-full rounded-lg border-slate-300 text-sm text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                    />
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={busyKey === 'doc_note'}
                            className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                        >
                            {busyKey === 'doc_note' ? 'Menyimpan...' : 'Simpan Keterangan'}
                        </button>
                    </div>
                </form>

                {/* Log Riwayat Perubahan */}
                {direksiRequest.logs?.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                        <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
                            Riwayat Perubahan
                        </h3>
                        <ul className="divide-y divide-slate-100 text-xs">
                            {direksiRequest.logs.map((log) => (
                                <li key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                                    <span className="text-slate-800 break-words">
                                        <strong>{log.user_name}</strong>: {log.summary}
                                    </span>
                                    <span className="text-slate-500 shrink-0 tabular-nums">{log.created_at}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>

            {/* Modal Approve Sebagian (Bebas nominal >= 0, tanpa batas maksimal) */}
            <Modal show={Boolean(partialModalItem)} onClose={() => setPartialModalItem(null)} maxWidth="md">
                {partialModalItem && (
                    <form onSubmit={submitPartial} className="p-5 sm:p-6 bg-white space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <h3 className="text-base font-bold text-slate-900">Approve Sebagian</h3>
                            <button
                                type="button"
                                onClick={() => setPartialModalItem(null)}
                                aria-label="Tutup modal sebagian"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-3 border border-slate-200 rounded-lg text-sm">
                            <div className="text-xs text-slate-500">Nominal Pengajuan</div>
                            <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                                {formatRp(partialModalItem.requested_amount)}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                                Nominal Disetujui (Rp)
                            </label>
                            <MoneyInput
                                value={partialAmount}
                                onChange={setPartialAmount}
                                placeholder="0"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                                Keterangan Direksi (Opsional)
                            </label>
                            <textarea
                                rows={2}
                                value={partialNote}
                                onChange={(e) => setPartialNote(e.target.value)}
                                placeholder="Catatan singkat"
                                className="w-full rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            />
                        </div>

                        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setPartialModalItem(null)}
                                className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={busyKey.startsWith('part_')}
                                className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                            >
                                Simpan Nominal
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* Modal Keterangan Direksi Per Baris Item */}
            <Modal show={Boolean(noteModalItem)} onClose={() => setNoteModalItem(null)} maxWidth="md">
                {noteModalItem && (
                    <form onSubmit={submitItemNote} className="p-5 sm:p-6 bg-white space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <h3 className="text-base font-bold text-slate-900">Keterangan Direksi</h3>
                            <button
                                type="button"
                                onClick={() => setNoteModalItem(null)}
                                aria-label="Tutup modal keterangan"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <textarea
                            rows={3}
                            value={itemNoteText}
                            onChange={(e) => setItemNoteText(e.target.value)}
                            placeholder="Tulis keterangan untuk item ini..."
                            className="w-full rounded-lg border-slate-300 text-sm focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                        />

                        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={() => setNoteModalItem(null)}
                                className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={busyKey.startsWith('note_')}
                                className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                            >
                                Simpan
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* Modal Pembanding (Khusus 02 Hutang Penyedia & 05 CN, TANPA baris selisih) */}
            <Modal show={Boolean(pembandingModal)} onClose={() => setPembandingModal(null)} maxWidth="2xl">
                {pembandingModal && (
                    <div className="p-5 sm:p-6 bg-white space-y-4">
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    Data Pembanding {pembandingModal.type === 'hutang' ? 'Hutang Penyedia' : 'CN Outlet'}
                                </p>
                                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{pembandingModal.partyName}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPembandingModal(null)}
                                aria-label="Tutup modal pembanding"
                                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Ringkasan: Total Pengajuan & Total Hutang (jumlah invoice), TANPA baris selisih */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="p-3.5 border border-slate-200 rounded-xl">
                                <p className="text-xs font-semibold text-slate-500">Total Pengajuan</p>
                                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                                    {formatRp(pembandingModal.requestedAmount)}
                                </p>
                            </div>
                            <div className="p-3.5 border border-slate-200 rounded-xl">
                                <p className="text-xs font-semibold text-slate-500">
                                    {pembandingModal.type === 'hutang' ? 'Total Hutang' : 'Total Pembanding CN'} (
                                    {pembandingModal.invoiceCount} invoice)
                                </p>
                                <p className="mt-1 text-lg font-bold text-[#1d4ed8] tabular-nums">
                                    {formatRp(pembandingModal.totalDebt)}
                                </p>
                            </div>
                        </div>

                        {/* Daftar Rincian per Invoice */}
                        {pembandingModal.invoices.length === 0 ? (
                            <div className="p-6 text-center border border-slate-200 rounded-xl text-sm text-slate-500">
                                Belum ada rincian invoice pembanding untuk nama ini.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl max-h-[50vh] overflow-y-auto">
                                {pembandingModal.invoices.map((inv) => (
                                    <div
                                        key={inv.id}
                                        className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-sm"
                                    >
                                        {pembandingModal.type === 'hutang' ? (
                                            <>
                                                <div>
                                                    <div className="font-semibold text-slate-900">
                                                        {inv.invoice_number || 'Tanpa No. Invoice'}
                                                    </div>
                                                    <div className="text-xs text-slate-500">{formatDateId(inv.invoice_date)}</div>
                                                </div>
                                                <div className="font-bold text-slate-900 tabular-nums">
                                                    {formatRp(inv.amount)}
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-slate-700 tabular-nums">
                                                    Nilai INV: <strong className="text-slate-900">{formatRp(inv.invoice_value)}</strong>
                                                </div>
                                                <div className="font-bold text-[#1d4ed8] tabular-nums">
                                                    CN: {formatRp(inv.amount)}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}

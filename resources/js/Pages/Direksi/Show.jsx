import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import Swal from 'sweetalert2';
import ExportDropdown from '@/Components/ExportDropdown';
import Modal from '@/Components/Modal';
import {
    computeDireksiRecordMetrics,
    formatDigitsId,
    formatQty,
    formatRupiah,
    getDireksiStatusMeta,
    getLogActionMeta,
    itemApprovalState,
    itemApprovedAmount,
    itemIsApproved,
    itemSubmittedAmount,
    matchComparisonRows,
    resolveSupplierDebtFromComparisons,
    toInitialDecimalField,
    toNumber,
} from '@/Utils/direksiFormat';
import { promptDeleteDireksi } from '@/Utils/direksiActions';
import {
    ArrowLeft,
    Check,
    ChevronDown,
    ChevronUp,
    Edit,
    FileText,
    Trash2,
    X,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function normalizeRow(section, row, recordStatus) {
    const base = row && typeof row === 'object' ? row : {};
    let approved = itemIsApproved(base, recordStatus);
    const approvedAmount = itemApprovedAmount(section, base, recordStatus);
    const submitted = itemSubmittedAmount(section, base);
    if (approved && submitted > 0.0001 && approvedAmount <= 0.0001) {
        approved = false;
    }
    return {
        ...base,
        approved,
        approved_amount: round2(approvedAmount),
        keterangan_direksi: String(base.keterangan_direksi || '').trim(),
    };
}

function normalizeRows(rec) {
    const status = String(rec?.status || 'pending');
    return {
        ...rec,
        trading_cash_items: (Array.isArray(rec?.trading_cash_items) ? rec.trading_cash_items : []).map(
            (r) => normalizeRow('trading_cash', r, status)
        ),
        supplier_debt_items: (Array.isArray(rec?.supplier_debt_items) ? rec.supplier_debt_items : []).map(
            (r) => normalizeRow('supplier_debt', r, status)
        ),
        expedition_debt_items: (
            Array.isArray(rec?.expedition_debt_items) ? rec.expedition_debt_items : []
        ).map((r) => normalizeRow('expedition_debt', r, status)),
        operational_groups: (Array.isArray(rec?.operational_groups) ? rec.operational_groups : []).map(
            (g) => ({
                ...g,
                items: (Array.isArray(g?.items) ? g.items : []).map((r) =>
                    normalizeRow('operational', r, status)
                ),
            })
        ),
        cn_items: (Array.isArray(rec?.cn_items) ? rec.cn_items : []).map((r) =>
            normalizeRow('cn', r, status)
        ),
        pabrikan_items: (Array.isArray(rec?.pabrikan_items) ? rec.pabrikan_items : []).map((r) =>
            normalizeRow('pabrikan', r, status)
        ),
    };
}

function patchRowApproval(section, row, update) {
    const submitted = itemSubmittedAmount(section, row);
    const notePatch =
        update.keterangan_direksi !== undefined
            ? { keterangan_direksi: String(update.keterangan_direksi || '').trim() }
            : {};
    if (update.approved_amount !== undefined && update.approved_amount !== null) {
        const nextAmount = round2(Math.max(0, toNumber(update.approved_amount)));
        return {
            ...row,
            ...notePatch,
            approved: nextAmount > 0.0001,
            approved_amount: nextAmount,
        };
    }
    const nextApproved = Boolean(update.approved);
    return {
        ...row,
        ...notePatch,
        approved: nextApproved,
        approved_amount: nextApproved ? submitted : 0,
    };
}

function applyOptimisticItemNote(prev, section, index, groupIndex, noteText) {
    const next = normalizeRows(prev);
    const clean = String(noteText || '').trim();
    if (section === 'trading_cash' && next.trading_cash_items[index]) {
        next.trading_cash_items[index] = {
            ...next.trading_cash_items[index],
            keterangan_direksi: clean,
        };
    } else if (section === 'supplier_debt' && next.supplier_debt_items[index]) {
        next.supplier_debt_items[index] = {
            ...next.supplier_debt_items[index],
            keterangan_direksi: clean,
        };
    } else if (section === 'expedition_debt' && next.expedition_debt_items[index]) {
        next.expedition_debt_items[index] = {
            ...next.expedition_debt_items[index],
            keterangan_direksi: clean,
        };
    } else if (section === 'cn' && next.cn_items[index]) {
        next.cn_items[index] = {
            ...next.cn_items[index],
            keterangan_direksi: clean,
        };
    } else if (section === 'pabrikan' && next.pabrikan_items[index]) {
        next.pabrikan_items[index] = {
            ...next.pabrikan_items[index],
            keterangan_direksi: clean,
        };
    } else if (section === 'operational' && next.operational_groups[groupIndex]?.items?.[index]) {
        next.operational_groups[groupIndex].items[index] = {
            ...next.operational_groups[groupIndex].items[index],
            keterangan_direksi: clean,
        };
    }
    return next;
}

function applyOptimisticItem(prev, section, index, groupIndex, update) {
    const next = normalizeRows(prev);
    if (section === 'trading_cash' && next.trading_cash_items[index]) {
        next.trading_cash_items[index] = patchRowApproval(
            'trading_cash',
            next.trading_cash_items[index],
            update
        );
    } else if (section === 'supplier_debt' && next.supplier_debt_items[index]) {
        next.supplier_debt_items[index] = patchRowApproval(
            'supplier_debt',
            next.supplier_debt_items[index],
            update
        );
    } else if (section === 'expedition_debt' && next.expedition_debt_items[index]) {
        next.expedition_debt_items[index] = patchRowApproval(
            'expedition_debt',
            next.expedition_debt_items[index],
            update
        );
    } else if (section === 'cn' && next.cn_items[index]) {
        next.cn_items[index] = patchRowApproval('cn', next.cn_items[index], update);
    } else if (section === 'pabrikan' && next.pabrikan_items[index]) {
        next.pabrikan_items[index] = patchRowApproval(
            'pabrikan',
            next.pabrikan_items[index],
            update
        );
    } else if (section === 'operational' && next.operational_groups[groupIndex]?.items?.[index]) {
        next.operational_groups[groupIndex].items[index] = patchRowApproval(
            'operational',
            next.operational_groups[groupIndex].items[index],
            update
        );
    }
    const metrics = computeDireksiRecordMetrics(next);
    next.status = metrics.derived_status;
    next.metrics = metrics;
    return next;
}

function applyOptimisticSection(prev, section, approved) {
    const next = normalizeRows(prev);
    const apply = (secKey) => (r) => patchRowApproval(secKey, r, { approved });
    if (section === 'all' || section === 'trading_cash') {
        next.trading_cash_items = next.trading_cash_items.map(apply('trading_cash'));
    }
    if (section === 'all' || section === 'supplier_debt') {
        next.supplier_debt_items = next.supplier_debt_items.map(apply('supplier_debt'));
    }
    if (section === 'all' || section === 'expedition_debt') {
        next.expedition_debt_items = next.expedition_debt_items.map(apply('expedition_debt'));
    }
    if (section === 'all' || section === 'operational') {
        next.operational_groups = next.operational_groups.map((g) => ({
            ...g,
            items: g.items.map(apply('operational')),
        }));
    }
    if (section === 'all' || section === 'cn') {
        next.cn_items = next.cn_items.map(apply('cn'));
    }
    if (section === 'all' || section === 'pabrikan') {
        next.pabrikan_items = next.pabrikan_items.map(apply('pabrikan'));
    }
    const metrics = computeDireksiRecordMetrics(next);
    next.status = metrics.derived_status;
    next.metrics = metrics;
    return next;
}

function ItemApprovalControl({
    state,
    submittedAmount = 0,
    disabled = false,
    onToggleFull,
    onOpenPartial,
    hasNote = false,
    onOpenNote = null,
    label,
}) {
    const isFull = state === 'full';
    const isPartial = state === 'partial';

    return (
        <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col sm:inline-flex sm:flex-row items-end sm:items-center justify-center gap-1.5"
        >
            <button
                type="button"
                role="switch"
                aria-checked={isFull ? 'true' : isPartial ? 'mixed' : 'false'}
                aria-label={label}
                disabled={disabled}
                onClick={() => onToggleFull(!isFull)}
                className="min-h-[44px] sm:min-h-[38px] px-1.5 inline-flex items-center justify-center gap-2 rounded-lg cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 disabled:opacity-60 disabled:cursor-wait"
            >
                <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 ${isFull
                        ? 'bg-emerald-700 border-emerald-800'
                        : isPartial
                            ? 'bg-blue-600 border-blue-700'
                            : 'bg-slate-300 border-slate-500'
                        }`}
                >
                    <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${isFull ? 'translate-x-5' : isPartial ? 'translate-x-3' : 'translate-x-1'
                            }`}
                    />
                </span>
                <span
                    className={`text-xs w-[58px] text-left whitespace-nowrap ${isFull
                        ? 'font-bold text-emerald-700'
                        : isPartial
                            ? 'font-bold text-blue-700'
                            : 'font-semibold text-slate-700'
                        }`}
                >
                    {isFull ? 'Approve' : isPartial ? 'Sebagian' : 'Belum'}
                </span>
            </button>
            <div className="inline-flex items-center gap-1.5">
                {onOpenPartial && (
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={onOpenPartial}
                        className={`min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${isPartial
                            ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                            }`}
                    >
                        Sebagian
                    </button>
                )}
                {onOpenNote && (
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={onOpenNote}
                        aria-label={hasNote ? `Edit keterangan ${label}` : `Isi keterangan ${label}`}
                        className={`min-h-[36px] sm:min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60 ${hasNote
                            ? 'bg-white hover:bg-slate-100 text-blue-700 border-blue-600'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                            }`}
                    >
                        Ket.
                    </button>
                )}
            </div>
        </div>
    );
}

function ItemDirectorNote({ note, canEdit = false, onEdit = null }) {
    const clean = String(note || '').trim();
    if (!clean) return null;
    if (canEdit && onEdit) {
        return (
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onEdit();
                }}
                className="mt-1.5 block max-w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs text-slate-900 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
                <span className="font-bold text-blue-700">Ket. Direksi:</span>{' '}
                <span className="whitespace-pre-line break-words">{clean}</span>
            </button>
        );
    }
    return (
        <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-900">
            <span className="font-bold text-blue-700">Ket. Direksi:</span>{' '}
            <span className="whitespace-pre-line break-words">{clean}</span>
        </div>
    );
}

function ReadOnlyItemBadge({ state }) {
    if (state === 'full') {
        return (
            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-700 text-white">
                Approve
            </span>
        );
    }
    if (state === 'partial') {
        return (
            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-blue-600 text-white">
                Sebagian
            </span>
        );
    }
    return (
        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-slate-200 text-slate-800">
            Belum
        </span>
    );
}

function AmountDisplay({ submitted, approved, state, className = '' }) {
    if (state === 'partial') {
        return (
            <span className={`inline-block tabular-nums leading-tight ${className}`}>
                <span className="block font-bold text-blue-700">{formatRupiah(approved)}</span>
                <span className="block text-[11px] font-normal text-slate-600 line-through">
                    {formatRupiah(submitted)}
                </span>
            </span>
        );
    }
    if (state === 'full') {
        return (
            <span className={`font-bold text-slate-900 tabular-nums ${className}`}>
                {formatRupiah(submitted)}
            </span>
        );
    }
    return (
        <span className={`text-slate-600 line-through tabular-nums ${className}`}>
            {formatRupiah(submitted)}
        </span>
    );
}

function ComparisonChip({ count, onClick }) {
    return (
        <button
            type="button"
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            className={`mt-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 tabular-nums ${count > 0
                ? 'bg-white border-blue-600 text-blue-700 hover:bg-slate-100'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
        >
            <span>{count > 0 ? `Pembanding (${count})` : 'Pembanding'}</span>
        </button>
    );
}

function shortStatusLabel(status) {
    if (status === 'approved') return 'Approve';
    if (status === 'partial') return 'Sebagian';
    return 'Belum';
}

export default function Show({
    auth,
    direksiRequest,
    viewMode = 'pengajuan',
    canToggleApproval = false,
    canEdit = false,
    canDelete = false,
    comparisons = { hutang: [], cn: [] },
    canManagePembanding = false,
}) {
    const currentAuth = auth || usePage().props.auth;
    const isRiwayat = viewMode === 'riwayat';
    const backRoute = isRiwayat ? route('direksi.riwayat') : route('direksi.pengajuan');

    const [record, setRecord] = useState(() => normalizeRows(direksiRequest));
    const [savingCount, setSavingCount] = useState(0);
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const [showLogs, setShowLogs] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [partialTarget, setPartialTarget] = useState(null);
    const [noteTarget, setNoteTarget] = useState(null);
    const [comparisonTarget, setComparisonTarget] = useState(null);
    const [approvalNotes, setApprovalNotes] = useState(() => String(direksiRequest?.approval_notes || ''));
    const [savingNotes, setSavingNotes] = useState(false);
    const [notesSavedAt, setNotesSavedAt] = useState(null);
    const lastSyncedRecordIdRef = useRef(direksiRequest?.id);
    const lastServerNotesRef = useRef(String(direksiRequest?.approval_notes || ''));

    const queueRef = useRef(Promise.resolve());
    const inFlightRef = useRef(0);

    useEffect(() => {
        setRecord(normalizeRows(direksiRequest));
        const serverNotes = String(direksiRequest?.approval_notes || '');
        if (
            lastSyncedRecordIdRef.current !== direksiRequest?.id ||
            lastServerNotesRef.current !== serverNotes
        ) {
            lastSyncedRecordIdRef.current = direksiRequest?.id;
            lastServerNotesRef.current = serverNotes;
            setApprovalNotes(serverNotes);
            setNotesSavedAt(null);
        }
    }, [direksiRequest]);

    const hutangComparisons = Array.isArray(comparisons?.hutang) ? comparisons.hutang : [];
    const cnComparisons = Array.isArray(comparisons?.cn) ? comparisons.cn : [];

    const resolvedRecord = useMemo(() => {
        const rawDebts = Array.isArray(record.supplier_debt_items) ? record.supplier_debt_items : [];
        if (rawDebts.length === 0 || hutangComparisons.length === 0) {
            return record;
        }
        return {
            ...record,
            supplier_debt_items: rawDebts.map((row) => ({
                ...row,
                total_hutang: resolveSupplierDebtFromComparisons(row, hutangComparisons).totalHutang,
            })),
        };
    }, [record, hutangComparisons]);

    const canDownloadPdf =
        currentAuth?.can_download_pdf !== undefined
            ? Boolean(currentAuth.can_download_pdf)
            : currentAuth?.active_feature_names
                ? currentAuth.active_feature_names.some(
                    (n) => typeof n === 'string' && n.toLowerCase().trim() === 'unduh pdf'
                )
                : true;

    const metrics = useMemo(() => computeDireksiRecordMetrics(resolvedRecord), [resolvedRecord]);
    const sec = metrics.sections;
    const statusMeta = getDireksiStatusMeta(metrics.derived_status);
    const isDeficit = metrics.approved_remaining_balance < 0;
    const allItemsFull = metrics.total_items > 0 && metrics.full_items === metrics.total_items;

    const tradingCash = resolvedRecord.trading_cash_items || [];
    const supplierDebts = resolvedRecord.supplier_debt_items || [];
    const expeditionDebts = resolvedRecord.expedition_debt_items || [];
    const operationalGroups = resolvedRecord.operational_groups || [];
    const cnItems = resolvedRecord.cn_items || [];
    const pabrikanItems = resolvedRecord.pabrikan_items || [];

    const activeSectionNav = [
        { id: 'sec-01', code: '01', label: 'Trading Cash', stats: sec.trading_cash },
        { id: 'sec-02', code: '02', label: 'Penyedia', stats: sec.supplier_debt },
        { id: 'sec-03', code: '03', label: 'Ekspedisi', stats: sec.expedition_debt },
        { id: 'sec-04', code: '04', label: 'Operasional', stats: sec.operational },
        { id: 'sec-05', code: '05', label: 'CN', stats: sec.cn },
        { id: 'sec-06', code: '06', label: 'Pabrikan', stats: sec.pabrikan },
    ].filter((s) => s.stats.total > 0);

    const approvalLogs = useMemo(() => {
        const list = Array.isArray(record.approval_logs) ? record.approval_logs : [];
        return [...list].reverse();
    }, [record.approval_logs]);

    const enqueueMutation = (requestFn, optimisticUpdater) => {
        if (!canToggleApproval) return;
        setRecord((prev) => optimisticUpdater(prev));
        inFlightRef.current += 1;
        setSavingCount(inFlightRef.current);

        queueRef.current = queueRef.current
            .then(async () => {
                const res = await requestFn();
                inFlightRef.current = Math.max(0, inFlightRef.current - 1);
                setSavingCount(inFlightRef.current);
                if (inFlightRef.current === 0 && res?.data?.direksiRequest) {
                    setRecord(normalizeRows(res.data.direksiRequest));
                }
                setLastSavedAt(dayjs().format('HH:mm'));
            })
            .catch((err) => {
                inFlightRef.current = Math.max(0, inFlightRef.current - 1);
                setSavingCount(inFlightRef.current);
                const msg =
                    err?.response?.data?.errors?.approved_amount?.[0] ||
                    err?.response?.data?.errors?.keterangan_direksi?.[0] ||
                    err?.response?.data?.message ||
                    'Gagal menyimpan perubahan persetujuan.';
                Swal.fire({ icon: 'error', title: 'Gagal', text: msg });
                router.reload({ only: ['direksiRequest'], preserveScroll: true });
            });
    };

    const handleToggleItem = (section, index, approved, groupIndex = null) => {
        const payload = { section, index, approved };
        if (groupIndex !== null) {
            payload.group_index = groupIndex;
        }
        enqueueMutation(
            () => axios.post(route('direksi.riwayat.toggle-item', record.id), payload),
            (prev) => applyOptimisticItem(prev, section, index, groupIndex, { approved })
        );
    };

    const handleSavePartial = (amountNumber, noteText = '') => {
        if (!partialTarget) return;
        const { section, index, groupIndex = null } = partialTarget;
        const cleanNote = String(noteText || '').trim();
        const payload = {
            section,
            index,
            approved: amountNumber > 0.0001,
            approved_amount: round2(amountNumber),
            keterangan_direksi: cleanNote,
        };
        if (groupIndex !== null) {
            payload.group_index = groupIndex;
        }
        setPartialTarget(null);
        enqueueMutation(
            () => axios.post(route('direksi.riwayat.toggle-item', record.id), payload),
            (prev) =>
                applyOptimisticItem(prev, section, index, groupIndex, {
                    approved_amount: round2(amountNumber),
                    keterangan_direksi: cleanNote,
                })
        );
    };

    const handleSaveItemNote = (noteText) => {
        if (!noteTarget) return;
        const { section, index, groupIndex = null } = noteTarget;
        const cleanNote = String(noteText || '').trim();
        const payload = {
            section,
            index,
            keterangan_direksi: cleanNote,
        };
        if (groupIndex !== null) {
            payload.group_index = groupIndex;
        }
        setNoteTarget(null);
        enqueueMutation(
            () => axios.post(route('direksi.riwayat.item-note', record.id), payload),
            (prev) => applyOptimisticItemNote(prev, section, index, groupIndex, cleanNote)
        );
    };

    const handleToggleSection = (section, approved) => {
        enqueueMutation(
            () =>
                axios.post(route('direksi.riwayat.toggle-all', record.id), {
                    section,
                    approved,
                }),
            (prev) => applyOptimisticSection(prev, section, approved)
        );
    };

    const savedNotesNormalized = String(record.approval_notes || '').trim();
    const isNotesDirty = approvalNotes.trim() !== savedNotesNormalized;

    const handleSaveNotes = async (e) => {
        if (e) e.preventDefault();
        if (!canToggleApproval || savingNotes || !isNotesDirty) return;

        setSavingNotes(true);
        try {
            const res = await axios.post(route('direksi.riwayat.notes', record.id), {
                approval_notes: approvalNotes.trim(),
            });
            if (res?.data?.direksiRequest) {
                const updated = normalizeRows(res.data.direksiRequest);
                const nextServerNotes = String(updated.approval_notes || '');
                lastServerNotesRef.current = nextServerNotes;
                setApprovalNotes(nextServerNotes);
                setRecord((prev) => ({
                    ...prev,
                    approval_notes: updated.approval_notes,
                    approval_logs: updated.approval_logs,
                }));
            } else {
                const trimmed = approvalNotes.trim();
                lastServerNotesRef.current = trimmed;
                setApprovalNotes(trimmed);
                setRecord((prev) => ({ ...prev, approval_notes: trimmed || null }));
            }
            setNotesSavedAt(dayjs().format('HH:mm'));
        } catch (err) {
            const msg =
                err?.response?.data?.errors?.approval_notes?.[0] ||
                err?.response?.data?.message ||
                'Gagal menyimpan keterangan Direksi.';
            Swal.fire({ icon: 'error', title: 'Gagal', text: msg });
        } finally {
            setSavingNotes(false);
        }
    };

    const openHutangComparisonRow = (row) => {
        setComparisonTarget({
            category: 'hutang',
            mode: 'row',
            title: row.nama_penyedia || 'Hutang Penyedia',
            targetName: row.nama_penyedia || '',
            primaryLabel: 'Total Hutang',
            primaryAmount: toNumber(row.total_hutang),
            secondaryLabel: 'Realisasi',
            secondaryAmount: toNumber(row.rencana_realisasi),
        });
    };

    const openHutangComparisonSection = () => {
        setComparisonTarget({
            category: 'hutang',
            mode: 'section',
            title: 'Semua Hutang Penyedia',
            targetName: '',
            primaryLabel: 'Total Hutang',
            primaryAmount: sec.supplier_debt.submitted_debt,
            secondaryLabel: 'Total Realisasi',
            secondaryAmount: sec.supplier_debt.submitted_amount,
        });
    };

    const openCnComparisonRow = (row) => {
        setComparisonTarget({
            category: 'cn',
            mode: 'row',
            title: row.nama_tujuan || 'Pengajuan CN',
            targetName: row.nama_tujuan || '',
            primaryLabel: 'Nilai Inv',
            primaryAmount: toNumber(row.nilai_inv),
            secondaryLabel: 'Nilai CN',
            secondaryAmount: toNumber(row.nilai_cn),
        });
    };

    const openCnComparisonSection = () => {
        setComparisonTarget({
            category: 'cn',
            mode: 'section',
            title: 'Semua Pengajuan CN',
            targetName: '',
            primaryLabel: 'Total Nilai Inv',
            primaryAmount: sec.cn.submitted_invoice,
            secondaryLabel: 'Total Nilai CN',
            secondaryAmount: sec.cn.submitted_amount,
        });
    };

    const allowModify = canEdit && metrics.approved_items === 0;
    const allowDelete = canDelete && metrics.approved_items === 0;
    const recStatus = String(record.status || 'pending');

    return (
        <AuthenticatedLayout
            user={currentAuth.user}
            header={
                <h2 className="font-semibold text-lg sm:text-xl text-slate-900 leading-tight truncate">
                    {record.company_name}
                </h2>
            }
        >
            <Head title={`${record.company_name} - Direksi`} />

            <div className="w-full py-2 space-y-4 pb-28">
                {/* Compact White Header Card */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                            <Link
                                href={backRoute}
                                aria-label="Kembali"
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-base sm:text-xl font-bold text-slate-900 leading-snug">
                                        {record.company_name}
                                    </h1>
                                    <span
                                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${statusMeta.badgeClass}`}
                                    >
                                        {shortStatusLabel(metrics.derived_status)}
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 mt-1 tabular-nums">
                                    {record.budget_date
                                        ? dayjs(record.budget_date).format('DD MMM YYYY')
                                        : '-'}
                                    {' · '}
                                    {record.requester?.name || '-'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            {allowModify && (
                                <Link
                                    href={route('direksi.edit', record.id)}
                                    aria-label="Edit"
                                    className="min-h-[44px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                    <Edit className="w-4 h-4 text-blue-700" />
                                    <span className="hidden sm:inline">Edit</span>
                                </Link>
                            )}
                            {canDownloadPdf && (
                                <ExportDropdown
                                    pdfRoute={route('direksi.pdf', record.id)}
                                    defaultOrientation="landscape"
                                    trigger={
                                        <button
                                            type="button"
                                            aria-label="Cetak PDF"
                                            className="min-h-[44px] px-3 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <FileText className="w-4 h-4 text-red-700" />
                                            <span className="hidden sm:inline">PDF</span>
                                        </button>
                                    }
                                />
                            )}
                            {allowDelete && (
                                <button
                                    type="button"
                                    disabled={deleting}
                                    aria-label="Hapus"
                                    onClick={() =>
                                        promptDeleteDireksi(record, {
                                            onStart: () => setDeleting(true),
                                            onFinish: () => setDeleting(false),
                                        })
                                    }
                                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {record.notes && (
                        <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 whitespace-pre-line">
                            {record.notes}
                        </p>
                    )}

                    {/* Clean Compact Totals */}
                    <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-6 flex-1 tabular-nums">
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Saldo
                                </span>
                                <span className="text-sm sm:text-base font-bold text-slate-900 sm:block">
                                    {formatRupiah(metrics.current_balance)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Diajukan
                                </span>
                                <span className="text-sm sm:text-base font-bold text-slate-800 sm:block">
                                    {formatRupiah(metrics.submitted_grand_total)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Sisa Saldo
                                </span>
                                <span
                                    className={`text-sm sm:text-base font-bold sm:block ${isDeficit ? 'text-red-700' : 'text-emerald-700'
                                        }`}
                                >
                                    {formatRupiah(metrics.approved_remaining_balance)}
                                </span>
                            </div>
                        </div>
                        {canToggleApproval && metrics.total_items > 0 && (
                            <button
                                type="button"
                                onClick={() => handleToggleSection('all', !allItemsFull)}
                                className={`w-full sm:w-auto min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${allItemsFull
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300'
                                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                    }`}
                            >
                                {allItemsFull ? 'Batalkan Semua' : 'Approve Semua'}
                            </button>
                        )}
                    </div>
                </div>

                {!isRiwayat && metrics.approved_items > 0 && (
                    <div className="bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 tabular-nums">
                        Terkunci ({metrics.approved_items} item sudah Approve)
                    </div>
                )}

                {/* Keterangan Direksi */}
                {canToggleApproval ? (
                    <form
                        onSubmit={handleSaveNotes}
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 space-y-2.5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <label
                                htmlFor="direksi-approval-notes"
                                className="text-xs sm:text-sm font-bold text-slate-900"
                            >
                                Keterangan Direksi
                            </label>
                            <div className="text-[11px] font-semibold tabular-nums">
                                {savingNotes ? (
                                    <span role="status" aria-live="polite" className="text-slate-700">
                                        Menyimpan...
                                    </span>
                                ) : isNotesDirty ? (
                                    <span className="text-amber-700">Belum disimpan</span>
                                ) : notesSavedAt ? (
                                    <span
                                        role="status"
                                        aria-live="polite"
                                        className="inline-flex items-center gap-1 text-emerald-700"
                                    >
                                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                        Tersimpan {notesSavedAt}
                                    </span>
                                ) : null}
                            </div>
                        </div>
                        <textarea
                            id="direksi-approval-notes"
                            rows={2}
                            maxLength={3000}
                            value={approvalNotes}
                            onChange={(e) => {
                                setApprovalNotes(e.target.value);
                                if (notesSavedAt) setNotesSavedAt(null);
                            }}
                            onKeyDown={(e) => {
                                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                                    handleSaveNotes(e);
                                }
                            }}
                            placeholder="Tulis keterangan atau arahan Direksi..."
                            className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 resize-y"
                        />
                        <div className="flex items-center justify-end">
                            <button
                                type="submit"
                                disabled={savingNotes || !isNotesDirty}
                                className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-600 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                                {savingNotes ? 'Menyimpan...' : 'Simpan Keterangan'}
                            </button>
                        </div>
                    </form>
                ) : (
                    record.approval_notes && (
                        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:p-5 space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                                Keterangan Direksi
                            </p>
                            <p className="text-xs sm:text-sm text-slate-900 whitespace-pre-line">
                                {record.approval_notes}
                            </p>
                        </div>
                    )
                )}

                {/* Quick-Jump Pills (2-column grid on mobile) */}
                {activeSectionNav.length >= 2 && (
                    <nav
                        aria-label="Navigasi seksi"
                        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2"
                    >
                        {activeSectionNav.map((item) => (
                            <a
                                key={item.id}
                                href={`#${item.id}`}
                                className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-600 text-xs font-semibold text-slate-800 inline-flex items-center justify-between sm:justify-start gap-2 tabular-nums transition-colors"
                            >
                                <span className="truncate">{item.label}</span>
                                <span className="text-slate-600 shrink-0">
                                    {item.stats.approved}/{item.stats.total}
                                </span>
                            </a>
                        ))}
                    </nav>
                )}

                {/* 01 TRADING CASH */}
                {tradingCash.length > 0 && (
                    <section
                        id="sec-01"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="01"
                            title="Trading Cash"
                            stats={sec.trading_cash}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('trading_cash', val)}
                        />
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Produk & Outlet</th>
                                        <th className="px-3 py-2.5">Tgl</th>
                                        <th className="px-3 py-2.5 text-right">Qty</th>
                                        <th className="px-3 py-2.5">Penyedia</th>
                                        <th className="px-3 py-2.5 text-right">Total</th>
                                        <th className="px-4 py-2.5 text-center w-60">
                                            {canToggleApproval ? 'Approve' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {tradingCash.map((row, i) => {
                                        const submitted = itemSubmittedAmount('trading_cash', row);
                                        const approvedAmt = itemApprovedAmount(
                                            'trading_cash',
                                            row,
                                            recStatus
                                        );
                                        const state = itemApprovalState(
                                            'trading_cash',
                                            row,
                                            recStatus
                                        );
                                        const itemLabel =
                                            row.nama_produk ||
                                            row.nama_outlet ||
                                            `Trading Cash ${i + 1}`;
                                        const openNote = () =>
                                            setNoteTarget({
                                                section: 'trading_cash',
                                                index: i,
                                                title: itemLabel,
                                                currentNote: row.keterangan_direksi || '',
                                            });
                                        return (
                                            <tr
                                                key={i}
                                                className={
                                                    state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                                }
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.nama_produk || '-'}
                                                    </div>
                                                    {row.nama_outlet && (
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            {row.nama_outlet}
                                                        </div>
                                                    )}
                                                    <ItemDirectorNote
                                                        note={row.keterangan_direksi}
                                                        canEdit={canToggleApproval}
                                                        onEdit={openNote}
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                                    {row.tanggal_pengajuan
                                                        ? dayjs(row.tanggal_pengajuan).format(
                                                            'DD MMM YYYY'
                                                        )
                                                        : '-'}
                                                </td>
                                                <td className="px-3 py-3 text-right text-xs text-slate-800 whitespace-nowrap tabular-nums">
                                                    {formatQty(row.qty)} {row.satuan || ''}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-800">
                                                    {row.penyedia || '-'}
                                                </td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    <AmountDisplay
                                                        submitted={submitted}
                                                        approved={approvedAmt}
                                                        state={state}
                                                    />
                                                </td>
                                                <td className="px-4 py-1 text-center">
                                                    {canToggleApproval ? (
                                                        <ItemApprovalControl
                                                            state={state}
                                                            submittedAmount={submitted}
                                                            label={`Approve ${itemLabel}`}
                                                            hasNote={Boolean(row.keterangan_direksi)}
                                                            onOpenNote={openNote}
                                                            onToggleFull={(val) =>
                                                                handleToggleItem(
                                                                    'trading_cash',
                                                                    i,
                                                                    val
                                                                )
                                                            }
                                                            onOpenPartial={() =>
                                                                setPartialTarget({
                                                                    section: 'trading_cash',
                                                                    index: i,
                                                                    title: itemLabel,
                                                                    submitted,
                                                                    currentApproved: approvedAmt,
                                                                    currentNote:
                                                                        row.keterangan_direksi || '',
                                                                })
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge state={state} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block lg:hidden divide-y divide-slate-200">
                            {tradingCash.map((row, i) => {
                                const submitted = itemSubmittedAmount('trading_cash', row);
                                const approvedAmt = itemApprovedAmount(
                                    'trading_cash',
                                    row,
                                    recStatus
                                );
                                const state = itemApprovalState('trading_cash', row, recStatus);
                                const itemLabel =
                                    row.nama_produk || row.nama_outlet || `Trading Cash ${i + 1}`;
                                const openNote = () =>
                                    setNoteTarget({
                                        section: 'trading_cash',
                                        index: i,
                                        title: itemLabel,
                                        currentNote: row.keterangan_direksi || '',
                                    });
                                return (
                                    <div
                                        key={i}
                                        className={`p-4 flex items-center justify-between gap-3 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                            }`}
                                    >
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900 leading-snug">
                                                {row.nama_produk || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600">
                                                {[
                                                    row.nama_outlet,
                                                    row.penyedia,
                                                    `${formatQty(row.qty)} ${row.satuan || ''}`.trim(),
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </p>
                                            <div className="text-sm pt-0.5">
                                                <AmountDisplay
                                                    submitted={submitted}
                                                    approved={approvedAmt}
                                                    state={state}
                                                />
                                            </div>
                                            <ItemDirectorNote
                                                note={row.keterangan_direksi}
                                                canEdit={canToggleApproval}
                                                onEdit={openNote}
                                            />
                                        </div>
                                        <div className="shrink-0">
                                            {canToggleApproval ? (
                                                <ItemApprovalControl
                                                    state={state}
                                                    submittedAmount={submitted}
                                                    label={`Approve ${itemLabel}`}
                                                    hasNote={Boolean(row.keterangan_direksi)}
                                                    onOpenNote={openNote}
                                                    onToggleFull={(val) =>
                                                        handleToggleItem('trading_cash', i, val)
                                                    }
                                                    onOpenPartial={() =>
                                                        setPartialTarget({
                                                            section: 'trading_cash',
                                                            index: i,
                                                            title: itemLabel,
                                                            submitted,
                                                            currentApproved: approvedAmt,
                                                            currentNote:
                                                                row.keterangan_direksi || '',
                                                        })
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge state={state} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 02 HUTANG PENYEDIA */}
                {supplierDebts.length > 0 && (
                    <section
                        id="sec-02"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="02"
                            title="Hutang Penyedia"
                            stats={sec.supplier_debt}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('supplier_debt', val)}
                            comparisonCount={isRiwayat ? null : hutangComparisons.length}
                            onOpenComparison={isRiwayat ? null : openHutangComparisonSection}
                        />
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Penyedia</th>
                                        <th className="px-3 py-2.5 text-right">Total Hutang</th>
                                        <th className="px-3 py-2.5 text-right">Realisasi</th>
                                        <th className="px-4 py-2.5 text-center w-60">
                                            {canToggleApproval ? 'Approve' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {supplierDebts.map((row, i) => {
                                        const submitted = itemSubmittedAmount('supplier_debt', row);
                                        const approvedAmt = itemApprovedAmount(
                                            'supplier_debt',
                                            row,
                                            recStatus
                                        );
                                        const state = itemApprovalState(
                                            'supplier_debt',
                                            row,
                                            recStatus
                                        );
                                        const itemLabel = row.nama_penyedia || `Penyedia ${i + 1}`;
                                        const matchCount = matchComparisonRows(
                                            hutangComparisons,
                                            row.nama_penyedia
                                        ).length;
                                        const openNote = () =>
                                            setNoteTarget({
                                                section: 'supplier_debt',
                                                index: i,
                                                title: itemLabel,
                                                currentNote: row.keterangan_direksi || '',
                                            });
                                        return (
                                            <tr
                                                key={i}
                                                tabIndex={0}
                                                onClick={() => openHutangComparisonRow(row)}
                                                onKeyDown={(e) => {
                                                    if (
                                                        e.target === e.currentTarget &&
                                                        (e.key === 'Enter' || e.key === ' ')
                                                    ) {
                                                        e.preventDefault();
                                                        openHutangComparisonRow(row);
                                                    }
                                                }}
                                                className={`cursor-pointer transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                                    }`}
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.nama_penyedia || '-'}
                                                    </div>
                                                    {row.keterangan && (
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            {row.keterangan}
                                                        </div>
                                                    )}
                                                    <ItemDirectorNote
                                                        note={row.keterangan_direksi}
                                                        canEdit={canToggleApproval}
                                                        onEdit={openNote}
                                                    />
                                                    {!isRiwayat && (
                                                        <ComparisonChip
                                                            count={matchCount}
                                                            onClick={() =>
                                                                openHutangComparisonRow(row)
                                                            }
                                                        />
                                                    )}
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right text-xs whitespace-nowrap tabular-nums ${state !== 'none'
                                                        ? 'text-slate-700'
                                                        : 'text-slate-600 line-through'
                                                        }`}
                                                >
                                                    {formatRupiah(row.total_hutang)}
                                                </td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    <AmountDisplay
                                                        submitted={submitted}
                                                        approved={approvedAmt}
                                                        state={state}
                                                    />
                                                </td>
                                                <td
                                                    className="px-4 py-1 text-center"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {canToggleApproval ? (
                                                        <ItemApprovalControl
                                                            state={state}
                                                            submittedAmount={submitted}
                                                            label={`Approve ${itemLabel}`}
                                                            hasNote={Boolean(row.keterangan_direksi)}
                                                            onOpenNote={openNote}
                                                            onToggleFull={(val) =>
                                                                handleToggleItem(
                                                                    'supplier_debt',
                                                                    i,
                                                                    val
                                                                )
                                                            }
                                                            onOpenPartial={() =>
                                                                setPartialTarget({
                                                                    section: 'supplier_debt',
                                                                    index: i,
                                                                    title: itemLabel,
                                                                    submitted,
                                                                    currentApproved: approvedAmt,
                                                                    currentNote:
                                                                        row.keterangan_direksi || '',
                                                                })
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge state={state} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block md:hidden divide-y divide-slate-200">
                            {supplierDebts.map((row, i) => {
                                const submitted = itemSubmittedAmount('supplier_debt', row);
                                const approvedAmt = itemApprovedAmount(
                                    'supplier_debt',
                                    row,
                                    recStatus
                                );
                                const state = itemApprovalState('supplier_debt', row, recStatus);
                                const itemLabel = row.nama_penyedia || `Penyedia ${i + 1}`;
                                const matchCount = matchComparisonRows(
                                    hutangComparisons,
                                    row.nama_penyedia
                                ).length;
                                const openNote = () =>
                                    setNoteTarget({
                                        section: 'supplier_debt',
                                        index: i,
                                        title: itemLabel,
                                        currentNote: row.keterangan_direksi || '',
                                    });
                                return (
                                    <div
                                        key={i}
                                        tabIndex={0}
                                        onClick={() => openHutangComparisonRow(row)}
                                        onKeyDown={(e) => {
                                            if (
                                                e.target === e.currentTarget &&
                                                (e.key === 'Enter' || e.key === ' ')
                                            ) {
                                                e.preventDefault();
                                                openHutangComparisonRow(row);
                                            }
                                        }}
                                        className={`p-4 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                            }`}
                                    >
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900">
                                                {row.nama_penyedia || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600 tabular-nums">
                                                Hutang {formatRupiah(row.total_hutang)}
                                                {row.keterangan ? ` · ${row.keterangan}` : ''}
                                            </p>
                                            <div className="text-sm pt-0.5">
                                                <AmountDisplay
                                                    submitted={submitted}
                                                    approved={approvedAmt}
                                                    state={state}
                                                />
                                            </div>
                                            <ItemDirectorNote
                                                note={row.keterangan_direksi}
                                                canEdit={canToggleApproval}
                                                onEdit={openNote}
                                            />
                                            {!isRiwayat && (
                                                <ComparisonChip
                                                    count={matchCount}
                                                    onClick={() => openHutangComparisonRow(row)}
                                                />
                                            )}
                                        </div>
                                        <div
                                            className="shrink-0"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {canToggleApproval ? (
                                                <ItemApprovalControl
                                                    state={state}
                                                    submittedAmount={submitted}
                                                    label={`Approve ${itemLabel}`}
                                                    hasNote={Boolean(row.keterangan_direksi)}
                                                    onOpenNote={openNote}
                                                    onToggleFull={(val) =>
                                                        handleToggleItem('supplier_debt', i, val)
                                                    }
                                                    onOpenPartial={() =>
                                                        setPartialTarget({
                                                            section: 'supplier_debt',
                                                            index: i,
                                                            title: itemLabel,
                                                            submitted,
                                                            currentApproved: approvedAmt,
                                                            currentNote:
                                                                row.keterangan_direksi || '',
                                                        })
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge state={state} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 03 HUTANG EKSPEDISI */}
                {expeditionDebts.length > 0 && (
                    <section
                        id="sec-03"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="03"
                            title="Hutang Ekspedisi"
                            stats={sec.expedition_debt}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('expedition_debt', val)}
                        />
                        <div className="divide-y divide-slate-200">
                            {expeditionDebts.map((row, i) => {
                                const submitted = itemSubmittedAmount('expedition_debt', row);
                                const approvedAmt = itemApprovedAmount(
                                    'expedition_debt',
                                    row,
                                    recStatus
                                );
                                const state = itemApprovalState('expedition_debt', row, recStatus);
                                const itemLabel = row.nama_ekspedisi || `Ekspedisi ${i + 1}`;
                                const openNote = () =>
                                    setNoteTarget({
                                        section: 'expedition_debt',
                                        index: i,
                                        title: itemLabel,
                                        currentNote: row.keterangan_direksi || '',
                                    });
                                return (
                                    <div
                                        key={i}
                                        className={`px-4 py-3 flex items-center justify-between gap-3 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                            }`}
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold text-slate-900">
                                                {row.nama_ekspedisi || '-'}
                                            </p>
                                            <div className="text-sm md:hidden mt-0.5">
                                                <AmountDisplay
                                                    submitted={submitted}
                                                    approved={approvedAmt}
                                                    state={state}
                                                />
                                            </div>
                                            <ItemDirectorNote
                                                note={row.keterangan_direksi}
                                                canEdit={canToggleApproval}
                                                onEdit={openNote}
                                            />
                                        </div>
                                        <div className="flex items-center gap-4 shrink-0">
                                            <div className="hidden md:block text-sm text-right whitespace-nowrap">
                                                <AmountDisplay
                                                    submitted={submitted}
                                                    approved={approvedAmt}
                                                    state={state}
                                                />
                                            </div>
                                            {canToggleApproval ? (
                                                <ItemApprovalControl
                                                    state={state}
                                                    submittedAmount={submitted}
                                                    label={`Approve ${itemLabel}`}
                                                    hasNote={Boolean(row.keterangan_direksi)}
                                                    onOpenNote={openNote}
                                                    onToggleFull={(val) =>
                                                        handleToggleItem('expedition_debt', i, val)
                                                    }
                                                    onOpenPartial={() =>
                                                        setPartialTarget({
                                                            section: 'expedition_debt',
                                                            index: i,
                                                            title: itemLabel,
                                                            submitted,
                                                            currentApproved: approvedAmt,
                                                            currentNote:
                                                                row.keterangan_direksi || '',
                                                        })
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge state={state} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 04 OPERASIONAL */}
                {sec.operational.total > 0 && (
                    <section
                        id="sec-04"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="04"
                            title="Operasional"
                            stats={sec.operational}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('operational', val)}
                        />
                        <div className="divide-y divide-slate-200">
                            {operationalGroups.map((group, gIdx) => (
                                <div key={gIdx}>
                                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                                        {group.title || 'OPERASIONAL'}
                                    </div>
                                    <div className="divide-y divide-slate-200">
                                        {(group.items || []).map((row, rIdx) => {
                                            const submitted = itemSubmittedAmount(
                                                'operational',
                                                row
                                            );
                                            const approvedAmt = itemApprovedAmount(
                                                'operational',
                                                row,
                                                recStatus
                                            );
                                            const state = itemApprovalState(
                                                'operational',
                                                row,
                                                recStatus
                                            );
                                            const itemLabel =
                                                row.keterangan || `Operasional ${rIdx + 1}`;
                                            const openNote = () =>
                                                setNoteTarget({
                                                    section: 'operational',
                                                    index: rIdx,
                                                    groupIndex: gIdx,
                                                    title: itemLabel,
                                                    currentNote: row.keterangan_direksi || '',
                                                });
                                            return (
                                                <div
                                                    key={rIdx}
                                                    className={`px-4 py-3 flex items-center justify-between gap-3 ${state !== 'none'
                                                        ? 'bg-white'
                                                        : 'bg-slate-50'
                                                        }`}
                                                >
                                                    <div className="min-w-0 space-y-0.5">
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {row.keterangan || '-'}
                                                        </p>
                                                        {row.keterangan_tambahan && (
                                                            <p className="text-xs text-slate-600">
                                                                {row.keterangan_tambahan}
                                                            </p>
                                                        )}
                                                        <div className="text-sm md:hidden pt-0.5">
                                                            <AmountDisplay
                                                                submitted={submitted}
                                                                approved={approvedAmt}
                                                                state={state}
                                                            />
                                                        </div>
                                                        <ItemDirectorNote
                                                            note={row.keterangan_direksi}
                                                            canEdit={canToggleApproval}
                                                            onEdit={openNote}
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-4 shrink-0">
                                                        <div className="hidden md:block text-sm text-right whitespace-nowrap">
                                                            <AmountDisplay
                                                                submitted={submitted}
                                                                approved={approvedAmt}
                                                                state={state}
                                                            />
                                                        </div>
                                                        {canToggleApproval ? (
                                                            <ItemApprovalControl
                                                                state={state}
                                                                submittedAmount={submitted}
                                                                label={`Approve ${itemLabel}`}
                                                                hasNote={Boolean(
                                                                    row.keterangan_direksi
                                                                )}
                                                                onOpenNote={openNote}
                                                                onToggleFull={(val) =>
                                                                    handleToggleItem(
                                                                        'operational',
                                                                        rIdx,
                                                                        val,
                                                                        gIdx
                                                                    )
                                                                }
                                                                onOpenPartial={() =>
                                                                    setPartialTarget({
                                                                        section: 'operational',
                                                                        index: rIdx,
                                                                        groupIndex: gIdx,
                                                                        title: itemLabel,
                                                                        submitted,
                                                                        currentApproved:
                                                                            approvedAmt,
                                                                        currentNote:
                                                                            row.keterangan_direksi ||
                                                                            '',
                                                                    })
                                                                }
                                                            />
                                                        ) : (
                                                            <ReadOnlyItemBadge state={state} />
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 05 PENGAJUAN CN */}
                {cnItems.length > 0 && (
                    <section
                        id="sec-05"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="05"
                            title="Pengajuan CN"
                            stats={sec.cn}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('cn', val)}
                            comparisonCount={isRiwayat ? null : cnComparisons.length}
                            onOpenComparison={isRiwayat ? null : openCnComparisonSection}
                        />
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Tujuan & Keterangan</th>
                                        <th className="px-3 py-2.5">Tgl Bayar</th>
                                        <th className="px-3 py-2.5 text-center">Metode</th>
                                        <th className="px-3 py-2.5 text-right">Nilai Inv</th>
                                        <th className="px-3 py-2.5 text-right">Nilai CN</th>
                                        <th className="px-4 py-2.5 text-center w-60">
                                            {canToggleApproval ? 'Approve' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {cnItems.map((row, i) => {
                                        const submitted = itemSubmittedAmount('cn', row);
                                        const approvedAmt = itemApprovedAmount(
                                            'cn',
                                            row,
                                            recStatus
                                        );
                                        const state = itemApprovalState('cn', row, recStatus);
                                        const method = row.metode_bayar === 'CASH' ? 'CASH' : 'TF';
                                        const itemLabel = row.nama_tujuan || `CN ${i + 1}`;
                                        const matchCount = matchComparisonRows(
                                            cnComparisons,
                                            row.nama_tujuan
                                        ).length;
                                        const openNote = () =>
                                            setNoteTarget({
                                                section: 'cn',
                                                index: i,
                                                title: itemLabel,
                                                currentNote: row.keterangan_direksi || '',
                                            });
                                        return (
                                            <tr
                                                key={i}
                                                tabIndex={0}
                                                onClick={() => openCnComparisonRow(row)}
                                                onKeyDown={(e) => {
                                                    if (
                                                        e.target === e.currentTarget &&
                                                        (e.key === 'Enter' || e.key === ' ')
                                                    ) {
                                                        e.preventDefault();
                                                        openCnComparisonRow(row);
                                                    }
                                                }}
                                                className={`cursor-pointer transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                                    }`}
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.nama_tujuan || '-'}
                                                    </div>
                                                    {row.keterangan && (
                                                        <div className="text-xs text-slate-600 mt-0.5 whitespace-pre-line">
                                                            {row.keterangan}
                                                        </div>
                                                    )}
                                                    <ItemDirectorNote
                                                        note={row.keterangan_direksi}
                                                        canEdit={canToggleApproval}
                                                        onEdit={openNote}
                                                    />
                                                    {!isRiwayat && (
                                                        <ComparisonChip
                                                            count={matchCount}
                                                            onClick={() => openCnComparisonRow(row)}
                                                        />
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                                                    {row.tanggal_bayar
                                                        ? dayjs(row.tanggal_bayar).format(
                                                            'DD MMM YYYY'
                                                        )
                                                        : '-'}
                                                </td>
                                                <td className="px-3 py-3 text-center">
                                                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-800">
                                                        {method}
                                                    </span>
                                                </td>
                                                <td
                                                    className={`px-3 py-3 text-right text-xs whitespace-nowrap tabular-nums ${state !== 'none'
                                                        ? 'text-slate-700'
                                                        : 'text-slate-600 line-through'
                                                        }`}
                                                >
                                                    {formatRupiah(row.nilai_inv)}
                                                </td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    <AmountDisplay
                                                        submitted={submitted}
                                                        approved={approvedAmt}
                                                        state={state}
                                                    />
                                                </td>
                                                <td
                                                    className="px-4 py-1 text-center"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {canToggleApproval ? (
                                                        <ItemApprovalControl
                                                            state={state}
                                                            submittedAmount={submitted}
                                                            label={`Approve CN ${itemLabel}`}
                                                            hasNote={Boolean(row.keterangan_direksi)}
                                                            onOpenNote={openNote}
                                                            onToggleFull={(val) =>
                                                                handleToggleItem('cn', i, val)
                                                            }
                                                            onOpenPartial={() =>
                                                                setPartialTarget({
                                                                    section: 'cn',
                                                                    index: i,
                                                                    title: itemLabel,
                                                                    submitted,
                                                                    currentApproved: approvedAmt,
                                                                    currentNote:
                                                                        row.keterangan_direksi || '',
                                                                })
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge state={state} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block lg:hidden divide-y divide-slate-200">
                            {cnItems.map((row, i) => {
                                const submitted = itemSubmittedAmount('cn', row);
                                const approvedAmt = itemApprovedAmount('cn', row, recStatus);
                                const state = itemApprovalState('cn', row, recStatus);
                                const method = row.metode_bayar === 'CASH' ? 'CASH' : 'TF';
                                const itemLabel = row.nama_tujuan || `CN ${i + 1}`;
                                const matchCount = matchComparisonRows(
                                    cnComparisons,
                                    row.nama_tujuan
                                ).length;
                                const openNote = () =>
                                    setNoteTarget({
                                        section: 'cn',
                                        index: i,
                                        title: itemLabel,
                                        currentNote: row.keterangan_direksi || '',
                                    });
                                return (
                                    <div
                                        key={i}
                                        tabIndex={0}
                                        onClick={() => openCnComparisonRow(row)}
                                        onKeyDown={(e) => {
                                            if (
                                                e.target === e.currentTarget &&
                                                (e.key === 'Enter' || e.key === ' ')
                                            ) {
                                                e.preventDefault();
                                                openCnComparisonRow(row);
                                            }
                                        }}
                                        className={`p-4 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                            }`}
                                    >
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900">
                                                {row.nama_tujuan || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600 tabular-nums">
                                                {method}
                                                {row.tanggal_bayar
                                                    ? ` · ${dayjs(row.tanggal_bayar).format('DD MMM YYYY')}`
                                                    : ''}
                                                {` · Inv ${formatRupiah(row.nilai_inv)}`}
                                            </p>
                                            {row.keterangan && (
                                                <p className="text-xs text-slate-700 whitespace-pre-line">
                                                    {row.keterangan}
                                                </p>
                                            )}
                                            <div className="text-sm pt-0.5">
                                                <AmountDisplay
                                                    submitted={submitted}
                                                    approved={approvedAmt}
                                                    state={state}
                                                />
                                            </div>
                                            <ItemDirectorNote
                                                note={row.keterangan_direksi}
                                                canEdit={canToggleApproval}
                                                onEdit={openNote}
                                            />
                                            {!isRiwayat && (
                                                <ComparisonChip
                                                    count={matchCount}
                                                    onClick={() => openCnComparisonRow(row)}
                                                />
                                            )}
                                        </div>
                                        <div
                                            className="shrink-0"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {canToggleApproval ? (
                                                <ItemApprovalControl
                                                    state={state}
                                                    submittedAmount={submitted}
                                                    label={`Approve CN ${itemLabel}`}
                                                    hasNote={Boolean(row.keterangan_direksi)}
                                                    onOpenNote={openNote}
                                                    onToggleFull={(val) =>
                                                        handleToggleItem('cn', i, val)
                                                    }
                                                    onOpenPartial={() =>
                                                        setPartialTarget({
                                                            section: 'cn',
                                                            index: i,
                                                            title: itemLabel,
                                                            submitted,
                                                            currentApproved: approvedAmt,
                                                            currentNote:
                                                                row.keterangan_direksi || '',
                                                        })
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge state={state} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 06 PENGELUARAN PABRIKAN */}
                {pabrikanItems.length > 0 && (
                    <section
                        id="sec-06"
                        className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden scroll-mt-20"
                    >
                        <SectionHeader
                            code="06"
                            title="Pengeluaran Pabrikan"
                            stats={sec.pabrikan}
                            canToggle={canToggleApproval}
                            onToggleAll={(val) => handleToggleSection('pabrikan', val)}
                        />
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-2.5">Penyedia</th>
                                        <th className="px-3 py-2.5 text-right">DP</th>
                                        <th className="px-3 py-2.5 text-right">Pelunasan</th>
                                        <th className="px-4 py-2.5 text-center w-60">
                                            {canToggleApproval ? 'Approve' : 'Status'}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {pabrikanItems.map((row, i) => {
                                        const dpNum = Math.max(0, round2(toNumber(row.dp)));
                                        const pelNum = Math.max(0, round2(toNumber(row.pelunasan)));
                                        const submitted = itemSubmittedAmount('pabrikan', row);
                                        const approvedAmt = itemApprovedAmount(
                                            'pabrikan',
                                            row,
                                            recStatus
                                        );
                                        const state = itemApprovalState('pabrikan', row, recStatus);
                                        const appDp = pelNum <= 0.0001 ? approvedAmt : Math.min(dpNum, approvedAmt);
                                        const appPel =
                                            pelNum <= 0.0001
                                                ? 0
                                                : round2(Math.max(0, approvedAmt - appDp));
                                        const dpState =
                                            state === 'partial'
                                                ? Math.abs(appDp - dpNum) > 0.009
                                                    ? 'partial'
                                                    : appDp <= 0.0001 && dpNum > 0.0001
                                                        ? 'none'
                                                        : 'full'
                                                : state;
                                        const pelState =
                                            state === 'partial'
                                                ? Math.abs(appPel - pelNum) > 0.009
                                                    ? 'partial'
                                                    : appPel <= 0.0001 && pelNum > 0.0001
                                                        ? 'none'
                                                        : 'full'
                                                : state;
                                        const itemLabel = row.penyedia || `Pabrikan ${i + 1}`;
                                        const openNote = () =>
                                            setNoteTarget({
                                                section: 'pabrikan',
                                                index: i,
                                                title: itemLabel,
                                                currentNote: row.keterangan_direksi || '',
                                            });
                                        return (
                                            <tr
                                                key={i}
                                                className={
                                                    state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                                }
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900">
                                                        {row.penyedia || '-'}
                                                    </div>
                                                    {row.keterangan && (
                                                        <div className="text-xs text-slate-600 mt-0.5">
                                                            {row.keterangan}
                                                        </div>
                                                    )}
                                                    <ItemDirectorNote
                                                        note={row.keterangan_direksi}
                                                        canEdit={canToggleApproval}
                                                        onEdit={openNote}
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    <AmountDisplay
                                                        submitted={dpNum}
                                                        approved={appDp}
                                                        state={dpState}
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-right whitespace-nowrap">
                                                    <AmountDisplay
                                                        submitted={pelNum}
                                                        approved={appPel}
                                                        state={pelState}
                                                    />
                                                </td>
                                                <td className="px-4 py-1 text-center">
                                                    {canToggleApproval ? (
                                                        <ItemApprovalControl
                                                            state={state}
                                                            submittedAmount={submitted}
                                                            label={`Approve Pabrikan ${itemLabel}`}
                                                            hasNote={Boolean(row.keterangan_direksi)}
                                                            onOpenNote={openNote}
                                                            onToggleFull={(val) =>
                                                                handleToggleItem('pabrikan', i, val)
                                                            }
                                                            onOpenPartial={() =>
                                                                setPartialTarget({
                                                                    section: 'pabrikan',
                                                                    index: i,
                                                                    title: itemLabel,
                                                                    submitted,
                                                                    currentApproved: approvedAmt,
                                                                    currentNote:
                                                                        row.keterangan_direksi || '',
                                                                })
                                                            }
                                                        />
                                                    ) : (
                                                        <ReadOnlyItemBadge state={state} />
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="block md:hidden divide-y divide-slate-200">
                            {pabrikanItems.map((row, i) => {
                                const dpNum = Math.max(0, round2(toNumber(row.dp)));
                                const pelNum = Math.max(0, round2(toNumber(row.pelunasan)));
                                const submitted = itemSubmittedAmount('pabrikan', row);
                                const approvedAmt = itemApprovedAmount('pabrikan', row, recStatus);
                                const state = itemApprovalState('pabrikan', row, recStatus);
                                const itemLabel = row.penyedia || `Pabrikan ${i + 1}`;
                                const openNote = () =>
                                    setNoteTarget({
                                        section: 'pabrikan',
                                        index: i,
                                        title: itemLabel,
                                        currentNote: row.keterangan_direksi || '',
                                    });
                                return (
                                    <div
                                        key={i}
                                        className={`p-4 flex items-center justify-between gap-3 ${state !== 'none' ? 'bg-white' : 'bg-slate-50'
                                            }`}
                                    >
                                        <div className="min-w-0 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900">
                                                {row.penyedia || '-'}
                                            </p>
                                            <p className="text-xs text-slate-600 tabular-nums">
                                                DP {formatRupiah(dpNum)} · Pelunasan{' '}
                                                {formatRupiah(pelNum)}
                                            </p>
                                            {row.keterangan && (
                                                <p className="text-xs text-slate-700">
                                                    {row.keterangan}
                                                </p>
                                            )}
                                            <div className="text-sm pt-0.5">
                                                <AmountDisplay
                                                    submitted={submitted}
                                                    approved={approvedAmt}
                                                    state={state}
                                                />
                                            </div>
                                            <ItemDirectorNote
                                                note={row.keterangan_direksi}
                                                canEdit={canToggleApproval}
                                                onEdit={openNote}
                                            />
                                        </div>
                                        <div className="shrink-0">
                                            {canToggleApproval ? (
                                                <ItemApprovalControl
                                                    state={state}
                                                    submittedAmount={submitted}
                                                    label={`Approve Pabrikan ${itemLabel}`}
                                                    hasNote={Boolean(row.keterangan_direksi)}
                                                    onOpenNote={openNote}
                                                    onToggleFull={(val) =>
                                                        handleToggleItem('pabrikan', i, val)
                                                    }
                                                    onOpenPartial={() =>
                                                        setPartialTarget({
                                                            section: 'pabrikan',
                                                            index: i,
                                                            title: itemLabel,
                                                            submitted,
                                                            currentApproved: approvedAmt,
                                                            currentNote:
                                                                row.keterangan_direksi || '',
                                                        })
                                                    }
                                                />
                                            ) : (
                                                <ReadOnlyItemBadge state={state} />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Collapsible Activity Log */}
                {approvalLogs.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowLogs((v) => !v)}
                            aria-expanded={showLogs}
                            className="w-full min-h-[48px] px-4 sm:px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                        >
                            <span className="text-sm font-bold text-slate-900 tabular-nums">
                                Riwayat Aktivitas ({approvalLogs.length})
                            </span>
                            {showLogs ? (
                                <ChevronUp className="w-4 h-4 text-slate-700" aria-hidden="true" />
                            ) : (
                                <ChevronDown className="w-4 h-4 text-slate-700" aria-hidden="true" />
                            )}
                        </button>
                        {showLogs && (
                            <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-200 space-y-3 max-h-80 overflow-y-auto">
                                {approvalLogs.map((log, idx) => {
                                    const meta = getLogActionMeta(log.action);
                                    return (
                                        <div
                                            key={idx}
                                            className="text-xs space-y-1 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${meta.badgeClass}`}
                                                >
                                                    {meta.label}
                                                </span>
                                                <span className="font-semibold text-slate-900">
                                                    {log.actor_name || '-'}
                                                </span>
                                                <span className="text-slate-600 tabular-nums">
                                                    {log.acted_at
                                                        ? dayjs(log.acted_at).format('DD MMM, HH:mm')
                                                        : '-'}
                                                </span>
                                            </div>
                                            {log.notes && (
                                                <p className="text-slate-700 whitespace-pre-line">
                                                    {log.notes}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Fixed Live Recap Bar */}
                {typeof document !== 'undefined' &&
                    createPortal(
                        <div className="fixed bottom-[74px] left-3 right-3 lg:bottom-4 lg:left-[288px] lg:right-8 z-40 pointer-events-none">
                            <div className="max-w-7xl mx-auto pointer-events-auto bg-white text-slate-900 rounded-2xl border border-slate-300 shadow-lg ring-1 ring-slate-200 px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4">
                                <div className="min-w-0 tabular-nums">
                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                                        <span>
                                            Approve ({metrics.approved_items}/{metrics.total_items})
                                        </span>
                                        {canToggleApproval && savingCount > 0 && (
                                            <span
                                                role="status"
                                                aria-live="polite"
                                                className="text-slate-900"
                                            >
                                                · Menyimpan...
                                            </span>
                                        )}
                                        {canToggleApproval && savingCount === 0 && lastSavedAt && (
                                            <span
                                                role="status"
                                                aria-live="polite"
                                                className="inline-flex items-center gap-0.5 text-emerald-700"
                                            >
                                                <Check className="w-3 h-3" aria-hidden="true" />
                                                {lastSavedAt}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm sm:text-xl font-black text-blue-700 whitespace-nowrap">
                                        {formatRupiah(metrics.approved_grand_total)}
                                    </p>
                                </div>
                                <div className="text-right tabular-nums shrink-0">
                                    <span className="block text-[11px] font-semibold text-slate-600">
                                        Sisa Saldo
                                    </span>
                                    <span
                                        className={`text-xs sm:text-base font-bold whitespace-nowrap ${isDeficit ? 'text-red-700' : 'text-emerald-700'
                                            }`}
                                    >
                                        {formatRupiah(metrics.approved_remaining_balance)}
                                    </span>
                                </div>
                            </div>
                        </div>,
                        document.body
                    )}
            </div>

            <PartialApproveModal
                target={partialTarget}
                onClose={() => setPartialTarget(null)}
                onSave={handleSavePartial}
            />

            <ItemNoteModal
                target={noteTarget}
                onClose={() => setNoteTarget(null)}
                onSave={handleSaveItemNote}
            />

            <ComparisonModal
                target={comparisonTarget}
                allRows={comparisonTarget?.category === 'cn' ? cnComparisons : hutangComparisons}
                canManage={!isRiwayat && canManagePembanding}
                onClose={() => setComparisonTarget(null)}
            />
        </AuthenticatedLayout>
    );
}

function SectionHeader({
    code,
    title,
    stats,
    canToggle,
    onToggleAll,
    comparisonCount = null,
    onOpenComparison = null,
}) {
    const allFull = stats.total > 0 && stats.full === stats.total;
    return (
        <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-700 tabular-nums">{code}</span>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {title}
                    </h2>
                </div>
                <p className="text-xs font-semibold text-blue-700 tabular-nums mt-0.5">
                    {formatRupiah(stats.approved_amount)}
                    {(stats.full < stats.total ||
                        Math.abs(stats.approved_amount - stats.submitted_amount) > 0.009) && (
                        <span className="text-slate-600 font-normal">
                            {' / '}
                            {formatRupiah(stats.submitted_amount)}
                        </span>
                    )}
                </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
                {onOpenComparison && (
                    <button
                        type="button"
                        onClick={onOpenComparison}
                        className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-white hover:bg-slate-200 text-slate-800 border border-slate-300 inline-flex items-center transition-colors cursor-pointer tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                        <span>Pembanding ({comparisonCount || 0})</span>
                    </button>
                )}
                {canToggle ? (
                    <button
                        type="button"
                        onClick={() => onToggleAll(!allFull)}
                        className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${allFull
                            ? 'bg-white hover:bg-slate-200 text-slate-800 border border-slate-300'
                            : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                            }`}
                    >
                        {allFull ? 'Batalkan Semua' : 'Approve Semua'}
                    </button>
                ) : (
                    <span className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
                        {stats.approved}/{stats.total} Approve
                    </span>
                )}
            </div>
        </div>
    );
}

function PartialApproveModal({ target, onClose, onSave }) {
    const [rawValue, setRawValue] = useState('');
    const [noteText, setNoteText] = useState('');
    const [error, setError] = useState('');
    const inputRef = useRef(null);

    useEffect(() => {
        if (!target) return;
        const initial =
            target.currentApproved > 0 && Math.abs(target.currentApproved - target.submitted) > 0.009
                ? toInitialDecimalField(target.currentApproved)
                : '';
        setRawValue(initial);
        setNoteText(String(target.currentNote || ''));
        setError('');
        const timer = setTimeout(() => inputRef.current?.focus(), 80);
        return () => clearTimeout(timer);
    }, [target]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!target) return;
        const val = round2(toNumber(rawValue));
        if (!rawValue.trim() || val <= 0.0001) {
            setError('Isi nominal lebih dari Rp 0.');
            return;
        }
        onSave(val, noteText);
    };

    return (
        <Modal show={Boolean(target)} maxWidth="md" onClose={onClose}>
            {target && (
                <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                        <div className="min-w-0">
                            <h3 className="text-base font-bold text-slate-900">Approve Sebagian</h3>
                            <p className="text-xs text-slate-600 mt-0.5 truncate">{target.title}</p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Tutup"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums">
                        <span className="text-xs font-semibold text-slate-600">Diajukan</span>
                        <span className="text-sm font-bold text-slate-900">
                            {formatRupiah(target.submitted)}
                        </span>
                    </div>

                    <div>
                        <label
                            htmlFor="partial-approve-input"
                            className="block text-xs font-bold text-slate-700 mb-1.5"
                        >
                            Nominal Approve (Rp)
                        </label>
                        <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-600 pointer-events-none">
                                Rp
                            </span>
                            <input
                                ref={inputRef}
                                id="partial-approve-input"
                                type="text"
                                inputMode="decimal"
                                value={rawValue}
                                onChange={(e) => {
                                    setRawValue(formatDigitsId(e.target.value, true));
                                    if (error) setError('');
                                }}
                                placeholder="0"
                                className="w-full min-h-[46px] pl-10 pr-3.5 text-base font-bold text-right text-slate-900 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 tabular-nums"
                            />
                        </div>
                        {error && (
                            <p className="text-xs font-semibold text-red-700 mt-1.5">{error}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="partial-approve-note"
                            className="block text-xs font-bold text-slate-700 mb-1.5"
                        >
                            Keterangan Direksi (Opsional)
                        </label>
                        <input
                            id="partial-approve-note"
                            type="text"
                            maxLength={500}
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            placeholder="Contoh: Transfer bertahap minggu ini"
                            className="w-full min-h-[44px] px-3.5 text-sm text-slate-900 placeholder:text-slate-500 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={onClose}
                            className="min-h-[44px] px-4 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            className="min-h-[44px] px-5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                        >
                            Simpan
                        </button>
                    </div>
                </form>
            )}
        </Modal>
    );
}

function ItemNoteModal({ target, onClose, onSave }) {
    const [noteText, setNoteText] = useState('');
    const textareaRef = useRef(null);

    useEffect(() => {
        if (!target) return;
        setNoteText(String(target.currentNote || ''));
        const timer = setTimeout(() => textareaRef.current?.focus(), 80);
        return () => clearTimeout(timer);
    }, [target]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!target) return;
        onSave(noteText);
    };

    const hasExisting = Boolean(String(target?.currentNote || '').trim());

    return (
        <Modal show={Boolean(target)} maxWidth="md" onClose={onClose}>
            {target && (
                <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                        <div className="min-w-0">
                            <h3 className="text-base font-bold text-slate-900">Keterangan Item</h3>
                            <p className="text-xs text-slate-600 mt-0.5 truncate">{target.title}</p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Tutup"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div>
                        <label
                            htmlFor="item-director-note-input"
                            className="block text-xs font-bold text-slate-700 mb-1.5"
                        >
                            Keterangan Direksi
                        </label>
                        <textarea
                            ref={textareaRef}
                            id="item-director-note-input"
                            rows={3}
                            maxLength={500}
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            onKeyDown={(e) => {
                                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                                    handleSubmit(e);
                                }
                            }}
                            placeholder="Tulis keterangan untuk item ini..."
                            className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 bg-white border border-slate-300 rounded-xl focus:border-blue-600 focus:ring-blue-600 resize-y"
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div>
                            {hasExisting && (
                                <button
                                    type="button"
                                    onClick={() => onSave('')}
                                    className="min-h-[44px] px-3.5 bg-white hover:bg-red-50 text-red-700 border border-slate-300 hover:border-red-300 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer"
                                >
                                    Hapus
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="min-h-[44px] px-4 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                className="min-h-[44px] px-5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                            >
                                Simpan
                            </button>
                        </div>
                    </div>
                </form>
            )}
        </Modal>
    );
}

function ComparisonModal({ target, allRows = [], canManage = false, onClose }) {
    const [scope, setScope] = useState('matched');

    useEffect(() => {
        if (!target) return;
        setScope(target.mode === 'section' ? 'all' : 'matched');
    }, [target]);

    const matchedRows = useMemo(() => {
        if (!target || target.mode === 'section') return allRows;
        return matchComparisonRows(allRows, target.targetName);
    }, [target, allRows]);

    const visibleRows = target?.mode === 'section' || scope === 'all' ? allRows : matchedRows;
    const groupedRows = useMemo(() => {
        const map = new Map();
        visibleRows.forEach((row) => {
            const label = String(row?.nama_penyedia || '-').trim() || '-';
            const key = label.toLowerCase();
            if (!map.has(key)) {
                map.set(key, { key, name: label, items: [] });
            }
            map.get(key).items.push(row);
        });
        return Array.from(map.values());
    }, [visibleRows]);
    const isCn = target?.category === 'cn';
    const comparisonInvTotal = useMemo(
        () => round2(visibleRows.reduce((sum, r) => sum + toNumber(r.nilai_inv), 0)),
        [visibleRows]
    );
    const comparisonTotal = useMemo(
        () => round2(visibleRows.reduce((sum, r) => sum + toNumber(r.nilai), 0)),
        [visibleRows]
    );
    const comparedSubmitted = target
        ? toNumber(isCn ? target.secondaryAmount : target.primaryAmount)
        : 0;
    const diff = target ? round2(comparisonTotal - comparedSubmitted) : 0;
    const isMatched = Math.abs(diff) < 0.01;

    return (
        <Modal show={Boolean(target)} maxWidth="3xl" onClose={onClose}>
            {target && (
                <div className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                        <div className="min-w-0">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
                                {target.category === 'cn'
                                    ? 'Pembanding CN'
                                    : 'Pembanding Hutang'}
                            </span>
                            <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                {target.title}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Tutup"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Summary Strip */}
                    {isCn ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums">
                            <div className="flex items-start justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    {target.secondaryLabel}
                                </span>
                                <div className="text-right sm:text-left">
                                    <span className="text-sm font-bold text-slate-900 block">
                                        {formatRupiah(target.secondaryAmount)}
                                    </span>
                                    <span className="text-[11px] text-slate-600 block">
                                        {target.primaryLabel}: {formatRupiah(target.primaryAmount)}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-start justify-between sm:block gap-2 sm:border-l sm:border-slate-200 sm:pl-4">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Pembanding CN
                                </span>
                                <div className="text-right sm:text-left">
                                    <span className="text-sm font-bold text-blue-700 block">
                                        {formatRupiah(comparisonTotal)}
                                    </span>
                                    <span className="text-[11px] text-slate-600 block">
                                        Nilai INV: {formatRupiah(comparisonInvTotal)}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center justify-between sm:block gap-2 sm:border-l sm:border-slate-200 sm:pl-4">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Selisih CN
                                </span>
                                <span
                                    className={`text-sm font-bold sm:block ${
                                        isMatched ? 'text-emerald-700' : 'text-amber-700'
                                    }`}
                                >
                                    {isMatched
                                        ? 'Cocok'
                                        : `${diff > 0 ? '+' : ''}${formatRupiah(diff)}`}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-xl tabular-nums">
                            <div className="flex items-center justify-between sm:block gap-2">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Total Pengajuan
                                </span>
                                <span className="text-sm font-bold text-slate-900 sm:block">
                                    {formatRupiah(target.secondaryAmount)}
                                </span>
                            </div>
                            <div className="flex items-start justify-between sm:block gap-2 sm:border-l sm:border-slate-200 sm:pl-4">
                                <span className="text-xs sm:text-[11px] font-semibold text-slate-600">
                                    Total Hutang
                                </span>
                                <div className="text-right sm:text-left">
                                    <span className="text-sm font-bold text-blue-700 block">
                                        {formatRupiah(
                                            visibleRows.length > 0
                                                ? comparisonTotal
                                                : scope === 'matched'
                                                    ? target.primaryAmount
                                                    : 0
                                        )}
                                    </span>
                                    <span className="text-[11px] text-slate-600 block">
                                        {visibleRows.length > 0
                                            ? `${visibleRows.length} inv`
                                            : 'Belum ada rincian inv'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {target.mode === 'row' && (
                        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setScope('matched')}
                                className={`min-h-[40px] sm:min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${scope === 'matched'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                            >
                                Terkait ({matchedRows.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setScope('all')}
                                className={`min-h-[40px] sm:min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${scope === 'all'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                    }`}
                            >
                                Semua ({allRows.length})
                            </button>
                        </div>
                    )}

                    {/* Rows */}
                    <div className="max-h-[45vh] overflow-y-auto border border-slate-200 rounded-xl">
                        {visibleRows.length > 0 ? (
                            <>
                                <div className="hidden sm:block overflow-x-auto">
                                    <table className="w-full text-left text-xs sm:text-sm">
                                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 sticky top-0">
                                            <tr>
                                                <th className="px-3.5 py-2.5">
                                                    {isCn ? 'Nama Outlet' : 'Nama Penyedia'}
                                                </th>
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
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white">
                                            {groupedRows.map((group) =>
                                                group.items.map((row, idx) => (
                                                    <tr key={row.id}>
                                                        {idx === 0 && (
                                                            <td
                                                                rowSpan={group.items.length}
                                                                className="px-3.5 py-2.5 font-semibold text-slate-900 align-top border-b border-r border-slate-200 bg-white"
                                                            >
                                                                {group.name}
                                                            </td>
                                                        )}
                                                        {isCn ? (
                                                            <>
                                                                <td className="px-3.5 py-2.5 text-right text-slate-800 whitespace-nowrap tabular-nums border-b border-slate-200">
                                                                    {formatRupiah(row.nilai_inv)}
                                                                </td>
                                                                <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums border-b border-slate-200">
                                                                    {formatRupiah(row.nilai)}
                                                                </td>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap tabular-nums border-b border-slate-200">
                                                                    {row.tanggal
                                                                        ? dayjs(row.tanggal).format('DD MMM YYYY')
                                                                        : '-'}
                                                                </td>
                                                                <td className="px-3.5 py-2.5 text-slate-700 tabular-nums border-b border-slate-200">
                                                                    {row.no_inv || '-'}
                                                                </td>
                                                                <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums border-b border-slate-200">
                                                                    {formatRupiah(row.nilai)}
                                                                </td>
                                                            </>
                                                        )}
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-slate-50 border-t border-slate-300 tabular-nums">
                                                {isCn ? (
                                                    <>
                                                        <td className="px-3.5 py-2.5 text-right text-xs font-bold uppercase text-slate-700">
                                                            Total
                                                        </td>
                                                        <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">
                                                            {formatRupiah(comparisonInvTotal)}
                                                        </td>
                                                        <td className="px-3.5 py-2.5 text-right font-black text-blue-700 whitespace-nowrap">
                                                            {formatRupiah(comparisonTotal)}
                                                        </td>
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
                                                            {formatRupiah(comparisonTotal)}
                                                        </td>
                                                    </>
                                                )}
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>

                                <div className="block sm:hidden divide-y divide-slate-200 bg-white">
                                    {groupedRows.map((group) => (
                                        <div key={group.key}>
                                            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900">
                                                {group.name}
                                            </div>
                                            <div className="divide-y divide-slate-200">
                                                {group.items.map((row) => (
                                                    <div
                                                        key={row.id}
                                                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 tabular-nums"
                                                    >
                                                        {isCn ? (
                                                            <>
                                                                <span className="text-xs text-slate-700 whitespace-nowrap">
                                                                    INV {formatRupiah(row.nilai_inv)}
                                                                </span>
                                                                <span className="text-xs font-bold text-slate-900 whitespace-nowrap">
                                                                    {formatRupiah(row.nilai)}
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <p className="text-xs text-slate-700 min-w-0 truncate">
                                                                    {row.tanggal
                                                                        ? dayjs(row.tanggal).format('DD MMM YYYY')
                                                                        : '-'}
                                                                    {row.no_inv ? ` · ${row.no_inv}` : ''}
                                                                </p>
                                                                <span className="text-xs font-bold text-slate-900 whitespace-nowrap shrink-0">
                                                                    {formatRupiah(row.nilai)}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                ))}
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
                                                    {formatRupiah(comparisonInvTotal)}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold uppercase text-slate-700">
                                                {isCn ? 'Total CN' : 'Total'}
                                            </span>
                                            <span className="text-sm font-black text-blue-700">
                                                {formatRupiah(comparisonTotal)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="py-8 px-4 text-center bg-slate-50 space-y-2.5">
                                <p className="text-sm font-semibold text-slate-800">
                                    {target.mode === 'row' &&
                                        scope === 'matched' &&
                                        allRows.length > 0
                                        ? 'Belum ada data pembanding terkait'
                                        : 'Belum ada data pembanding'}
                                </p>
                                {target.mode === 'row' &&
                                    scope === 'matched' &&
                                    allRows.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setScope('all')}
                                            className="min-h-[40px] px-4 bg-white hover:bg-slate-100 text-blue-700 border border-blue-600 text-xs font-semibold rounded-xl cursor-pointer tabular-nums"
                                        >
                                            Lihat Semua ({allRows.length})
                                        </button>
                                    )}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div>
                            {canManage && (
                                <Link
                                    href={route('direksi.pembanding.index', {
                                        category: target.category,
                                    })}
                                    className="min-h-[44px] px-3.5 bg-white hover:bg-slate-100 text-blue-700 border border-blue-600 text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center"
                                >
                                    <span>Kelola Data Pembanding</span>
                                </Link>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="min-h-[44px] px-5 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-sm font-semibold rounded-xl cursor-pointer"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}
        </Modal>
    );
}

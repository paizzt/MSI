import { useState, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Plus, Trash2, CheckSquare, Square } from 'lucide-react';
import MoneyInput from './Components/MoneyInput';
import { formatRp, formatDateId, normalizePartyName, parseNumericInput, todayIso } from './direksiUtils';

const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const blankSec01 = () => ({
    _key: uid(),
    section_code: '01',
    source_draft_id: null,
    source_module: null,
    item_date: todayIso(),
    outlet_name: '',
    product_name: '',
    qty: '',
    unit: '',
    provider_name: '',
    requested_amount: '',
});

const blankSec02 = () => ({
    _key: uid(),
    section_code: '02',
    source_draft_id: null,
    source_module: null,
    provider_name: '',
    total_debt: '',
    requested_amount: '',
    description: '',
});

const blankSec03 = () => ({
    _key: uid(),
    section_code: '03',
    source_draft_id: null,
    source_module: null,
    provider_name: '',
    requested_amount: '',
});

const blankSec04Row = () => ({
    _key: uid(),
    description: '',
    requested_amount: '',
});

const blankSec05 = () => ({
    _key: uid(),
    section_code: '05',
    source_draft_id: null,
    source_module: null,
    outlet_name: '',
    invoice_value: '',
    item_date: todayIso(),
    requested_amount: '',
    payment_method: 'TF',
    description: '',
});

const blankSec06 = () => ({
    _key: uid(),
    section_code: '06',
    provider_name: '',
    dp_amount: '',
    settlement_amount: '',
    description: '',
});

const isRowEmpty = (code, r) => {
    if (!r || r.source_draft_id) return false;
    if (code === '01') {
        return !r.outlet_name && !r.product_name && !r.provider_name && parseNumericInput(r.requested_amount) === 0;
    }
    if (code === '02') {
        return !r.provider_name && parseNumericInput(r.total_debt) === 0 && parseNumericInput(r.requested_amount) === 0 && !r.description;
    }
    if (code === '03') {
        return !r.provider_name && parseNumericInput(r.requested_amount) === 0;
    }
    if (code === '05') {
        return !r.outlet_name && parseNumericInput(r.invoice_value) === 0 && parseNumericInput(r.requested_amount) === 0 && !r.description;
    }
    return false;
};

const draftToSectionRow = (draft) => {
    if (draft.section_code === '01') {
        return {
            _key: `draft_${draft.id}`,
            section_code: '01',
            source_draft_id: draft.id,
            source_module: draft.source_module,
            item_date: draft.item_date || todayIso(),
            outlet_name: draft.outlet_name || '',
            product_name: draft.product_name || '',
            qty: draft.qty !== null && draft.qty !== undefined ? String(draft.qty) : '',
            unit: draft.unit || '',
            provider_name: draft.provider_name || '',
            requested_amount: String(Math.round(draft.requested_amount || 0)),
        };
    }
    if (draft.section_code === '02') {
        return {
            _key: `draft_${draft.id}`,
            section_code: '02',
            source_draft_id: draft.id,
            source_module: draft.source_module,
            provider_name: draft.provider_name || '',
            total_debt: draft.total_debt !== null && draft.total_debt !== undefined ? String(Math.round(draft.total_debt)) : '',
            requested_amount: String(Math.round(draft.requested_amount || 0)),
            description: draft.description || '',
        };
    }
    if (draft.section_code === '03') {
        return {
            _key: `draft_${draft.id}`,
            section_code: '03',
            source_draft_id: draft.id,
            source_module: draft.source_module,
            provider_name: draft.provider_name || '',
            requested_amount: String(Math.round(draft.requested_amount || 0)),
        };
    }
    return {
        _key: `draft_${draft.id}`,
        section_code: '05',
        source_draft_id: draft.id,
        source_module: draft.source_module,
        outlet_name: draft.outlet_name || '',
        invoice_value: String(Math.round(draft.invoice_value || 0)),
        item_date: draft.item_date || todayIso(),
        requested_amount: String(Math.round(draft.requested_amount || 0)),
        payment_method: draft.payment_method || 'TF',
        description: draft.description || '',
    };
};

export default function PengajuanForm({
    auth,
    mode = 'create',
    direksiRequest = null,
    companies = [],
    availableDrafts = [],
    pembandingHutang = {},
    providerNames = [],
    outletNames = [],
    defaultOperasionalGroups = ['PEMELIHARAAN KENDARAAN DAN ASET', 'LEGAL DAN PROFESIONAL'],
}) {
    const isEdit = mode === 'edit' && Boolean(direksiRequest);
    const existingItems = direksiRequest?.items || [];

    const initSection = (code, blankFn) => {
        const matched = existingItems
            .filter((i) => i.section_code === code)
            .map((i) => ({
                _key: i.source_draft_id ? `draft_${i.source_draft_id}` : uid(),
                section_code: code,
                source_draft_id: i.source_draft_id || null,
                source_module: i.source_module || null,
                item_date: i.item_date || todayIso(),
                outlet_name: i.outlet_name || '',
                product_name: i.product_name || '',
                qty: i.qty !== null && i.qty !== undefined ? String(i.qty) : '',
                unit: i.unit || '',
                provider_name: i.provider_name || '',
                total_debt: i.total_debt !== null && i.total_debt !== undefined ? String(Math.round(i.total_debt)) : '',
                invoice_value: String(Math.round(i.invoice_value || 0)),
                payment_method: i.payment_method || 'TF',
                dp_amount: String(Math.round(i.dp_amount || 0)),
                settlement_amount: String(Math.round(i.settlement_amount || 0)),
                requested_amount: String(Math.round(i.requested_amount || 0)),
                description: i.description || '',
            }));
        return matched.length > 0 ? matched : [blankFn()];
    };

    const initOperasionalGroups = () => {
        const opItems = existingItems.filter((i) => i.section_code === '04');
        if (opItems.length === 0) {
            return defaultOperasionalGroups.map((gName) => ({
                _key: uid(),
                name: gName,
                rows: [blankSec04Row()],
            }));
        }
        const map = new Map();
        opItems.forEach((it) => {
            const gName = it.group_name || 'OPERASIONAL UMUM';
            if (!map.has(gName)) map.set(gName, []);
            map.get(gName).push({
                _key: uid(),
                description: it.description || '',
                requested_amount: String(Math.round(it.requested_amount || 0)),
            });
        });
        return Array.from(map.entries()).map(([name, rows]) => ({
            _key: uid(),
            name,
            rows,
        }));
    };

    const [companyId, setCompanyId] = useState(
        direksiRequest?.company_id ? String(direksiRequest.company_id) : (companies[0]?.id ? String(companies[0].id) : '')
    );
    const [requestDate, setRequestDate] = useState(direksiRequest?.request_date || todayIso());
    const [currentBalance, setCurrentBalance] = useState(
        direksiRequest ? String(Math.round(direksiRequest.current_balance || 0)) : ''
    );
    const [requesterNotes, setRequesterNotes] = useState(direksiRequest?.requester_notes || '');

    const [sec01, setSec01] = useState(() => initSection('01', blankSec01));
    const [sec02, setSec02] = useState(() => initSection('02', blankSec02));
    const [sec03, setSec03] = useState(() => initSection('03', blankSec03));
    const [opGroups, setOpGroups] = useState(() => initOperasionalGroups());
    const [sec05, setSec05] = useState(() => initSection('05', blankSec05));
    const [sec06, setSec06] = useState(() => initSection('06', blankSec06));

    const [draftFilter, setDraftFilter] = useState('all');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    const allProviderOptions = useMemo(() => {
        const set = new Set(providerNames);
        Object.values(pembandingHutang || {}).forEach((g) => {
            if (g?.party_name) set.add(g.party_name);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [providerNames, pembandingHutang]);

    // Derived checked draft IDs directly from section arrays -> guaranteed two-way sync!
    const checkedDraftIds = useMemo(() => {
        const set = new Set();
        [...sec01, ...sec02, ...sec03, ...sec05].forEach((r) => {
            if (r.source_draft_id) set.add(Number(r.source_draft_id));
        });
        return set;
    }, [sec01, sec02, sec03, sec05]);

    const filteredDrafts = useMemo(() => {
        if (draftFilter === 'all') return availableDrafts;
        return availableDrafts.filter((d) => d.section_code === draftFilter);
    }, [availableDrafts, draftFilter]);

    const getPembandingMatch = (providerName) => {
        const norm = normalizePartyName(providerName);
        if (!norm) return null;
        return pembandingHutang[norm] || null;
    };

    const addDraftToSection = (draft) => {
        const row = draftToSectionRow(draft);
        const updater = (prev, code) => {
            if (prev.some((r) => Number(r.source_draft_id) === Number(draft.id))) return prev;
            if (prev.length === 1 && isRowEmpty(code, prev[0])) {
                return [row];
            }
            return [...prev, row];
        };

        if (draft.section_code === '01') setSec01((p) => updater(p, '01'));
        else if (draft.section_code === '02') setSec02((p) => updater(p, '02'));
        else if (draft.section_code === '03') setSec03((p) => updater(p, '03'));
        else if (draft.section_code === '05') setSec05((p) => updater(p, '05'));
    };

    const removeDraftFromSection = (draft) => {
        const remover = (prev, blankFn) => {
            const next = prev.filter((r) => Number(r.source_draft_id) !== Number(draft.id));
            return next.length > 0 ? next : [blankFn()];
        };
        if (draft.section_code === '01') setSec01((p) => remover(p, blankSec01));
        else if (draft.section_code === '02') setSec02((p) => remover(p, blankSec02));
        else if (draft.section_code === '03') setSec03((p) => remover(p, blankSec03));
        else if (draft.section_code === '05') setSec05((p) => remover(p, blankSec05));
    };

    const toggleDraft = (draft) => {
        if (checkedDraftIds.has(Number(draft.id))) {
            removeDraftFromSection(draft);
        } else {
            addDraftToSection(draft);
        }
    };

    const checkAllVisibleDrafts = () => {
        const grouped = { '01': [], '02': [], '03': [], '05': [] };
        filteredDrafts.forEach((d) => {
            if (!checkedDraftIds.has(Number(d.id)) && grouped[d.section_code]) {
                grouped[d.section_code].push(draftToSectionRow(d));
            }
        });
        const mergeRows = (prev, code, incoming) => {
            if (incoming.length === 0) return prev;
            const base = prev.length === 1 && isRowEmpty(code, prev[0]) ? [] : prev;
            return [...base, ...incoming];
        };
        if (grouped['01'].length) setSec01((p) => mergeRows(p, '01', grouped['01']));
        if (grouped['02'].length) setSec02((p) => mergeRows(p, '02', grouped['02']));
        if (grouped['03'].length) setSec03((p) => mergeRows(p, '03', grouped['03']));
        if (grouped['05'].length) setSec05((p) => mergeRows(p, '05', grouped['05']));
    };

    const uncheckAllVisibleDrafts = () => {
        const toRemove = new Set(filteredDrafts.map((d) => Number(d.id)));
        const clean = (prev, blankFn) => {
            const next = prev.filter((r) => !r.source_draft_id || !toRemove.has(Number(r.source_draft_id)));
            return next.length > 0 ? next : [blankFn()];
        };
        setSec01((p) => clean(p, blankSec01));
        setSec02((p) => clean(p, blankSec02));
        setSec03((p) => clean(p, blankSec03));
        setSec05((p) => clean(p, blankSec05));
    };

    // Subtotals & Recap
    const totals = useMemo(() => {
        const s01 = sec01.reduce((acc, r) => acc + parseNumericInput(r.requested_amount), 0);
        const s02 = sec02.reduce((acc, r) => acc + parseNumericInput(r.requested_amount), 0);
        const s03 = sec03.reduce((acc, r) => acc + parseNumericInput(r.requested_amount), 0);
        const s04 = opGroups.reduce(
            (acc, g) => acc + g.rows.reduce((a, r) => a + parseNumericInput(r.requested_amount), 0),
            0
        );
        const s05 = sec05.reduce((acc, r) => acc + parseNumericInput(r.requested_amount), 0);
        const s06 = sec06.reduce(
            (acc, r) => acc + parseNumericInput(r.dp_amount) + parseNumericInput(r.settlement_amount),
            0
        );
        const grand = s01 + s02 + s03 + s04 + s05 + s06;
        const saldo = parseNumericInput(currentBalance);
        const remaining = saldo - grand;
        return { s01, s02, s03, s04, s05, s06, grand, saldo, remaining };
    }, [sec01, sec02, sec03, opGroups, sec05, sec06, currentBalance]);

    const handleSubmit = (e) => {
        e.preventDefault();
        setFormError('');

        if (!companyId) {
            setFormError('Pilih perusahaan / PT terlebih dahulu.');
            return;
        }

        const payloadItems = [
            ...sec01.map((r) => ({
                section_code: '01',
                source_draft_id: r.source_draft_id,
                source_module: r.source_module,
                item_date: r.item_date,
                outlet_name: r.outlet_name,
                product_name: r.product_name,
                qty: r.qty,
                unit: r.unit,
                provider_name: r.provider_name,
                requested_amount: parseNumericInput(r.requested_amount),
            })),
            ...sec02.map((r) => {
                const match = getPembandingMatch(r.provider_name);
                return {
                    section_code: '02',
                    source_draft_id: r.source_draft_id,
                    source_module: r.source_module,
                    provider_name: r.provider_name,
                    total_debt: match ? Math.round(match.total_amount) : parseNumericInput(r.total_debt),
                    requested_amount: parseNumericInput(r.requested_amount),
                    description: r.description,
                };
            }),
            ...sec03.map((r) => ({
                section_code: '03',
                source_draft_id: r.source_draft_id,
                source_module: r.source_module,
                provider_name: r.provider_name,
                requested_amount: parseNumericInput(r.requested_amount),
            })),
            ...opGroups.flatMap((g) =>
                g.rows.map((r) => ({
                    section_code: '04',
                    group_name: g.name,
                    description: r.description,
                    requested_amount: parseNumericInput(r.requested_amount),
                }))
            ),
            ...sec05.map((r) => ({
                section_code: '05',
                source_draft_id: r.source_draft_id,
                source_module: r.source_module,
                outlet_name: r.outlet_name,
                invoice_value: parseNumericInput(r.invoice_value),
                item_date: r.item_date,
                requested_amount: parseNumericInput(r.requested_amount),
                payment_method: r.payment_method || 'TF',
                description: r.description,
            })),
            ...sec06.map((r) => ({
                section_code: '06',
                provider_name: r.provider_name,
                dp_amount: parseNumericInput(r.dp_amount),
                settlement_amount: parseNumericInput(r.settlement_amount),
                description: r.description,
            })),
        ];

        setSubmitting(true);
        const body = {
            company_id: Number(companyId),
            request_date: requestDate,
            current_balance: parseNumericInput(currentBalance),
            requester_notes: requesterNotes,
            items: payloadItems,
        };

        const options = {
            preserveScroll: true,
            onError: (errs) => {
                const firstErr = Object.values(errs || {})[0];
                if (firstErr) setFormError(String(firstErr));
            },
            onFinish: () => setSubmitting(false),
        };

        if (isEdit) {
            router.put(route('direksi.update', direksiRequest.id), body, options);
        } else {
            router.post(route('direksi.store'), body, options);
        }
    };

    const draftTabs = [
        { key: 'all', label: 'Semua', count: availableDrafts.length },
        { key: '01', label: 'Purchase: Trading Cash', count: availableDrafts.filter((d) => d.section_code === '01').length },
        { key: '02', label: 'Purchase: Hutang', count: availableDrafts.filter((d) => d.section_code === '02').length },
        { key: '03', label: 'Purchase: Ekspedisi', count: availableDrafts.filter((d) => d.section_code === '03').length },
        { key: '05', label: 'Marketing: CN', count: availableDrafts.filter((d) => d.section_code === '05').length },
    ];

    const draftSummaryLabel = (d) => {
        if (d.section_code === '01') return `${d.outlet_name || '-'} · ${d.product_name || '-'} (${d.provider_name || '-'})`;
        if (d.section_code === '02') return `${d.provider_name || '-'}${d.description ? ` · ${d.description}` : ''}`;
        if (d.section_code === '03') return d.provider_name || '-';
        return `${d.outlet_name || '-'} · ${d.payment_method || 'TF'}${d.item_date ? ` (${formatDateId(d.item_date)})` : ''}`;
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-bold text-xl text-slate-900">
                    {isEdit ? 'Edit Pengajuan Direksi' : 'Buat Pengajuan Direksi'}
                </h2>
            }
        >
            <Head title={isEdit ? 'Edit Pengajuan Direksi' : 'Buat Pengajuan Direksi'} />

            <datalist id="form-provider-list">
                {allProviderOptions.map((n) => (
                    <option key={n} value={n} />
                ))}
            </datalist>
            <datalist id="form-outlet-list">
                {outletNames.map((n) => (
                    <option key={n} value={n} />
                ))}
            </datalist>

            <form onSubmit={handleSubmit} className="space-y-6 pb-10">
                {/* Top Header */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('direksi.pengajuan.index')}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8]"
                            aria-label="Kembali"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                            {isEdit ? 'Edit Pengajuan Anggaran' : 'Buat Pengajuan Anggaran'}
                        </h1>
                    </div>
                </div>

                {formError && (
                    <div role="alert" className="p-4 rounded-xl border border-red-700 bg-white text-sm font-semibold text-red-800">
                        {formError}
                    </div>
                )}

                {/* A. Informasi Umum */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-200">
                        Informasi Umum
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Perusahaan / PT</label>
                            <select
                                required
                                value={companyId}
                                onChange={(e) => setCompanyId(e.target.value)}
                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            >
                                <option value="">Pilih PT</option>
                                {companies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Anggaran</label>
                            <input
                                type="date"
                                required
                                value={requestDate}
                                onChange={(e) => setRequestDate(e.target.value)}
                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">Saldo Saat Ini (Rp)</label>
                            <MoneyInput
                                value={currentBalance}
                                onChange={setCurrentBalance}
                                allowNegative
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan Pengaju (Opsional)</label>
                        <textarea
                            rows={2}
                            value={requesterNotes}
                            onChange={(e) => setRequesterNotes(e.target.value)}
                            placeholder="Catatan tambahan untuk Direksi"
                            className="w-full rounded-lg border-slate-300 text-sm text-slate-900 focus:border-[#1d4ed8] focus:ring-[#1d4ed8]"
                        />
                    </div>
                </section>

                {/* B. Panel Checklist Draft Purchase & Marketing Support */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">
                                Draft Purchase &amp; Marketing Support ({checkedDraftIds.size} dipilih)
                            </h2>
                        </div>
                        {filteredDrafts.length > 0 && (
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={checkAllVisibleDrafts}
                                    className="min-h-[44px] px-3.5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                    <CheckSquare className="w-4 h-4" />
                                    <span>Centang Semua</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={uncheckAllVisibleDrafts}
                                    className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                                >
                                    <Square className="w-4 h-4" />
                                    <span>Batal Pilih</span>
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {draftTabs.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setDraftFilter(t.key)}
                                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${
                                    draftFilter === t.key
                                        ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                }`}
                            >
                                {t.label} ({t.count})
                            </button>
                        ))}
                    </div>

                    {filteredDrafts.length === 0 ? (
                        <p className="text-sm text-slate-500 py-3">Tidak ada item draft tersedia pada kategori ini.</p>
                    ) : (
                        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
                            {filteredDrafts.map((d) => {
                                const isChecked = checkedDraftIds.has(Number(d.id));
                                return (
                                    <label
                                        key={d.id}
                                        className="flex items-start sm:items-center justify-between gap-3 p-3.5 cursor-pointer hover:bg-slate-50 transition-colors"
                                    >
                                        <div className="flex items-start gap-3 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => toggleDraft(d)}
                                                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-[#1d4ed8] focus:ring-[#1d4ed8] shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[#1d4ed8]">
                                                    Seksi {d.section_code} · {d.creator_name}
                                                </div>
                                                <div className="text-sm font-medium text-slate-900 break-words">
                                                    {draftSummaryLabel(d)}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="font-bold text-sm text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                                            {formatRp(d.requested_amount)}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* C.1 SEKSI 01: TRADING CASH (Tanpa kolom No Pesanan / Klikkan) */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">01 Trading Cash</h2>
                            <p className="text-xs font-semibold text-[#1d4ed8] tabular-nums">
                                Subtotal: {formatRp(totals.s01)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSec01((p) => [...p, blankSec01()])}
                            className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {sec01.map((row, idx) => (
                            <div key={row._key} className="p-3.5 border border-slate-200 rounded-xl space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-slate-600">
                                        #{idx + 1} {row.source_draft_id ? '(Dari Draft Purchase)' : ''}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setSec01((p) => {
                                                const next = p.filter((_, i) => i !== idx);
                                                return next.length > 0 ? next : [blankSec01()];
                                            })
                                        }
                                        aria-label="Hapus baris"
                                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-slate-100"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Tgl Pengajuan</label>
                                        <input
                                            type="date"
                                            value={row.item_date}
                                            onChange={(e) =>
                                                setSec01((p) => p.map((r, i) => (i === idx ? { ...r, item_date: e.target.value } : r)))
                                            }
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Outlet</label>
                                        <input
                                            type="text"
                                            list="form-outlet-list"
                                            value={row.outlet_name}
                                            onChange={(e) =>
                                                setSec01((p) => p.map((r, i) => (i === idx ? { ...r, outlet_name: e.target.value } : r)))
                                            }
                                            placeholder="Nama outlet"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Produk</label>
                                        <input
                                            type="text"
                                            value={row.product_name}
                                            onChange={(e) =>
                                                setSec01((p) => p.map((r, i) => (i === idx ? { ...r, product_name: e.target.value } : r)))
                                            }
                                            placeholder="Nama produk"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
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
                                                onChange={(e) =>
                                                    setSec01((p) => p.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))
                                                }
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm tabular-nums"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Satuan</label>
                                            <input
                                                type="text"
                                                value={row.unit}
                                                onChange={(e) =>
                                                    setSec01((p) => p.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)))
                                                }
                                                placeholder="Box"
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                    </div>
                                    <div className="lg:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Penyedia</label>
                                        <input
                                            type="text"
                                            list="form-provider-list"
                                            value={row.provider_name}
                                            onChange={(e) =>
                                                setSec01((p) => p.map((r, i) => (i === idx ? { ...r, provider_name: e.target.value } : r)))
                                            }
                                            placeholder="Nama penyedia"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div className="lg:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Total Pengajuan (Rp)</label>
                                        <MoneyInput
                                            value={row.requested_amount}
                                            onChange={(v) =>
                                                setSec01((p) => p.map((r, i) => (i === idx ? { ...r, requested_amount: v } : r)))
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* C.2 SEKSI 02: PEMBAYARAN HUTANG PENYEDIA */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">02 Pembayaran Hutang Penyedia</h2>
                            <p className="text-xs font-semibold text-[#1d4ed8] tabular-nums">
                                Subtotal: {formatRp(totals.s02)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSec02((p) => [...p, blankSec02()])}
                            className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {sec02.map((row, idx) => {
                            const match = getPembandingMatch(row.provider_name);
                            return (
                                <div key={row._key} className="p-3.5 border border-slate-200 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-600">
                                            #{idx + 1} {row.source_draft_id ? '(Dari Draft Purchase)' : ''}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSec02((p) => {
                                                    const next = p.filter((_, i) => i !== idx);
                                                    return next.length > 0 ? next : [blankSec02()];
                                                })
                                            }
                                            aria-label="Hapus baris"
                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-slate-100"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Penyedia</label>
                                            <input
                                                type="text"
                                                list="form-provider-list"
                                                value={row.provider_name}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    const m = getPembandingMatch(val);
                                                    setSec02((p) =>
                                                        p.map((r, i) =>
                                                            i === idx
                                                                ? {
                                                                      ...r,
                                                                      provider_name: val,
                                                                      total_debt: m ? String(Math.round(m.total_amount)) : r.total_debt,
                                                                  }
                                                                : r
                                                        )
                                                    );
                                                }}
                                                placeholder="Nama penyedia"
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                Total Hutang {match ? `(${match.invoice_count} inv)` : '(Manual)'}
                                            </label>
                                            <MoneyInput
                                                value={match ? String(Math.round(match.total_amount)) : row.total_debt}
                                                onChange={(v) =>
                                                    setSec02((p) => p.map((r, i) => (i === idx ? { ...r, total_debt: v } : r)))
                                                }
                                                disabled={Boolean(match)}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Rencana Realisasi (Rp)</label>
                                            <MoneyInput
                                                value={row.requested_amount}
                                                onChange={(v) =>
                                                    setSec02((p) => p.map((r, i) => (i === idx ? { ...r, requested_amount: v } : r)))
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
                                            <input
                                                type="text"
                                                value={row.description}
                                                onChange={(e) =>
                                                    setSec02((p) => p.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                                                }
                                                placeholder="Keterangan"
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* C.3 SEKSI 03: PEMBAYARAN HUTANG EKSPEDISI */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">03 Pembayaran Hutang Ekspedisi</h2>
                            <p className="text-xs font-semibold text-[#1d4ed8] tabular-nums">
                                Subtotal: {formatRp(totals.s03)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSec03((p) => [...p, blankSec03()])}
                            className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {sec03.map((row, idx) => (
                            <div key={row._key} className="p-3.5 border border-slate-200 rounded-xl">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                                    <div className="sm:col-span-6">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                                            Nama Ekspedisi {row.source_draft_id ? '(Draft)' : ''}
                                        </label>
                                        <input
                                            type="text"
                                            value={row.provider_name}
                                            onChange={(e) =>
                                                setSec03((p) => p.map((r, i) => (i === idx ? { ...r, provider_name: e.target.value } : r)))
                                            }
                                            placeholder="Nama ekspedisi"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div className="sm:col-span-5">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Total Hutang (Rp)</label>
                                        <MoneyInput
                                            value={row.requested_amount}
                                            onChange={(v) =>
                                                setSec03((p) => p.map((r, i) => (i === idx ? { ...r, requested_amount: v } : r)))
                                            }
                                        />
                                    </div>
                                    <div className="sm:col-span-1 flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSec03((p) => {
                                                    const next = p.filter((_, i) => i !== idx);
                                                    return next.length > 0 ? next : [blankSec03()];
                                                })
                                            }
                                            aria-label="Hapus baris"
                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-slate-100"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* C.4 SEKSI 04: KEBUTUHAN OPERASIONAL (Grup Sub-Kategori Dinamis) */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">04 Kebutuhan Operasional</h2>
                            <p className="text-xs font-semibold text-[#1d4ed8] tabular-nums">
                                Subtotal: {formatRp(totals.s04)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                setOpGroups((p) => [
                                    ...p,
                                    { _key: uid(), name: 'KATEGORI BARU', rows: [blankSec04Row()] },
                                ])
                            }
                            className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Kategori</span>
                        </button>
                    </div>

                    <div className="space-y-4">
                        {opGroups.map((group, gIdx) => (
                            <div key={group._key} className="p-3.5 border border-slate-200 rounded-xl space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                    <input
                                        type="text"
                                        aria-label="Nama kategori operasional"
                                        value={group.name}
                                        onChange={(e) =>
                                            setOpGroups((p) =>
                                                p.map((g, i) => (i === gIdx ? { ...g, name: e.target.value } : g))
                                            )
                                        }
                                        className="flex-1 min-h-[44px] rounded-lg border-slate-300 text-sm font-bold uppercase text-slate-900"
                                    />
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpGroups((p) =>
                                                    p.map((g, i) =>
                                                        i === gIdx ? { ...g, rows: [...g.rows, blankSec04Row()] } : g
                                                    )
                                                )
                                            }
                                            className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                                        >
                                            + Item
                                        </button>
                                        {opGroups.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => setOpGroups((p) => p.filter((_, i) => i !== gIdx))}
                                                className="min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-red-800"
                                            >
                                                Hapus Grup
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    {group.rows.map((row, rIdx) => (
                                        <div key={row._key} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                                            <div className="sm:col-span-7">
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Uraian Kebutuhan</label>
                                                <input
                                                    type="text"
                                                    value={row.description}
                                                    onChange={(e) =>
                                                        setOpGroups((p) =>
                                                            p.map((g, gi) =>
                                                                gi === gIdx
                                                                    ? {
                                                                          ...g,
                                                                          rows: g.rows.map((r, ri) =>
                                                                              ri === rIdx ? { ...r, description: e.target.value } : r
                                                                          ),
                                                                      }
                                                                    : g
                                                            )
                                                        )
                                                    }
                                                    placeholder="Uraian biaya operasional"
                                                    className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                                />
                                            </div>
                                            <div className="sm:col-span-4">
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
                                                <MoneyInput
                                                    value={row.requested_amount}
                                                    onChange={(v) =>
                                                        setOpGroups((p) =>
                                                            p.map((g, gi) =>
                                                                gi === gIdx
                                                                    ? {
                                                                          ...g,
                                                                          rows: g.rows.map((r, ri) =>
                                                                              ri === rIdx ? { ...r, requested_amount: v } : r
                                                                          ),
                                                                      }
                                                                    : g
                                                            )
                                                        )
                                                    }
                                                />
                                            </div>
                                            <div className="sm:col-span-1 flex justify-end">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setOpGroups((p) =>
                                                            p.map((g, gi) => {
                                                                if (gi !== gIdx) return g;
                                                                const next = g.rows.filter((_, ri) => ri !== rIdx);
                                                                return { ...g, rows: next.length > 0 ? next : [blankSec04Row()] };
                                                            })
                                                        )
                                                    }
                                                    aria-label="Hapus item operasional"
                                                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-slate-100"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* C.5 SEKSI 05: PENGAJUAN CN */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">
                                05 Pengajuan CN (Rencana Pengeluaran Pelatihan Pengembangan)
                            </h2>
                            <p className="text-xs font-semibold text-[#1d4ed8] tabular-nums">
                                Subtotal: {formatRp(totals.s05)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSec05((p) => [...p, blankSec05()])}
                            className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {sec05.map((row, idx) => (
                            <div key={row._key} className="p-3.5 border border-slate-200 rounded-xl space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-slate-600">
                                        #{idx + 1} {row.source_draft_id ? '(Dari Draft Marketing Support)' : ''}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setSec05((p) => {
                                                const next = p.filter((_, i) => i !== idx);
                                                return next.length > 0 ? next : [blankSec05()];
                                            })
                                        }
                                        aria-label="Hapus baris CN"
                                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-slate-100"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Outlet / Tujuan CN</label>
                                        <input
                                            type="text"
                                            list="form-outlet-list"
                                            value={row.outlet_name}
                                            onChange={(e) =>
                                                setSec05((p) => p.map((r, i) => (i === idx ? { ...r, outlet_name: e.target.value } : r)))
                                            }
                                            placeholder="Nama outlet / tujuan"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai INV (Rp)</label>
                                        <MoneyInput
                                            value={row.invoice_value}
                                            onChange={(v) =>
                                                setSec05((p) => p.map((r, i) => (i === idx ? { ...r, invoice_value: v } : r)))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Bayar</label>
                                        <input
                                            type="date"
                                            value={row.item_date}
                                            onChange={(e) =>
                                                setSec05((p) => p.map((r, i) => (i === idx ? { ...r, item_date: e.target.value } : r)))
                                            }
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai CN (Rp)</label>
                                        <MoneyInput
                                            value={row.requested_amount}
                                            onChange={(v) =>
                                                setSec05((p) => p.map((r, i) => (i === idx ? { ...r, requested_amount: v } : r)))
                                            }
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">Metode Bayar</label>
                                        <select
                                            value={row.payment_method}
                                            onChange={(e) =>
                                                setSec05((p) => p.map((r, i) => (i === idx ? { ...r, payment_method: e.target.value } : r)))
                                            }
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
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
                                            onChange={(e) =>
                                                setSec05((p) => p.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                                            }
                                            placeholder="Keterangan"
                                            className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* C.6 SEKSI 06: PENGELUARAN PABRIKAN */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">06 Pengeluaran Pabrikan</h2>
                            <p className="text-xs font-semibold text-[#1d4ed8] tabular-nums">
                                Subtotal: {formatRp(totals.s06)}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSec06((p) => [...p, blankSec06()])}
                            className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Tambah Baris</span>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {sec06.map((row, idx) => {
                            const rowSum = parseNumericInput(row.dp_amount) + parseNumericInput(row.settlement_amount);
                            return (
                                <div key={row._key} className="p-3.5 border border-slate-200 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                            #{idx + 1} · Total: {formatRp(rowSum)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSec06((p) => {
                                                    const next = p.filter((_, i) => i !== idx);
                                                    return next.length > 0 ? next : [blankSec06()];
                                                })
                                            }
                                            aria-label="Hapus baris pabrikan"
                                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-red-800 hover:bg-slate-100"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Penyedia</label>
                                            <input
                                                type="text"
                                                list="form-provider-list"
                                                value={row.provider_name}
                                                onChange={(e) =>
                                                    setSec06((p) => p.map((r, i) => (i === idx ? { ...r, provider_name: e.target.value } : r)))
                                                }
                                                placeholder="Nama penyedia / pabrikan"
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">DP (Rp)</label>
                                            <MoneyInput
                                                value={row.dp_amount}
                                                onChange={(v) =>
                                                    setSec06((p) => p.map((r, i) => (i === idx ? { ...r, dp_amount: v } : r)))
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Pelunasan (Rp)</label>
                                            <MoneyInput
                                                value={row.settlement_amount}
                                                onChange={(v) =>
                                                    setSec06((p) => p.map((r, i) => (i === idx ? { ...r, settlement_amount: v } : r)))
                                                }
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
                                            <input
                                                type="text"
                                                value={row.description}
                                                onChange={(e) =>
                                                    setSec06((p) => p.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                                                }
                                                placeholder="Keterangan"
                                                className="w-full min-h-[44px] rounded-lg border-slate-300 text-sm"
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* D. REKAPITULASI OTOMATIS */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                    <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-200">
                        Rekapitulasi Anggaran
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                        {[
                            { label: '01 Trading Cash', val: totals.s01 },
                            { label: '02 Hutang Penyedia', val: totals.s02 },
                            { label: '03 Hutang Ekspedisi', val: totals.s03 },
                            { label: '04 Kebutuhan Operasional', val: totals.s04 },
                            { label: '05 Pengajuan CN', val: totals.s05 },
                            { label: '06 Pengeluaran Pabrikan', val: totals.s06 },
                        ].map((s) => (
                            <div
                                key={s.label}
                                className="flex items-center justify-between gap-2 p-3 border border-slate-200 rounded-lg"
                            >
                                <span className="text-slate-600 font-medium">{s.label}</span>
                                <span className="font-bold text-slate-900 tabular-nums">{formatRp(s.val)}</span>
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                        <div className="p-4 border border-slate-200 rounded-xl">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Saldo Saat Ini</p>
                            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">{formatRp(totals.saldo)}</p>
                        </div>
                        <div className="p-4 border border-slate-200 rounded-xl">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Grand Total Kebutuhan Anggaran
                            </p>
                            <p className="mt-1 text-xl font-bold text-[#1d4ed8] tabular-nums">{formatRp(totals.grand)}</p>
                        </div>
                        <div className="p-4 border border-slate-200 rounded-xl">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    Update Saldo
                                </p>
                                <span
                                    className={`px-2 py-0.5 text-xs font-bold rounded border ${
                                        totals.remaining >= 0
                                            ? 'border-emerald-700 text-emerald-800 bg-white'
                                            : 'border-red-700 text-red-800 bg-white'
                                    }`}
                                >
                                    {totals.remaining >= 0 ? 'Cukup' : 'Defisit'}
                                </span>
                            </div>
                            <p
                                className={`mt-1 text-xl font-bold tabular-nums ${
                                    totals.remaining >= 0 ? 'text-emerald-800' : 'text-red-800'
                                }`}
                            >
                                {formatRp(totals.remaining)}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-slate-200">
                        <Link
                            href={route('direksi.pengajuan.index')}
                            className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700"
                        >
                            Batal
                        </Link>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="min-h-[44px] px-6 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold disabled:opacity-60"
                        >
                            {submitting
                                ? 'Menyimpan...'
                                : isEdit
                                    ? 'Simpan Perubahan'
                                    : 'Kirim Pengajuan ke Direksi'}
                        </button>
                    </div>
                </section>
            </form>
        </AuthenticatedLayout>
    );
}

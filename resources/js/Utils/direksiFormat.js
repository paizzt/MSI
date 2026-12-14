export const DEFAULT_OPERATIONAL_GROUPS = [
    'PEMELIHARAAN KENDARAAN DAN ASET',
    'LEGAL DAN PROFESIONAL',
];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const createTradingCashRow = (defaultDate = '') => ({
    tanggal_pengajuan: defaultDate,
    nama_outlet: '',
    nama_produk: '',
    qty: '',
    satuan: '',
    penyedia: '',
    total_pengajuan: '',
});

export const createSupplierDebtRow = () => ({
    nama_penyedia: '',
    total_hutang: '',
    rencana_realisasi: '',
    keterangan: '',
});

export const createExpeditionDebtRow = () => ({
    nama_ekspedisi: '',
    total_hutang: '',
});

export const createOperationalRow = () => ({
    keterangan: '',
    nominal: '',
    keterangan_tambahan: '',
});

export const createOperationalGroup = (title = '', withEmptyRow = true) => ({
    title,
    items: withEmptyRow ? [createOperationalRow()] : [],
});

export const createCnRow = (defaultDate = '') => ({
    nama_tujuan: '',
    nilai_inv: '',
    tanggal_bayar: defaultDate,
    nilai_cn: '',
    metode_bayar: 'TF',
    keterangan: '',
});

export const createPabrikanRow = () => ({
    penyedia: '',
    dp: '',
    pelunasan: '',
    keterangan: '',
});

export const sanitizeDecimalInput = (raw, allowDecimal = true) => {
    const str = String(raw ?? '');
    if (!allowDecimal) {
        return str.replace(/[^0-9]/g, '');
    }
    const cleaned = str.replace(/[^0-9,]/g, '');
    const commaIdx = cleaned.indexOf(',');
    if (commaIdx === -1) {
        return cleaned;
    }
    const intPart = cleaned.slice(0, commaIdx);
    const decPart = cleaned
        .slice(commaIdx + 1)
        .replace(/,/g, '')
        .slice(0, 2);
    return `${intPart},${decPart}`;
};

export const formatDigitsId = (raw, allowDecimal = true) => {
    const sanitized = sanitizeDecimalInput(raw, allowDecimal);
    if (!sanitized) return '';
    const hasComma = allowDecimal && sanitized.includes(',');
    const [rawInt, rawDec = ''] = sanitized.split(',');
    const trimmedInt = rawInt.replace(/^0+(?=\d)/, '');
    const displayInt = trimmedInt ? trimmedInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : hasComma ? '0' : '';
    return hasComma ? `${displayInt},${rawDec}` : displayInt;
};

export const toInitialDecimalField = (raw) => {
    const num = round2(toNumber(raw));
    if (num <= 0) return '';
    const hasFraction = num - Math.floor(num) > 0.0001;
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: hasFraction ? 2 : 0,
        maximumFractionDigits: hasFraction ? 2 : 0,
    }).format(num);
};

export const toNumber = (value) => {
    if (value === null || value === undefined || value === '') {
        return 0;
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0;
    }
    const str = String(value).trim();
    if (/^\d+(\.\d{1,2})?$/.test(str)) {
        return parseFloat(str) || 0;
    }
    const cleaned = str.replace(/[^0-9,]/g, '');
    const [intPart, decPart] = cleaned.split(',');
    const normalized = `${intPart || '0'}${decPart !== undefined ? `.${decPart.slice(0, 2)}` : ''}`;
    return parseFloat(normalized) || 0;
};

export const formatRupiah = (value) => {
    const raw = Number(value) || 0;
    const rounded = round2(raw);
    const abs = Math.abs(rounded);
    const hasFraction = abs - Math.floor(abs) > 0.0001;
    const prefix = rounded < 0 ? '-Rp ' : 'Rp ';
    return (
        prefix +
        new Intl.NumberFormat('id-ID', {
            minimumFractionDigits: hasFraction ? 2 : 0,
            maximumFractionDigits: hasFraction ? 2 : 0,
        }).format(abs)
    );
};

export const formatQty = (value) => {
    const num = Number(value) || 0;
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(num);
};

export const itemIsApproved = (row, recordStatus = 'pending') => {
    if (row && Object.prototype.hasOwnProperty.call(row, 'approved')) {
        return Boolean(row.approved);
    }
    return recordStatus === 'approved';
};

export const itemSubmittedAmount = (section, row) => {
    if (!row || typeof row !== 'object') return 0;
    switch (section) {
        case 'trading_cash':
            return Math.max(0, round2(toNumber(row.total_pengajuan)));
        case 'supplier_debt':
            return Math.max(0, round2(toNumber(row.rencana_realisasi)));
        case 'expedition_debt':
            return Math.max(0, round2(toNumber(row.total_hutang)));
        case 'operational':
            return Math.max(0, round2(toNumber(row.nominal)));
        case 'cn':
            return Math.max(0, round2(toNumber(row.nilai_cn)));
        case 'pabrikan':
            return Math.max(0, round2(toNumber(row.dp) + toNumber(row.pelunasan)));
        default:
            return 0;
    }
};

export const itemApprovedAmount = (section, row, recordStatus = 'pending') => {
    if (!itemIsApproved(row, recordStatus)) {
        return 0;
    }
    const submitted = itemSubmittedAmount(section, row);
    if (
        row &&
        Object.prototype.hasOwnProperty.call(row, 'approved_amount') &&
        row.approved_amount !== null &&
        row.approved_amount !== ''
    ) {
        return Math.max(0, round2(toNumber(row.approved_amount)));
    }
    return submitted;
};

export const itemApprovalState = (section, row, recordStatus = 'pending') => {
    if (!itemIsApproved(row, recordStatus)) {
        return 'none';
    }
    const submitted = itemSubmittedAmount(section, row);
    const approved = itemApprovedAmount(section, row, recordStatus);
    if (submitted <= 0.0001) {
        return approved > 0.0001 ? 'partial' : 'full';
    }
    if (approved <= 0.0001) {
        return 'none';
    }
    if (Math.abs(approved - submitted) > 0.009) {
        return 'partial';
    }
    return 'full';
};

export const normalizeVendorName = (name = '') => {
    let s = String(name || '')
        .toLowerCase()
        .replace(/[.,\-_/()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    let prev = '';
    while (s !== prev) {
        prev = s;
        s = s.replace(/^(pt|cv|ud|rsud|rsup|rs|klinik|apotek|toko|fa)\s+/, '').trim();
    }
    return s;
};

export const matchComparisonRows = (rows = [], targetName = '') => {
    const target = normalizeVendorName(targetName);
    if (!target || !Array.isArray(rows) || rows.length === 0) {
        return [];
    }
    return rows.filter((row) => {
        const candidate = normalizeVendorName(row?.nama_penyedia || '');
        if (!candidate) return false;
        if (candidate === target) return true;
        if (target.length >= 4 && candidate.length >= 4) {
            return candidate.includes(target) || target.includes(candidate);
        }
        return false;
    });
};

export const sumComparisonRows = (rows = [], field = 'nilai') => {
    if (!Array.isArray(rows) || rows.length === 0) {
        return 0;
    }
    return round2(rows.reduce((sum, row) => sum + Math.max(0, round2(toNumber(row?.[field]))), 0));
};

export const resolveSupplierDebtFromComparisons = (row, hutangComparisons = []) => {
    const matched = matchComparisonRows(hutangComparisons, row?.nama_penyedia || '');
    if (matched.length > 0) {
        return {
            matched,
            count: matched.length,
            totalHutang: sumComparisonRows(matched, 'nilai'),
            fromComparison: true,
        };
    }
    return {
        matched: [],
        count: 0,
        totalHutang: Math.max(0, round2(toNumber(row?.total_hutang))),
        fromComparison: false,
    };
};

export const computeDireksiTotals = ({
    tradingCashItems = [],
    supplierDebtItems = [],
    expeditionDebtItems = [],
    operationalGroups = [],
    cnItems = [],
    pabrikanItems = [],
    currentBalance = 0,
}) => {
    const totalTradingCash = round2(
        tradingCashItems.reduce((sum, r) => sum + toNumber(r.total_pengajuan), 0)
    );
    const totalSupplierDebt = round2(
        supplierDebtItems.reduce((sum, r) => sum + toNumber(r.total_hutang), 0)
    );
    const totalSupplierRealization = round2(
        supplierDebtItems.reduce((sum, r) => sum + toNumber(r.rencana_realisasi), 0)
    );
    const totalExpeditionDebt = round2(
        expeditionDebtItems.reduce((sum, r) => sum + toNumber(r.total_hutang), 0)
    );
    const totalOperational = round2(
        operationalGroups.reduce(
            (gSum, group) => gSum + (group.items || []).reduce((sum, r) => sum + toNumber(r.nominal), 0),
            0
        )
    );
    const totalCnInvoice = round2(cnItems.reduce((sum, r) => sum + toNumber(r.nilai_inv), 0));
    const totalCn = round2(cnItems.reduce((sum, r) => sum + toNumber(r.nilai_cn), 0));
    const totalPabrikanDp = round2(pabrikanItems.reduce((sum, r) => sum + toNumber(r.dp), 0));
    const totalPabrikanPelunasan = round2(
        pabrikanItems.reduce((sum, r) => sum + toNumber(r.pelunasan), 0)
    );
    const totalPabrikan = round2(totalPabrikanDp + totalPabrikanPelunasan);
    const balance = round2(toNumber(currentBalance));
    const grandTotal = round2(
        totalTradingCash +
            totalSupplierRealization +
            totalExpeditionDebt +
            totalOperational +
            totalCn +
            totalPabrikan
    );
    const remainingBalance = round2(balance - grandTotal);

    return {
        totalTradingCash,
        totalSupplierDebt,
        totalSupplierRealization,
        totalExpeditionDebt,
        totalOperational,
        totalCnInvoice,
        totalCn,
        totalPabrikanDp,
        totalPabrikanPelunasan,
        totalPabrikan,
        currentBalance: balance,
        grandTotal,
        remainingBalance,
    };
};

export const computeDireksiRecordMetrics = (record) => {
    const recordStatus = String(record?.status || 'pending');
    const tcRows = Array.isArray(record?.trading_cash_items) ? record.trading_cash_items : [];
    const sdRows = Array.isArray(record?.supplier_debt_items) ? record.supplier_debt_items : [];
    const edRows = Array.isArray(record?.expedition_debt_items) ? record.expedition_debt_items : [];
    const opGroups = Array.isArray(record?.operational_groups) ? record.operational_groups : [];
    const cnRows = Array.isArray(record?.cn_items) ? record.cn_items : [];
    const pabRows = Array.isArray(record?.pabrikan_items) ? record.pabrikan_items : [];

    let tcFull = 0;
    let tcPartial = 0;
    let tcSubmittedAmt = 0;
    let tcApprovedAmt = 0;
    tcRows.forEach((row) => {
        const amt = itemSubmittedAmount('trading_cash', row);
        const state = itemApprovalState('trading_cash', row, recordStatus);
        tcSubmittedAmt += amt;
        if (state !== 'none') {
            tcApprovedAmt += itemApprovedAmount('trading_cash', row, recordStatus);
            if (state === 'full') tcFull += 1;
            else tcPartial += 1;
        }
    });
    const tcApproved = tcFull + tcPartial;

    let sdFull = 0;
    let sdPartial = 0;
    let sdSubmittedDebt = 0;
    let sdApprovedDebt = 0;
    let sdSubmittedReal = 0;
    let sdApprovedReal = 0;
    sdRows.forEach((row) => {
        const debt = Math.max(0, round2(toNumber(row?.total_hutang)));
        const real = itemSubmittedAmount('supplier_debt', row);
        const state = itemApprovalState('supplier_debt', row, recordStatus);
        sdSubmittedDebt += debt;
        sdSubmittedReal += real;
        if (state !== 'none') {
            sdApprovedDebt += debt;
            sdApprovedReal += itemApprovedAmount('supplier_debt', row, recordStatus);
            if (state === 'full') sdFull += 1;
            else sdPartial += 1;
        }
    });
    const sdApproved = sdFull + sdPartial;

    let edFull = 0;
    let edPartial = 0;
    let edSubmittedAmt = 0;
    let edApprovedAmt = 0;
    edRows.forEach((row) => {
        const amt = itemSubmittedAmount('expedition_debt', row);
        const state = itemApprovalState('expedition_debt', row, recordStatus);
        edSubmittedAmt += amt;
        if (state !== 'none') {
            edApprovedAmt += itemApprovedAmount('expedition_debt', row, recordStatus);
            if (state === 'full') edFull += 1;
            else edPartial += 1;
        }
    });
    const edApproved = edFull + edPartial;

    let opTotal = 0;
    let opFull = 0;
    let opPartial = 0;
    let opSubmittedAmt = 0;
    let opApprovedAmt = 0;
    opGroups.forEach((group) => {
        (group?.items || []).forEach((row) => {
            opTotal += 1;
            const amt = itemSubmittedAmount('operational', row);
            const state = itemApprovalState('operational', row, recordStatus);
            opSubmittedAmt += amt;
            if (state !== 'none') {
                opApprovedAmt += itemApprovedAmount('operational', row, recordStatus);
                if (state === 'full') opFull += 1;
                else opPartial += 1;
            }
        });
    });
    const opApproved = opFull + opPartial;

    let cnFull = 0;
    let cnPartial = 0;
    let cnSubmittedInv = 0;
    let cnApprovedInv = 0;
    let cnSubmittedAmt = 0;
    let cnApprovedAmt = 0;
    cnRows.forEach((row) => {
        const inv = Math.max(0, round2(toNumber(row?.nilai_inv)));
        const cn = itemSubmittedAmount('cn', row);
        const state = itemApprovalState('cn', row, recordStatus);
        cnSubmittedInv += inv;
        cnSubmittedAmt += cn;
        if (state !== 'none') {
            cnApprovedInv += inv;
            cnApprovedAmt += itemApprovedAmount('cn', row, recordStatus);
            if (state === 'full') cnFull += 1;
            else cnPartial += 1;
        }
    });
    const cnApproved = cnFull + cnPartial;

    let pabFull = 0;
    let pabPartial = 0;
    let pabSubmittedDp = 0;
    let pabApprovedDp = 0;
    let pabSubmittedPel = 0;
    let pabApprovedPel = 0;
    pabRows.forEach((row) => {
        const dp = Math.max(0, round2(toNumber(row?.dp)));
        const pel = Math.max(0, round2(toNumber(row?.pelunasan)));
        const state = itemApprovalState('pabrikan', row, recordStatus);
        pabSubmittedDp += dp;
        pabSubmittedPel += pel;
        if (state !== 'none') {
            const appAmt = itemApprovedAmount('pabrikan', row, recordStatus);
            const appDp = pel <= 0.0001 ? appAmt : Math.min(dp, appAmt);
            const appPel = pel <= 0.0001 ? 0 : round2(Math.max(0, appAmt - appDp));
            pabApprovedDp += appDp;
            pabApprovedPel += appPel;
            if (state === 'full') pabFull += 1;
            else pabPartial += 1;
        }
    });
    const pabApproved = pabFull + pabPartial;

    tcSubmittedAmt = round2(tcSubmittedAmt);
    tcApprovedAmt = round2(tcApprovedAmt);
    sdSubmittedDebt = round2(sdSubmittedDebt);
    sdApprovedDebt = round2(sdApprovedDebt);
    sdSubmittedReal = round2(sdSubmittedReal);
    sdApprovedReal = round2(sdApprovedReal);
    edSubmittedAmt = round2(edSubmittedAmt);
    edApprovedAmt = round2(edApprovedAmt);
    opSubmittedAmt = round2(opSubmittedAmt);
    opApprovedAmt = round2(opApprovedAmt);
    cnSubmittedInv = round2(cnSubmittedInv);
    cnApprovedInv = round2(cnApprovedInv);
    cnSubmittedAmt = round2(cnSubmittedAmt);
    cnApprovedAmt = round2(cnApprovedAmt);
    pabSubmittedDp = round2(pabSubmittedDp);
    pabApprovedDp = round2(pabApprovedDp);
    pabSubmittedPel = round2(pabSubmittedPel);
    pabApprovedPel = round2(pabApprovedPel);
    const pabSubmittedAmt = round2(pabSubmittedDp + pabSubmittedPel);
    const pabApprovedAmt = round2(pabApprovedDp + pabApprovedPel);

    const totalItems =
        tcRows.length + sdRows.length + edRows.length + opTotal + cnRows.length + pabRows.length;
    const fullItems = tcFull + sdFull + edFull + opFull + cnFull + pabFull;
    const partialItems = tcPartial + sdPartial + edPartial + opPartial + cnPartial + pabPartial;
    const approvedItems = fullItems + partialItems;

    const submittedGrand = round2(
        tcSubmittedAmt +
            sdSubmittedReal +
            edSubmittedAmt +
            opSubmittedAmt +
            cnSubmittedAmt +
            pabSubmittedAmt
    );
    const approvedGrand = round2(
        tcApprovedAmt +
            sdApprovedReal +
            edApprovedAmt +
            opApprovedAmt +
            cnApprovedAmt +
            pabApprovedAmt
    );
    const balance = round2(toNumber(record?.current_balance));

    let derivedStatus = 'pending';
    if (totalItems > 0 && fullItems === totalItems) {
        derivedStatus = 'approved';
    } else if (approvedItems > 0) {
        derivedStatus = 'partial';
    }

    return {
        total_items: totalItems,
        approved_items: approvedItems,
        full_items: fullItems,
        partial_items: partialItems,
        sections: {
            trading_cash: {
                total: tcRows.length,
                approved: tcApproved,
                full: tcFull,
                partial: tcPartial,
                submitted_amount: tcSubmittedAmt,
                approved_amount: tcApprovedAmt,
            },
            supplier_debt: {
                total: sdRows.length,
                approved: sdApproved,
                full: sdFull,
                partial: sdPartial,
                submitted_debt: sdSubmittedDebt,
                approved_debt: sdApprovedDebt,
                submitted_amount: sdSubmittedReal,
                approved_amount: sdApprovedReal,
            },
            expedition_debt: {
                total: edRows.length,
                approved: edApproved,
                full: edFull,
                partial: edPartial,
                submitted_amount: edSubmittedAmt,
                approved_amount: edApprovedAmt,
            },
            operational: {
                total: opTotal,
                approved: opApproved,
                full: opFull,
                partial: opPartial,
                submitted_amount: opSubmittedAmt,
                approved_amount: opApprovedAmt,
            },
            cn: {
                total: cnRows.length,
                approved: cnApproved,
                full: cnFull,
                partial: cnPartial,
                submitted_invoice: cnSubmittedInv,
                approved_invoice: cnApprovedInv,
                submitted_amount: cnSubmittedAmt,
                approved_amount: cnApprovedAmt,
            },
            pabrikan: {
                total: pabRows.length,
                approved: pabApproved,
                full: pabFull,
                partial: pabPartial,
                submitted_dp: pabSubmittedDp,
                approved_dp: pabApprovedDp,
                submitted_pelunasan: pabSubmittedPel,
                approved_pelunasan: pabApprovedPel,
                submitted_amount: pabSubmittedAmt,
                approved_amount: pabApprovedAmt,
            },
        },
        submitted_grand_total: submittedGrand,
        approved_grand_total: approvedGrand,
        current_balance: balance,
        submitted_remaining_balance: round2(balance - submittedGrand),
        approved_remaining_balance: round2(balance - approvedGrand),
        derived_status: derivedStatus,
    };
};

export const getDireksiStatusMeta = (status) => {
    switch (status) {
        case 'approved':
            return { label: 'Approve', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
        case 'partial':
            return { label: 'Sebagian', badgeClass: 'bg-msi-blue-600 text-white', dotClass: 'bg-msi-blue-600' };
        case 'pending':
        default:
            return { label: 'Belum', badgeClass: 'bg-amber-700 text-white', dotClass: 'bg-amber-700' };
    }
};

export const getDireksiSectionCounts = (record) => {
    const metrics = computeDireksiRecordMetrics(record);
    return [
        {
            code: '01',
            name: 'Trading Cash',
            count: metrics.sections.trading_cash.total,
            approved: metrics.sections.trading_cash.approved,
        },
        {
            code: '02',
            name: 'Hutang Penyedia',
            count: metrics.sections.supplier_debt.total,
            approved: metrics.sections.supplier_debt.approved,
        },
        {
            code: '03',
            name: 'Ekspedisi',
            count: metrics.sections.expedition_debt.total,
            approved: metrics.sections.expedition_debt.approved,
        },
        {
            code: '04',
            name: 'Operasional',
            count: metrics.sections.operational.total,
            approved: metrics.sections.operational.approved,
        },
        {
            code: '05',
            name: 'Pengajuan CN',
            count: metrics.sections.cn.total,
            approved: metrics.sections.cn.approved,
        },
        {
            code: '06',
            name: 'Pabrikan',
            count: metrics.sections.pabrikan.total,
            approved: metrics.sections.pabrikan.approved,
        },
    ];
};

export const getLogActionMeta = (action) => {
    switch (action) {
        case 'item_approved':
        case 'all_approved':
        case 'approved':
            return { label: 'Di-approve', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
        case 'item_partial':
            return { label: 'Approve Sebagian', badgeClass: 'bg-msi-blue-600 text-white', dotClass: 'bg-msi-blue-600' };
        case 'item_unapproved':
        case 'all_unapproved':
            return { label: 'Batal Approve', badgeClass: 'bg-slate-700 text-white', dotClass: 'bg-slate-600' };
        case 'notes_updated':
            return { label: 'Keterangan', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
        case 'updated':
            return { label: 'Diperbarui', badgeClass: 'bg-slate-700 text-white', dotClass: 'bg-slate-600' };
        case 'submitted':
        default:
            return { label: 'Diajukan', badgeClass: 'bg-blue-600 text-white', dotClass: 'bg-blue-600' };
    }
};

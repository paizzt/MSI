import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Fragment, useState, useMemo, useEffect } from 'react';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CurrencyInput from '@/Components/CurrencyInput';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import Swal from 'sweetalert2';
import axios from 'axios';
import {
    Download,
    Plus,
    Search,
    Edit,
    Trash2,
    Eye,
    X,
    ChevronDown,
    Settings,
    RefreshCw,
    CalendarCheck,
} from 'lucide-react';

const getLocalTodayDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const MONTHS = [
    { value: 1, label: 'Januari' },
    { value: 2, label: 'Februari' },
    { value: 3, label: 'Maret' },
    { value: 4, label: 'April' },
    { value: 5, label: 'Mei' },
    { value: 6, label: 'Juni' },
    { value: 7, label: 'Juli' },
    { value: 8, label: 'Agustus' },
    { value: 9, label: 'September' },
    { value: 10, label: 'Oktober' },
    { value: 11, label: 'November' },
    { value: 12, label: 'Desember' },
];

const getStatusMeta = (status) => {
    if (status === 'paid') {
        return { label: 'Dibayar', dot: 'bg-emerald-600', text: 'text-emerald-700' };
    }
    if (status === 'published') {
        return { label: 'Publik', dot: 'bg-blue-600', text: 'text-blue-700' };
    }
    return { label: 'Draft', dot: 'bg-gray-400', text: 'text-gray-600' };
};

const resolveBpjsBase = (gajiPokok, umk) => {
    const gp = parseFloat(gajiPokok) || 0;
    const u = parseFloat(umk) || 0;
    if (gp <= 0) return 0;
    if (u > 0 && gp < u) return u;
    return gp;
};

const getJamLembur = (p) => {
    const direct = Number(p?.jumlah_jam_lembur || 0);
    if (direct > 0) return direct;
    return (
        Number(p?.jumlah_lembur_weekday_pertama || 0) +
        Number(p?.jumlah_jam_lembur_weekday_berikutnya || 0) +
        Number(p?.jumlah_jam_lembur_sabtu || 0)
    );
};

const getLateAndAbsen = (p) => {
    const rawLate = Number(p?.potongan_keterlambatan || 0);
    const rawAbsen = Number(p?.potongan_absen || 0);
    const jmlTerlambat = Number(p?.jumlah_terlambat || 0);
    if (rawLate <= 0 && jmlTerlambat > 0 && rawAbsen > 0) {
        return { potonganKeterlambatan: rawAbsen, potonganAbsen: 0 };
    }
    return { potonganKeterlambatan: rawLate, potonganAbsen: rawAbsen };
};

const getCompanyBpjsParts = (p) => {
    const jkn = Number(p?.tunjangan_jkn || 0);
    const jkk = Number(p?.tunjangan_jkk || 0);
    const jkm = Number(p?.tunjangan_jkm || 0);
    const jht = Number(p?.tunjangan_jht || 0);
    return {
        hasDetail: jkn + jkk + jkm + jht > 0,
        jkn,
        jkk,
        jkm,
        jht,
        jknPct: p?.tunjangan_jkn_persen ?? 5,
        jkkPct: p?.tunjangan_jkk_persen ?? 0.24,
        jkmPct: p?.tunjangan_jkm_persen ?? 0.3,
        jhtPct: p?.tunjangan_jht_persen ?? 5.7,
    };
};

export default function Index({
    auth,
    payrolls = [],
    summary = {},
    users = [],
    companies = [],
    divisions = [],
    payrollSettings = {},
    filters = {},
}) {
    const [month, setMonth] = useState(Number(filters.month) || new Date().getMonth() + 1);
    const [year, setYear] = useState(Number(filters.year) || new Date().getFullYear());
    const [companyId, setCompanyId] = useState(filters.company_id || '');
    const [divisionId, setDivisionId] = useState(filters.division_id || '');
    const [search, setSearch] = useState(filters.search || '');

    const defaultRates = {
        tarif_potongan_terlambat: Number(payrollSettings?.tarif_potongan_terlambat ?? 20000),
        tarif_lembur_weekday_pertama: Number(payrollSettings?.tarif_lembur_weekday_pertama ?? 30000),
        tarif_lembur_weekday_berikutnya: Number(payrollSettings?.tarif_lembur_weekday_berikutnya ?? 20000),
        tarif_lembur_sabtu: Number(payrollSettings?.tarif_lembur_sabtu ?? 20000),
        umk: Number(payrollSettings?.umk ?? 0),
        jam_mulai_lembur_weekday: payrollSettings?.jam_mulai_lembur_weekday || '20:00',
        jam_mulai_lembur_sabtu: payrollSettings?.jam_mulai_lembur_sabtu || '14:00',
    };

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(20);

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [editingPayroll, setEditingPayroll] = useState(null);
    const [previewPayroll, setPreviewPayroll] = useState(null);
    const [expandedId, setExpandedId] = useState(null);
    const [userAttendance, setUserAttendance] = useState(null);
    const [loadingAttendance, setLoadingAttendance] = useState(false);

    useEffect(() => {
        setCurrentPage(1);
    }, [month, year, companyId, divisionId, search]);

    const settingsForm = useForm({
        tarif_potongan_terlambat: defaultRates.tarif_potongan_terlambat,
        tarif_lembur_weekday_pertama: defaultRates.tarif_lembur_weekday_pertama,
        tarif_lembur_weekday_berikutnya: defaultRates.tarif_lembur_weekday_berikutnya,
        tarif_lembur_sabtu: defaultRates.tarif_lembur_sabtu,
        umk: defaultRates.umk,
        month: month,
        year: year,
        sync_existing: true,
    });

    const { data, setData, post, transform, processing, errors, clearErrors } = useForm({
        user_id: '',
        period_month: month,
        period_year: year,
        payment_date: getLocalTodayDate(),
        status: 'published',
        notes: '',

        gaji_pokok: '',
        umk: defaultRates.umk,
        operasional: '',
        tunjangan_jabatan: '',
        thr: '',
        lembur: '',

        jumlah_terlambat: 0,
        tarif_potongan_terlambat: defaultRates.tarif_potongan_terlambat,
        potongan_keterlambatan: '',
        jumlah_jam_lembur: 0,
        jumlah_lembur_weekday_pertama: 0,
        tarif_lembur_weekday_pertama: defaultRates.tarif_lembur_weekday_pertama,
        jumlah_jam_lembur_weekday_berikutnya: 0,
        tarif_lembur_weekday_berikutnya: defaultRates.tarif_lembur_weekday_berikutnya,
        jumlah_jam_lembur_sabtu: 0,
        tarif_lembur_sabtu: defaultRates.tarif_lembur_sabtu,

        tanpa_potongan_bpjs: false,
        bpjs_kesehatan_persen: '1.0',
        bpjs_kesehatan: '',
        bpjs_ketenagakerjaan_persen: '2.0',
        bpjs_ketenagakerjaan: '',
        potongan_pinjaman: '',
        pajak: '',
        piutang: '',
        potongan_absen: '',
        potongan_lainnya: '',

        tunjangan_jkn_persen: '5.0',
        tunjangan_jkn: '',
        tunjangan_jkk_persen: '0.24',
        tunjangan_jkk: '',
        tunjangan_jkm_persen: '0.30',
        tunjangan_jkm: '',
        tunjangan_jht_persen: '5.70',
        tunjangan_jht: '',
    });

    const formatRp = (val) => {
        if (!val || isNaN(val)) return 'Rp 0';
        return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(val))}`;
    };

    const recalculateBpjsFromGaji = (prev, gajiPokokVal, nextTanpaBpjs = prev.tanpa_potongan_bpjs) => {
        const umkVal = parseFloat(prev.umk) || defaultRates.umk || 0;
        const bpjsBase = resolveBpjsBase(gajiPokokVal, umkVal);
        const kesPct = nextTanpaBpjs ? 0 : (parseFloat(prev.bpjs_kesehatan_persen) || 1.0);
        const tkPct = nextTanpaBpjs ? 0 : (parseFloat(prev.bpjs_ketenagakerjaan_persen) || 2.0);
        const jknPct = parseFloat(prev.tunjangan_jkn_persen) || 5.0;
        const jkkPct = parseFloat(prev.tunjangan_jkk_persen) || 0.24;
        const jkmPct = parseFloat(prev.tunjangan_jkm_persen) || 0.30;
        const jhtPct = parseFloat(prev.tunjangan_jht_persen) || 5.70;

        return {
            bpjs_kesehatan: nextTanpaBpjs ? 0 : (bpjsBase > 0 ? Math.round((bpjsBase * kesPct) / 100) : ''),
            bpjs_ketenagakerjaan: nextTanpaBpjs ? 0 : (bpjsBase > 0 ? Math.round((bpjsBase * tkPct) / 100) : ''),
            tunjangan_jkn: bpjsBase > 0 ? Math.round((bpjsBase * jknPct) / 100) : '',
            tunjangan_jkk: bpjsBase > 0 ? Math.round((bpjsBase * jkkPct) / 100) : '',
            tunjangan_jkm: bpjsBase > 0 ? Math.round((bpjsBase * jkmPct) / 100) : '',
            tunjangan_jht: bpjsBase > 0 ? Math.round((bpjsBase * jhtPct) / 100) : '',
        };
    };

    const handleGajiPokokChange = (val) => {
        setData((prev) => ({
            ...prev,
            gaji_pokok: val,
            ...recalculateBpjsFromGaji(prev, val),
        }));
    };

    const updateOvertimeAndLateFields = (updates) => {
        setData((prev) => {
            const next = { ...prev, ...updates };
            const jmlTerlambat = Math.max(0, parseInt(next.jumlah_terlambat, 10) || 0);
            const tarifTerlambat = Math.max(0, parseFloat(next.tarif_potongan_terlambat) || 0);
            const potTerlambat = Math.round(jmlTerlambat * tarifTerlambat);

            const jmlWk1 = Math.max(0, parseInt(next.jumlah_lembur_weekday_pertama, 10) || 0);
            const tarifWk1 = Math.max(0, parseFloat(next.tarif_lembur_weekday_pertama) || 0);
            const jmlWkNext = Math.max(0, parseInt(next.jumlah_jam_lembur_weekday_berikutnya, 10) || 0);
            const tarifWkNext = Math.max(0, parseFloat(next.tarif_lembur_weekday_berikutnya) || 0);
            const jmlSabtu = Math.max(0, parseInt(next.jumlah_jam_lembur_sabtu, 10) || 0);
            const tarifSabtu = Math.max(0, parseFloat(next.tarif_lembur_sabtu) || 0);

            const totalJamLembur = jmlWk1 + jmlWkNext + jmlSabtu;
            const totalLembur = Math.round((jmlWk1 * tarifWk1) + (jmlWkNext * tarifWkNext) + (jmlSabtu * tarifSabtu));

            return {
                ...next,
                potongan_keterlambatan: potTerlambat,
                jumlah_jam_lembur: totalJamLembur,
                lembur: totalLembur,
            };
        });
    };

    const applyFilter = (newMonth = month, newYear = year, newCompany = companyId, newDivision = divisionId, newSearch = search) => {
        router.get(route('salaries.index'), {
            month: newMonth,
            year: newYear,
            company_id: newCompany,
            division_id: newDivision,
            search: newSearch,
        }, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const computedTotals = useMemo(() => {
        const gajiPokok = parseFloat(data.gaji_pokok) || 0;
        const umkVal = parseFloat(data.umk) || 0;
        const bpjsBase = resolveBpjsBase(gajiPokok, umkVal);
        const usingUmk = umkVal > 0 && gajiPokok > 0 && gajiPokok < umkVal;

        const operasional = parseFloat(data.operasional) || 0;
        const tunjanganJabatan = parseFloat(data.tunjangan_jabatan) || 0;
        const thr = parseFloat(data.thr) || 0;
        const lembur = parseFloat(data.lembur) || 0;

        // Tunjangan JKN/JKK/JKM/JHT adalah tanggungan perusahaan dan tidak mempengaruhi gaji pokok / THP
        const totalPenerimaan = gajiPokok + operasional + tunjanganJabatan + thr + lembur;

        const kesPercent = parseFloat(data.bpjs_kesehatan_persen) || 0;
        const tkPercent = parseFloat(data.bpjs_ketenagakerjaan_persen) || 0;
        const jknPercent = parseFloat(data.tunjangan_jkn_persen) || 0;
        const jkkPercent = parseFloat(data.tunjangan_jkk_persen) || 0;
        const jkmPercent = parseFloat(data.tunjangan_jkm_persen) || 0;
        const jhtPercent = parseFloat(data.tunjangan_jht_persen) || 0;

        const bpjsKes = data.tanpa_potongan_bpjs
            ? 0
            : (data.bpjs_kesehatan !== '' ? parseFloat(data.bpjs_kesehatan) || 0 : Math.round((bpjsBase * kesPercent) / 100));
        const bpjsTk = data.tanpa_potongan_bpjs
            ? 0
            : (data.bpjs_ketenagakerjaan !== '' ? parseFloat(data.bpjs_ketenagakerjaan) || 0 : Math.round((bpjsBase * tkPercent) / 100));

        const tunjanganJkn = data.tunjangan_jkn !== '' ? parseFloat(data.tunjangan_jkn) || 0 : Math.round((bpjsBase * jknPercent) / 100);
        const tunjanganJkk = data.tunjangan_jkk !== '' ? parseFloat(data.tunjangan_jkk) || 0 : Math.round((bpjsBase * jkkPercent) / 100);
        const tunjanganJkm = data.tunjangan_jkm !== '' ? parseFloat(data.tunjangan_jkm) || 0 : Math.round((bpjsBase * jkmPercent) / 100);
        const tunjanganJht = data.tunjangan_jht !== '' ? parseFloat(data.tunjangan_jht) || 0 : Math.round((bpjsBase * jhtPercent) / 100);

        const potonganKeterlambatan = parseFloat(data.potongan_keterlambatan) || 0;
        const potonganPinjaman = parseFloat(data.potongan_pinjaman) || 0;
        const pajak = parseFloat(data.pajak) || 0;
        const potonganAbsen = parseFloat(data.potongan_absen) || 0;
        const piutang = parseFloat(data.piutang) || 0;
        const potonganLain = parseFloat(data.potongan_lainnya) || 0;

        const totalPotongan =
            bpjsKes +
            bpjsTk +
            potonganKeterlambatan +
            potonganPinjaman +
            pajak +
            potonganAbsen +
            piutang +
            potonganLain;
        const totalBpjsPerusahaan = tunjanganJkn + tunjanganJkk + tunjanganJkm + tunjanganJht;
        const totalDiterima = Math.max(0, totalPenerimaan - totalPotongan);
        const sisaOperasional = Math.max(0, operasional - potonganKeterlambatan);

        return {
            bpjsBase,
            usingUmk,
            totalPenerimaan,
            bpjsKes,
            bpjsTk,
            tunjanganJkn,
            tunjanganJkk,
            tunjanganJkm,
            tunjanganJht,
            totalPotongan,
            totalBpjsPerusahaan,
            totalDiterima,
            sisaOperasional,
        };
    }, [data]);

    const fetchAttendanceSummary = (userId, m, y, autoApplyToForm = false) => {
        if (!userId) return;
        setLoadingAttendance(true);
        axios.get(route('salaries.user-summary'), {
            params: { user_id: userId, month: m, year: y },
        }).then((res) => {
            const att = res.data.attendance_count;
            setUserAttendance(att);
            if (autoApplyToForm && att) {
                setData((prev) => {
                    const tarifTerlambat = parseFloat(prev.tarif_potongan_terlambat) || defaultRates.tarif_potongan_terlambat;
                    const tarifWk1 = parseFloat(prev.tarif_lembur_weekday_pertama) || defaultRates.tarif_lembur_weekday_pertama;
                    const tarifWkNext = parseFloat(prev.tarif_lembur_weekday_berikutnya) || defaultRates.tarif_lembur_weekday_berikutnya;
                    const tarifSabtu = parseFloat(prev.tarif_lembur_sabtu) || defaultRates.tarif_lembur_sabtu;

                    const jmlTerlambat = att.jumlah_terlambat ?? att.terlambat ?? 0;
                    const jmlWk1 = att.jumlah_lembur_weekday_pertama ?? 0;
                    const jmlWkNext = att.jumlah_jam_lembur_weekday_berikutnya ?? 0;
                    const jmlSabtu = att.jumlah_jam_lembur_sabtu ?? 0;
                    const jmlJamLembur = jmlWk1 + jmlWkNext + jmlSabtu;

                    const potTerlambat = Math.round(jmlTerlambat * tarifTerlambat);
                    const totalLembur = Math.round((jmlWk1 * tarifWk1) + (jmlWkNext * tarifWkNext) + (jmlSabtu * tarifSabtu));

                    return {
                        ...prev,
                        jumlah_terlambat: jmlTerlambat,
                        potongan_keterlambatan: potTerlambat,
                        jumlah_jam_lembur: jmlJamLembur,
                        jumlah_lembur_weekday_pertama: jmlWk1,
                        jumlah_jam_lembur_weekday_berikutnya: jmlWkNext,
                        jumlah_jam_lembur_sabtu: jmlSabtu,
                        lembur: totalLembur,
                    };
                });
            }
        }).catch(() => {
            setUserAttendance(null);
        }).finally(() => {
            setLoadingAttendance(false);
        });
    };

    const handleUserChange = (selectedUserId) => {
        setData('user_id', selectedUserId);
        setUserAttendance(null);

        if (!selectedUserId) return;

        const selected = users.find((u) => String(u.id) === String(selectedUserId));
        if (selected) {
            const baseSalary = selected.salary || '';
            const operasional = selected.operational_allowance || '';
            const isTanpaBpjs = Boolean(selected.tanpa_potongan_bpjs);

            setData((prev) => {
                const nextState = {
                    ...prev,
                    user_id: selectedUserId,
                    gaji_pokok: baseSalary,
                    operasional: operasional,
                    umk: defaultRates.umk,
                    tanpa_potongan_bpjs: isTanpaBpjs,
                    bpjs_kesehatan_persen: isTanpaBpjs ? '0' : (prev.bpjs_kesehatan_persen === '0' ? '1.0' : prev.bpjs_kesehatan_persen),
                    bpjs_ketenagakerjaan_persen: isTanpaBpjs ? '0' : (prev.bpjs_ketenagakerjaan_persen === '0' ? '2.0' : prev.bpjs_ketenagakerjaan_persen),
                };
                return {
                    ...nextState,
                    ...recalculateBpjsFromGaji(nextState, baseSalary, isTanpaBpjs),
                };
            });

            fetchAttendanceSummary(selectedUserId, data.period_month, data.period_year, true);
        }
    };

    const handleToggleFormTanpaBpjs = () => {
        setData((prev) => {
            const nextTanpa = !prev.tanpa_potongan_bpjs;
            const bpjsBase = resolveBpjsBase(prev.gaji_pokok, prev.umk);
            if (nextTanpa) {
                return {
                    ...prev,
                    tanpa_potongan_bpjs: true,
                    bpjs_kesehatan_persen: '0',
                    bpjs_kesehatan: 0,
                    bpjs_ketenagakerjaan_persen: '0',
                    bpjs_ketenagakerjaan: 0,
                };
            }
            return {
                ...prev,
                tanpa_potongan_bpjs: false,
                bpjs_kesehatan_persen: '1.0',
                bpjs_kesehatan: bpjsBase > 0 ? Math.round((bpjsBase * 1.0) / 100) : '',
                bpjs_ketenagakerjaan_persen: '2.0',
                bpjs_ketenagakerjaan: bpjsBase > 0 ? Math.round((bpjsBase * 2.0) / 100) : '',
            };
        });
    };

    const handleQuickToggleBpjs = (p) => {
        router.post(route('salaries.toggle-bpjs', p.id), {}, { preserveScroll: true });
    };

    const openAddModal = () => {
        clearErrors();
        setEditingPayroll(null);
        setUserAttendance(null);
        setData({
            user_id: '',
            period_month: month,
            period_year: year,
            payment_date: getLocalTodayDate(),
            status: 'published',
            notes: '',
            gaji_pokok: '',
            umk: defaultRates.umk,
            operasional: '',
            tunjangan_jabatan: '',
            thr: '',
            lembur: '',
            jumlah_terlambat: 0,
            tarif_potongan_terlambat: defaultRates.tarif_potongan_terlambat,
            potongan_keterlambatan: '',
            jumlah_jam_lembur: 0,
            jumlah_lembur_weekday_pertama: 0,
            tarif_lembur_weekday_pertama: defaultRates.tarif_lembur_weekday_pertama,
            jumlah_jam_lembur_weekday_berikutnya: 0,
            tarif_lembur_weekday_berikutnya: defaultRates.tarif_lembur_weekday_berikutnya,
            jumlah_jam_lembur_sabtu: 0,
            tarif_lembur_sabtu: defaultRates.tarif_lembur_sabtu,
            tanpa_potongan_bpjs: false,
            bpjs_kesehatan_persen: '1.0',
            bpjs_kesehatan: '',
            bpjs_ketenagakerjaan_persen: '2.0',
            bpjs_ketenagakerjaan: '',
            potongan_pinjaman: '',
            pajak: '',
            piutang: '',
            potongan_absen: '',
            potongan_lainnya: '',
            tunjangan_jkn_persen: '5.0',
            tunjangan_jkn: '',
            tunjangan_jkk_persen: '0.24',
            tunjangan_jkk: '',
            tunjangan_jkm_persen: '0.30',
            tunjangan_jkm: '',
            tunjangan_jht_persen: '5.70',
            tunjangan_jht: '',
        });
        setIsFormOpen(true);
    };

    const openEditModal = (p) => {
        clearErrors();
        setEditingPayroll(p);
        setUserAttendance(null);
        const isTanpaBpjs = Boolean(
            p.tanpa_potongan_bpjs ||
            (Number(p.bpjs_kesehatan_persen ?? 1) === 0 &&
                Number(p.bpjs_ketenagakerjaan_persen ?? 2) === 0 &&
                Number(p.bpjs_kesehatan ?? 0) === 0 &&
                Number(p.bpjs_ketenagakerjaan ?? 0) === 0)
        );
        const { potonganKeterlambatan, potonganAbsen } = getLateAndAbsen(p);
        const jamLembur = getJamLembur(p);
        const umkVal = Number(p.umk || defaultRates.umk || 0);
        const bpjsBase = resolveBpjsBase(p.gaji_pokok, umkVal);
        const coBpjs = getCompanyBpjsParts(p);

        setData({
            user_id: p.user_id,
            period_month: p.period_month,
            period_year: p.period_year,
            payment_date: p.payment_date ? String(p.payment_date).slice(0, 10) : getLocalTodayDate(),
            status: p.status || 'published',
            notes: p.notes || '',

            gaji_pokok: p.gaji_pokok || '',
            umk: umkVal,
            operasional: p.operasional || '',
            tunjangan_jabatan: p.tunjangan_jabatan || '',
            thr: p.thr || '',
            lembur: p.lembur || '',

            jumlah_terlambat: p.jumlah_terlambat ?? 0,
            tarif_potongan_terlambat: p.tarif_potongan_terlambat ?? defaultRates.tarif_potongan_terlambat,
            potongan_keterlambatan: potonganKeterlambatan || '',
            jumlah_jam_lembur: jamLembur,
            jumlah_lembur_weekday_pertama: p.jumlah_lembur_weekday_pertama ?? 0,
            tarif_lembur_weekday_pertama: p.tarif_lembur_weekday_pertama ?? defaultRates.tarif_lembur_weekday_pertama,
            jumlah_jam_lembur_weekday_berikutnya: p.jumlah_jam_lembur_weekday_berikutnya ?? 0,
            tarif_lembur_weekday_berikutnya: p.tarif_lembur_weekday_berikutnya ?? defaultRates.tarif_lembur_weekday_berikutnya,
            jumlah_jam_lembur_sabtu: p.jumlah_jam_lembur_sabtu ?? 0,
            tarif_lembur_sabtu: p.tarif_lembur_sabtu ?? defaultRates.tarif_lembur_sabtu,

            tanpa_potongan_bpjs: isTanpaBpjs,
            bpjs_kesehatan_persen: isTanpaBpjs ? '0' : String(p.bpjs_kesehatan_persen ?? '1.0'),
            bpjs_kesehatan: isTanpaBpjs ? 0 : (p.bpjs_kesehatan ?? ''),
            bpjs_ketenagakerjaan_persen: isTanpaBpjs ? '0' : String(p.bpjs_ketenagakerjaan_persen ?? '2.0'),
            bpjs_ketenagakerjaan: isTanpaBpjs ? 0 : (p.bpjs_ketenagakerjaan ?? ''),
            potongan_pinjaman: p.potongan_pinjaman || '',
            pajak: p.pajak || '',
            piutang: p.piutang || '',
            potongan_absen: potonganAbsen || '',
            potongan_lainnya: p.potongan_lainnya || '',

            tunjangan_jkn_persen: String(coBpjs.jknPct ?? '5.0'),
            tunjangan_jkn: coBpjs.hasDetail ? coBpjs.jkn : (bpjsBase > 0 ? Math.round((bpjsBase * 5.0) / 100) : ''),
            tunjangan_jkk_persen: String(coBpjs.jkkPct ?? '0.24'),
            tunjangan_jkk: coBpjs.hasDetail ? coBpjs.jkk : (bpjsBase > 0 ? Math.round((bpjsBase * 0.24) / 100) : ''),
            tunjangan_jkm_persen: String(coBpjs.jkmPct ?? '0.30'),
            tunjangan_jkm: coBpjs.hasDetail ? coBpjs.jkm : (bpjsBase > 0 ? Math.round((bpjsBase * 0.30) / 100) : ''),
            tunjangan_jht_persen: String(coBpjs.jhtPct ?? '5.70'),
            tunjangan_jht: coBpjs.hasDetail ? coBpjs.jht : (bpjsBase > 0 ? Math.round((bpjsBase * 5.70) / 100) : ''),
        });
        setIsFormOpen(true);
        fetchAttendanceSummary(p.user_id, p.period_month, p.period_year, false);
    };

    const openSettingsModal = () => {
        settingsForm.setData({
            tarif_potongan_terlambat: defaultRates.tarif_potongan_terlambat,
            tarif_lembur_weekday_pertama: defaultRates.tarif_lembur_weekday_pertama,
            tarif_lembur_weekday_berikutnya: defaultRates.tarif_lembur_weekday_berikutnya,
            tarif_lembur_sabtu: defaultRates.tarif_lembur_sabtu,
            umk: defaultRates.umk,
            month: month,
            year: year,
            sync_existing: true,
        });
        setIsSettingsOpen(true);
    };

    const handleSaveSettings = (e) => {
        e.preventDefault();
        settingsForm.post(route('salaries.settings.update'), {
            preserveScroll: true,
            onSuccess: () => {
                setIsSettingsOpen(false);
            },
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        transform((currentData) => ({
            ...currentData,
            tanpa_potongan_bpjs: Boolean(currentData.tanpa_potongan_bpjs),
            bpjs_kesehatan_persen: currentData.tanpa_potongan_bpjs ? 0 : currentData.bpjs_kesehatan_persen,
            bpjs_kesehatan: currentData.tanpa_potongan_bpjs ? 0 : (currentData.bpjs_kesehatan !== '' ? currentData.bpjs_kesehatan : computedTotals.bpjsKes),
            bpjs_ketenagakerjaan_persen: currentData.tanpa_potongan_bpjs ? 0 : currentData.bpjs_ketenagakerjaan_persen,
            bpjs_ketenagakerjaan: currentData.tanpa_potongan_bpjs ? 0 : (currentData.bpjs_ketenagakerjaan !== '' ? currentData.bpjs_ketenagakerjaan : computedTotals.bpjsTk),
            tunjangan_jkn: currentData.tunjangan_jkn !== '' ? currentData.tunjangan_jkn : computedTotals.tunjanganJkn,
            tunjangan_jkk: currentData.tunjangan_jkk !== '' ? currentData.tunjangan_jkk : computedTotals.tunjanganJkk,
            tunjangan_jkm: currentData.tunjangan_jkm !== '' ? currentData.tunjangan_jkm : computedTotals.tunjanganJkm,
            tunjangan_jht: currentData.tunjangan_jht !== '' ? currentData.tunjangan_jht : computedTotals.tunjanganJht,
        }));

        const targetUrl = editingPayroll
            ? route('salaries.update', editingPayroll.id)
            : route('salaries.store');

        post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                setIsFormOpen(false);
            },
        });
    };

    const handleBatchGenerate = () => {
        const monthLabel = MONTHS.find((m) => m.value === Number(month))?.label || month;
        Swal.fire({
            title: `Generate Gaji ${monthLabel} ${year}?`,
            text: 'Data gaji, lembur, dan keterlambatan akan disinkronkan otomatis dari Data Pengguna & Rekap Absensi.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#2563eb',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Generate',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' },
        }).then((res) => {
            if (res.isConfirmed) {
                router.post(route('salaries.generate'), {
                    month: month,
                    year: year,
                    company_id: companyId,
                });
            }
        });
    };

    const handleDelete = (p) => {
        Swal.fire({
            title: 'Hapus Data Gaji?',
            text: `Data gaji ${p.user?.name} akan dihapus permanen.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Hapus',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' },
        }).then((res) => {
            if (res.isConfirmed) {
                router.delete(route('salaries.destroy', p.id));
            }
        });
    };

    const currentMonthLabel = MONTHS.find((m) => m.value === Number(month))?.label || month;
    const paginatedPayrolls = payrolls.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-gray-800 leading-tight">Manajemen Gaji</h2>}
        >
            <Head title="Manajemen Gaji" />

            <div className="pb-6 pt-0 space-y-5">
                {/* Header, Actions & KPI Summary Card */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm space-y-4">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                                <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
                                    Penggajian {currentMonthLabel} {year}
                                </h1>
                                <span className="text-xs font-medium text-gray-500 tabular-nums">
                                    ({summary.total_karyawan || payrolls.length} karyawan)
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <ExportDropdown
                                pdfRoute={route('salaries.export.pdf', { month, year, company_id: companyId })}
                                excelRoute={route('salaries.export.excel', { month, year, company_id: companyId })}
                            />
                            <Link
                                href={route('absensi.rekap', { month, year })}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl font-semibold text-xs text-gray-800 hover:bg-gray-100 transition-colors"
                            >
                                <CalendarCheck className="w-4 h-4 text-gray-600" />
                                Absensi
                            </Link>
                            <button
                                type="button"
                                onClick={openSettingsModal}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl font-semibold text-xs text-gray-800 hover:bg-gray-100 transition-colors"
                            >
                                <Settings className="w-4 h-4 text-gray-600" />
                                Atur Tarif
                            </button>
                            <button
                                type="button"
                                onClick={handleBatchGenerate}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-gray-900 hover:bg-gray-800 rounded-xl font-semibold text-xs text-white transition-colors"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Generate
                            </button>
                            <button
                                type="button"
                                onClick={openAddModal}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-xl font-semibold text-xs text-white transition-colors shadow-sm"
                            >
                                <Plus className="w-4 h-4" />
                                Tambah Gaji
                            </button>
                        </div>
                    </div>

                    {/* Clean 5-Metric Summary Strip */}
                    <div className="pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                            <p className="text-xs text-slate-600 font-medium truncate">Total Karyawan</p>
                            <p className="mt-1 text-base sm:text-lg font-bold text-slate-900 tabular-nums">
                                {summary.total_karyawan || 0}
                            </p>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                            <p className="text-xs text-slate-600 font-medium truncate">Total Penerimaan</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-slate-900 tabular-nums truncate">
                                {formatRp(summary.total_penerimaan)}
                            </p>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                            <p className="text-xs text-slate-600 font-medium truncate">Total Potongan</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-red-700 tabular-nums truncate">
                                {formatRp(summary.total_potongan)}
                            </p>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                            <p className="text-xs text-slate-600 font-medium truncate">BPJS Kantor</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-slate-900 tabular-nums truncate">
                                {formatRp(summary.total_bpjs_perusahaan)}
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1 bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                            <p className="text-xs text-slate-600 font-medium truncate">Gaji Bersih (THP)</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-emerald-700 tabular-nums truncate">
                                {formatRp(summary.total_diterima)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Main Card: Filter + Table + Pagination */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    {/* Filter Bar */}
                    <div className="p-4 border-b border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 bg-gray-50 items-end">
                        <div className="sm:col-span-2 lg:col-span-4">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Cari Karyawan</label>
                            <div className="relative">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    placeholder="Ketik nama / NIK lalu Enter..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            applyFilter(month, year, companyId, divisionId, search);
                                        }
                                    }}
                                    className="w-full min-h-[42px] pl-9 pr-9 py-2 text-sm rounded-xl border border-gray-300 bg-white text-gray-900 focus:border-blue-600 focus:ring-blue-600"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearch('');
                                            applyFilter(month, year, companyId, divisionId, '');
                                        }}
                                        aria-label="Hapus pencarian"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 rounded-lg"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-2 relative z-40">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Bulan</label>
                            <CustomSelect
                                value={month}
                                onChange={(val) => {
                                    const m = parseInt(val, 10);
                                    setMonth(m);
                                    applyFilter(m, year, companyId, divisionId, search);
                                }}
                                options={MONTHS.map((m) => ({ value: m.value, label: m.label }))}
                            />
                        </div>

                        <div className="lg:col-span-2 relative z-30">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Tahun</label>
                            <CustomSelect
                                value={year}
                                onChange={(val) => {
                                    const y = parseInt(val, 10);
                                    setYear(y);
                                    applyFilter(month, y, companyId, divisionId, search);
                                }}
                                options={[2024, 2025, 2026, 2027, 2028].map((y) => ({ value: y, label: String(y) }))}
                            />
                        </div>

                        <div className="lg:col-span-2 relative z-20">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Perusahaan</label>
                            <CustomSelect
                                value={companyId}
                                onChange={(val) => {
                                    setCompanyId(val);
                                    applyFilter(month, year, val, divisionId, search);
                                }}
                                options={[
                                    { value: '', label: 'Semua Perusahaan' },
                                    ...companies.map((c) => ({ value: c.id, label: c.name })),
                                ]}
                            />
                        </div>

                        <div className="lg:col-span-2 relative z-10">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Divisi</label>
                            <CustomSelect
                                value={divisionId}
                                onChange={(val) => {
                                    setDivisionId(val);
                                    applyFilter(month, year, companyId, val, search);
                                }}
                                options={[
                                    { value: '', label: 'Semua Divisi' },
                                    ...divisions.map((d) => ({ value: d.id, label: d.name })),
                                ]}
                            />
                        </div>
                    </div>

                    {/* Mobile Card List (< md) */}
                    <div className="block md:hidden divide-y divide-gray-200">
                        {paginatedPayrolls.length === 0 ? (
                            <div className="p-8 text-center text-gray-500 text-sm">
                                Belum ada data gaji pada periode {currentMonthLabel} {year}.
                            </div>
                        ) : (
                            paginatedPayrolls.map((p) => {
                                const isExpanded = expandedId === p.id;
                                const jmlTerlambat = Number(p.jumlah_terlambat || 0);
                                const jamLembur = getJamLembur(p);
                                const { potonganKeterlambatan, potonganAbsen } = getLateAndAbsen(p);
                                const coBpjs = getCompanyBpjsParts(p);
                                const statusMeta = getStatusMeta(p.status);

                                return (
                                    <div key={p.id} className="p-4 bg-white space-y-3">
                                        {/* Top Row */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <h4 className="font-semibold text-gray-900 text-sm truncate">
                                                    {p.user?.name ?? '-'}
                                                </h4>
                                                <p className="text-xs text-gray-500 truncate">
                                                    {p.user?.position?.name || 'Karyawan'} &bull; {p.user?.division?.name || '-'}
                                                </p>
                                                <p className="text-[11px] text-gray-500 tabular-nums">
                                                    {p.user?.employee_id || p.user?.nik || '-'}
                                                </p>
                                            </div>
                                            <span className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.text}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                                {statusMeta.label}
                                            </span>
                                        </div>

                                        {/* Financial Grid */}
                                        <div className="bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-2">
                                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                                                <div>
                                                    <span className="text-gray-500 block">Gaji Pokok</span>
                                                    <span className="font-semibold text-gray-900 tabular-nums">{formatRp(p.gaji_pokok)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 block">Operasional</span>
                                                    <span className="font-semibold text-gray-900 tabular-nums">{formatRp(p.operasional)}</span>
                                                    {potonganKeterlambatan > 0 && (
                                                        <span className="text-[11px] text-red-700 block tabular-nums">
                                                            Telat {jmlTerlambat}x (-{formatRp(potonganKeterlambatan)})
                                                        </span>
                                                    )}
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 block">Jam Lembur ({jamLembur} jam)</span>
                                                    <span className="font-semibold text-blue-700 tabular-nums">{formatRp(p.lembur)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 block">Total Potongan</span>
                                                    <span className="font-semibold text-red-700 tabular-nums">{formatRp(p.total_potongan)}</span>
                                                    {p.tanpa_potongan_bpjs && (
                                                        <span className="text-[11px] text-blue-700 font-medium block">Tanpa BPJS</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="pt-2 border-t border-gray-200 flex items-center justify-between">
                                                <span className="text-xs font-semibold text-gray-700">Gaji Bersih (THP)</span>
                                                <span className="text-sm font-bold text-emerald-700 tabular-nums">{formatRp(p.total_diterima)}</span>
                                            </div>
                                        </div>

                                        {/* Mobile Toolbar */}
                                        <div className="flex items-center justify-between gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => setExpandedId(isExpanded ? null : p.id)}
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors"
                                            >
                                                <span>{isExpanded ? 'Tutup Rincian' : 'Lihat Rincian'}</span>
                                                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                            </button>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewPayroll(p)}
                                                    className="p-2 bg-white border border-gray-200 text-gray-600 hover:text-blue-700 hover:bg-gray-50 rounded-lg transition-colors"
                                                    title="Lihat Slip"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                <ExportDropdown
                                                    pdfRoute={route('salaries.slip.pdf', p.id)}
                                                    defaultOrientation="portrait"
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            className="p-2 bg-white border border-gray-200 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                                                            title="Pratinjau & Unduh Slip PDF"
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </button>
                                                    }
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(p)}
                                                    className="p-2 bg-white border border-gray-200 text-gray-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(p)}
                                                    className="p-2 bg-white border border-gray-200 text-gray-600 hover:text-red-700 hover:bg-slate-100 rounded-lg transition-colors"
                                                    title="Hapus"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Expanded Mobile Detail */}
                                        {isExpanded && (
                                            <div className="pt-2 space-y-2.5 animate-panel-enter">
                                                <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-2.5 text-xs">
                                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200">
                                                        <span className="font-bold text-gray-900">Rincian Lengkap</span>
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleQuickToggleBpjs(p)}
                                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                                                    p.tanpa_potongan_bpjs
                                                                        ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                                                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-100'
                                                                }`}
                                                            >
                                                                <span className={`inline-block w-2 h-2 rounded-full ${p.tanpa_potongan_bpjs ? 'bg-white' : 'bg-gray-400'}`} />
                                                                Tanpa Potongan BPJS
                                                            </button>
                                                            <Link
                                                                href={route('absensi.rekap', { month: p.period_month, year: p.period_year, user_id: p.user_id })}
                                                                className="text-[11px] font-semibold text-gray-800 bg-white border border-gray-300 hover:bg-gray-100 px-2.5 py-1 rounded-lg transition-colors"
                                                            >
                                                                Buka Absensi
                                                            </Link>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1 bg-white p-3 rounded-lg border border-gray-200">
                                                        <div className="font-bold text-gray-900 flex justify-between border-b border-gray-100 pb-1">
                                                            <span>Total Penerimaan</span>
                                                            <span className="text-blue-700 tabular-nums">{formatRp(p.total_penerimaan)}</span>
                                                        </div>
                                                        <div className="flex justify-between text-gray-600"><span>Gaji Pokok</span><strong className="text-gray-900 tabular-nums">{formatRp(p.gaji_pokok)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Operasional</span><strong className="text-gray-900 tabular-nums">{formatRp(p.operasional)}</strong></div>
                                                        <div className="flex justify-between text-blue-700">
                                                            <span>Jam Lembur ({jamLembur} jam)</span>
                                                            <strong className="tabular-nums">{formatRp(p.lembur)}</strong>
                                                        </div>
                                                        {Number(p.tunjangan_jabatan || 0) > 0 && (
                                                            <div className="flex justify-between text-gray-600"><span>T. Jabatan</span><strong className="text-gray-900 tabular-nums">{formatRp(p.tunjangan_jabatan)}</strong></div>
                                                        )}
                                                        {Number(p.thr || 0) > 0 && (
                                                            <div className="flex justify-between text-gray-600"><span>THR</span><strong className="text-gray-900 tabular-nums">{formatRp(p.thr)}</strong></div>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1 bg-white p-3 rounded-lg border border-gray-200">
                                                        <div className="font-bold text-gray-900 flex justify-between border-b border-gray-100 pb-1">
                                                            <span>Total Potongan</span>
                                                            <span className="text-red-700 tabular-nums">{formatRp(p.total_potongan)}</span>
                                                        </div>
                                                        <div className="flex justify-between text-red-700">
                                                            <span>Keterlambatan ({jmlTerlambat}x)</span>
                                                            <strong className="tabular-nums">{formatRp(potonganKeterlambatan)}</strong>
                                                        </div>
                                                        <div className="flex justify-between text-gray-600"><span>Iuran BPJS Kesehatan ({p.bpjs_kesehatan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_kesehatan)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Iuran BPJS Ketenagakerjaan ({p.bpjs_ketenagakerjaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_ketenagakerjaan)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Potongan Pinjaman</span><strong className="text-gray-900 tabular-nums">{formatRp(p.potongan_pinjaman)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Pajak</span><strong className="text-gray-900 tabular-nums">{formatRp(p.pajak)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Potongan Absen</span><strong className="text-gray-900 tabular-nums">{formatRp(potonganAbsen)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Piutang</span><strong className="text-gray-900 tabular-nums">{formatRp(p.piutang)}</strong></div>
                                                        <div className="flex justify-between text-gray-600"><span>Potongan Lainnya</span><strong className="text-gray-900 tabular-nums">{formatRp(p.potongan_lainnya)}</strong></div>
                                                        <div className="flex justify-between text-emerald-700 font-semibold pt-1 border-t border-gray-100">
                                                            <span>Sisa Operasional</span>
                                                            <strong className="tabular-nums">{formatRp(Math.max(0, (p.operasional || 0) - potonganKeterlambatan))}</strong>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1 bg-white p-3 rounded-lg border border-gray-200">
                                                        <div className="font-bold text-gray-900 flex justify-between border-b border-gray-100 pb-1">
                                                            <span>Tunjangan BPJS Perusahaan</span>
                                                            <span className="text-slate-700 tabular-nums">{formatRp(p.total_bpjs_perusahaan)}</span>
                                                        </div>
                                                        {coBpjs.hasDetail ? (
                                                            <>
                                                                <div className="flex justify-between text-gray-600"><span>Tunjangan JKN ({coBpjs.jknPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkn)}</strong></div>
                                                                <div className="flex justify-between text-gray-600"><span>Tunjangan JKK ({coBpjs.jkkPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkk)}</strong></div>
                                                                <div className="flex justify-between text-gray-600"><span>Tunjangan JKM ({coBpjs.jkmPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkm)}</strong></div>
                                                                <div className="flex justify-between text-gray-600"><span>Tunjangan JHT ({coBpjs.jhtPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jht)}</strong></div>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <div className="flex justify-between text-gray-600"><span>BPJS Kes ({p.bpjs_kesehatan_perusahaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_kesehatan_perusahaan)}</strong></div>
                                                                <div className="flex justify-between text-gray-600"><span>BPJS TK ({p.bpjs_ketenagakerjaan_perusahaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_ketenagakerjaan_perusahaan)}</strong></div>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Desktop Table (>= md) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-700 border-collapse">
                            <thead className="text-xs text-gray-600 uppercase tracking-wider bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Karyawan</th>
                                    <th className="px-4 py-3 font-semibold">Jabatan &amp; Divisi</th>
                                    <th className="px-4 py-3 font-semibold text-right">Gaji Pokok</th>
                                    <th className="px-4 py-3 font-semibold text-right">Operasional</th>
                                    <th className="px-4 py-3 font-semibold text-right">Lembur</th>
                                    <th className="px-4 py-3 font-semibold text-right">Potongan</th>
                                    <th className="px-4 py-3 font-semibold text-right">Bersih (THP)</th>
                                    <th className="px-4 py-3 font-semibold">Status</th>
                                    <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {paginatedPayrolls.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" className="px-6 py-10 text-center text-gray-500 text-sm">
                                            Belum ada data gaji pada periode {currentMonthLabel} {year}.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedPayrolls.map((p) => {
                                        const isExpanded = expandedId === p.id;
                                        const jmlTerlambat = Number(p.jumlah_terlambat || 0);
                                        const jamLembur = getJamLembur(p);
                                        const { potonganKeterlambatan, potonganAbsen } = getLateAndAbsen(p);
                                        const coBpjs = getCompanyBpjsParts(p);
                                        const statusMeta = getStatusMeta(p.status);

                                        return (
                                            <Fragment key={p.id}>
                                                <tr
                                                    onClick={() => setExpandedId(isExpanded ? null : p.id)}
                                                    className={`transition-colors cursor-pointer ${
                                                        isExpanded ? 'bg-gray-100' : 'bg-white hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center gap-1.5 font-semibold text-gray-900">
                                                            <span>{p.user?.name ?? '-'}</span>
                                                            <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${isExpanded ? 'rotate-180 text-blue-700' : ''}`} />
                                                        </div>
                                                        <div className="text-xs text-gray-500 tabular-nums">
                                                            {p.user?.employee_id || p.user?.nik || '-'}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <div className="font-medium text-gray-900 text-sm">{p.user?.position?.name || 'Karyawan'}</div>
                                                        <div className="text-xs text-gray-500">{p.user?.division?.name || '-'}</div>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-medium text-gray-900 whitespace-nowrap tabular-nums">
                                                        {formatRp(p.gaji_pokok)}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <div className="font-medium text-gray-900">{formatRp(p.operasional)}</div>
                                                        {potonganKeterlambatan > 0 && (
                                                            <div className="text-[11px] text-red-700">
                                                                Telat {jmlTerlambat}x (-{formatRp(potonganKeterlambatan)})
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <div className="font-medium text-blue-700">{formatRp(p.lembur)}</div>
                                                        {jamLembur > 0 && (
                                                            <div className="text-[11px] text-gray-500">{jamLembur} jam</div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <div className="font-medium text-red-700">{formatRp(p.total_potongan)}</div>
                                                        {p.tanpa_potongan_bpjs && (
                                                            <div className="text-[11px] text-blue-700 font-medium">Tanpa BPJS</div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right font-bold text-emerald-700 whitespace-nowrap tabular-nums">
                                                        {formatRp(p.total_diterima)}
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.text}`}>
                                                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                                            {statusMeta.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewPayroll(p)}
                                                                className="inline-flex items-center justify-center p-2 min-w-[34px] min-h-[34px] bg-white hover:bg-gray-100 text-gray-600 hover:text-gray-900 border border-gray-200 rounded-lg transition-colors"
                                                                title="Lihat Slip"
                                                            >
                                                                <Eye className="w-4 h-4" />
                                                            </button>
                                                            <ExportDropdown
                                                                pdfRoute={route('salaries.slip.pdf', p.id)}
                                                                defaultOrientation="portrait"
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        className="inline-flex items-center justify-center p-2 min-w-[34px] min-h-[34px] bg-white hover:bg-emerald-50 text-gray-600 hover:text-emerald-700 border border-gray-200 rounded-lg transition-colors"
                                                                        title="Pratinjau & Unduh Slip PDF"
                                                                    >
                                                                        <Download className="w-4 h-4" />
                                                                    </button>
                                                                }
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(p)}
                                                                className="inline-flex items-center justify-center p-2 min-w-[34px] min-h-[34px] bg-white hover:bg-blue-50 text-gray-600 hover:text-blue-700 border border-gray-200 rounded-lg transition-colors"
                                                                title="Edit"
                                                            >
                                                                <Edit className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(p)}
                                                                className="inline-flex items-center justify-center p-2 min-w-[34px] min-h-[34px] bg-white hover:bg-slate-100 text-gray-600 hover:text-red-700 border border-gray-200 rounded-lg transition-colors"
                                                                title="Hapus"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {isExpanded && (
                                                    <tr key={`${p.id}-detail`} className="bg-gray-50">
                                                        <td colSpan="9" className="p-4">
                                                            <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-3 animate-panel-enter">
                                                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-200">
                                                                    <div className="text-xs font-bold text-gray-900">
                                                                        {p.user?.name} &bull; {MONTHS.find((m) => m.value === p.period_month)?.label} {p.period_year}
                                                                    </div>
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleQuickToggleBpjs(p)}
                                                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                                                                p.tanpa_potongan_bpjs
                                                                                    ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                                                                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-100'
                                                                            }`}
                                                                            title="Aktifkan/Nonaktifkan Potongan BPJS Karyawan"
                                                                        >
                                                                            <span className={`inline-block w-2 h-2 rounded-full ${p.tanpa_potongan_bpjs ? 'bg-white' : 'bg-gray-400'}`} />
                                                                            Tanpa Potongan BPJS
                                                                        </button>
                                                                        <Link
                                                                            href={route('absensi.rekap', { month: p.period_month, year: p.period_year, user_id: p.user_id })}
                                                                            className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-800 hover:bg-gray-100 text-xs font-semibold transition-colors"
                                                                        >
                                                                            Buka Absensi
                                                                        </Link>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openEditModal(p)}
                                                                            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-xs font-semibold transition-colors"
                                                                        >
                                                                            Edit Gaji
                                                                        </button>
                                                                    </div>
                                                                </div>

                                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                                                    <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-1.5">
                                                                        <div className="font-bold text-gray-900 border-b border-gray-200 pb-1.5 flex justify-between">
                                                                            <span>Penerimaan</span>
                                                                            <span className="text-blue-700 tabular-nums">{formatRp(p.total_penerimaan)}</span>
                                                                        </div>
                                                                        <div className="flex justify-between text-gray-600"><span>Gaji Pokok</span><strong className="text-gray-900 tabular-nums">{formatRp(p.gaji_pokok)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Operasional</span><strong className="text-gray-900 tabular-nums">{formatRp(p.operasional)}</strong></div>
                                                                        <div className="flex justify-between text-blue-700">
                                                                            <span>Jam Lembur ({jamLembur} jam)</span>
                                                                            <strong className="tabular-nums">{formatRp(p.lembur)}</strong>
                                                                        </div>
                                                                        {Number(p.tunjangan_jabatan || 0) > 0 && (
                                                                            <div className="flex justify-between text-gray-600"><span>T. Jabatan</span><strong className="text-gray-900 tabular-nums">{formatRp(p.tunjangan_jabatan)}</strong></div>
                                                                        )}
                                                                        {Number(p.thr || 0) > 0 && (
                                                                            <div className="flex justify-between text-gray-600"><span>THR</span><strong className="text-gray-900 tabular-nums">{formatRp(p.thr)}</strong></div>
                                                                        )}
                                                                    </div>

                                                                    <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-1.5">
                                                                        <div className="font-bold text-gray-900 border-b border-gray-200 pb-1.5 flex justify-between">
                                                                            <span>Potongan</span>
                                                                            <span className="text-red-700 tabular-nums">{formatRp(p.total_potongan)}</span>
                                                                        </div>
                                                                        <div className="flex justify-between text-red-700">
                                                                            <span>Keterlambatan ({jmlTerlambat}x)</span>
                                                                            <strong className="tabular-nums">{formatRp(potonganKeterlambatan)}</strong>
                                                                        </div>
                                                                        <div className="flex justify-between text-gray-600"><span>Iuran BPJS Kes ({p.bpjs_kesehatan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_kesehatan)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Iuran BPJS TK ({p.bpjs_ketenagakerjaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_ketenagakerjaan)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Potongan Pinjaman</span><strong className="text-gray-900 tabular-nums">{formatRp(p.potongan_pinjaman)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Pajak</span><strong className="text-gray-900 tabular-nums">{formatRp(p.pajak)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Potongan Absen</span><strong className="text-gray-900 tabular-nums">{formatRp(potonganAbsen)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Piutang</span><strong className="text-gray-900 tabular-nums">{formatRp(p.piutang)}</strong></div>
                                                                        <div className="flex justify-between text-gray-600"><span>Lainnya</span><strong className="text-gray-900 tabular-nums">{formatRp(p.potongan_lainnya)}</strong></div>
                                                                        <div className="flex justify-between text-emerald-700 font-semibold pt-1 border-t border-gray-200">
                                                                            <span>Sisa Operasional</span>
                                                                            <strong className="tabular-nums">{formatRp(Math.max(0, (p.operasional || 0) - potonganKeterlambatan))}</strong>
                                                                        </div>
                                                                    </div>

                                                                    <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 flex flex-col justify-between gap-2">
                                                                        <div className="space-y-1.5">
                                                                            <div className="font-bold text-gray-900 border-b border-gray-200 pb-1.5 flex justify-between">
                                                                                <span>Tunjangan BPJS Perusahaan</span>
                                                                                <span className="text-slate-700 tabular-nums">{formatRp(p.total_bpjs_perusahaan)}</span>
                                                                            </div>
                                                                            {coBpjs.hasDetail ? (
                                                                                <>
                                                                                    <div className="flex justify-between text-gray-600"><span>Tunjangan JKN ({coBpjs.jknPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkn)}</strong></div>
                                                                                    <div className="flex justify-between text-gray-600"><span>Tunjangan JKK ({coBpjs.jkkPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkk)}</strong></div>
                                                                                    <div className="flex justify-between text-gray-600"><span>Tunjangan JKM ({coBpjs.jkmPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkm)}</strong></div>
                                                                                    <div className="flex justify-between text-gray-600"><span>Tunjangan JHT ({coBpjs.jhtPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jht)}</strong></div>
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <div className="flex justify-between text-gray-600"><span>BPJS Kes ({p.bpjs_kesehatan_perusahaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_kesehatan_perusahaan)}</strong></div>
                                                                                    <div className="flex justify-between text-gray-600"><span>BPJS TK ({p.bpjs_ketenagakerjaan_perusahaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(p.bpjs_ketenagakerjaan_perusahaan)}</strong></div>
                                                                                </>
                                                                            )}
                                                                        </div>
                                                                        <div className="pt-2.5 border-t border-gray-200 flex justify-between items-center">
                                                                            <span className="font-bold text-gray-900">Gaji Bersih (THP)</span>
                                                                            <span className="text-sm font-bold text-emerald-700 tabular-nums">{formatRp(p.total_diterima)}</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {payrolls.length > 0 && (
                        <div className="border-t border-gray-200">
                            <ClientPagination
                                total={payrolls.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                                alwaysShow={true}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Modal: Pengaturan Tarif Lembur & Keterlambatan */}
            <Modal show={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} maxWidth="lg">
                <form onSubmit={handleSaveSettings} className="flex flex-col bg-white max-h-[88dvh] overflow-hidden">
                    <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-200 bg-gray-50">
                        <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 text-base">
                                Atur Tarif Lembur &amp; Keterlambatan
                            </h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Tarif otomatis diterapkan saat generate &amp; sinkronisasi gaji.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsSettingsOpen(false)}
                            aria-label="Tutup pengaturan tarif"
                            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors shrink-0"
                        >
                            <X className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
                        <div>
                            <InputLabel value="Potongan Operasional per Terlambat (Rp)" />
                            <CurrencyInput
                                className="mt-1 block w-full min-h-[42px] text-sm"
                                value={settingsForm.data.tarif_potongan_terlambat}
                                onChange={(val) => settingsForm.setData('tarif_potongan_terlambat', val)}
                                placeholder="20000"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="min-w-0">
                                <InputLabel value={`Lembur Sen-Jum Jam ${defaultRates.jam_mulai_lembur_weekday} (1 Jam Pertama)`} />
                                <CurrencyInput
                                    className="mt-1 block w-full min-h-[42px] text-sm"
                                    value={settingsForm.data.tarif_lembur_weekday_pertama}
                                    onChange={(val) => settingsForm.setData('tarif_lembur_weekday_pertama', val)}
                                    placeholder="30000"
                                />
                            </div>

                            <div className="min-w-0">
                                <InputLabel value="Lembur Sen-Jum Jam Berikutnya (Rp/Jam)" />
                                <CurrencyInput
                                    className="mt-1 block w-full min-h-[42px] text-sm"
                                    value={settingsForm.data.tarif_lembur_weekday_berikutnya}
                                    onChange={(val) => settingsForm.setData('tarif_lembur_weekday_berikutnya', val)}
                                    placeholder="20000"
                                />
                            </div>
                        </div>

                        <div>
                            <InputLabel value={`Lembur Sabtu Mulai ${defaultRates.jam_mulai_lembur_sabtu} / Hari Libur (Rp/Jam)`} />
                            <CurrencyInput
                                className="mt-1 block w-full min-h-[42px] text-sm"
                                value={settingsForm.data.tarif_lembur_sabtu}
                                onChange={(val) => settingsForm.setData('tarif_lembur_sabtu', val)}
                                placeholder="20000"
                            />
                        </div>

                        <div>
                            <InputLabel value="Nominal UMK (Rp)" />
                            <CurrencyInput
                                className="mt-1 block w-full min-h-[42px] text-sm"
                                value={settingsForm.data.umk}
                                onChange={(val) => settingsForm.setData('umk', val)}
                                placeholder="0"
                            />
                        </div>

                        <label className="flex items-start sm:items-center gap-2.5 p-3.5 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer text-xs text-gray-700">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.sync_existing}
                                onChange={(e) => settingsForm.setData('sync_existing', e.target.checked)}
                                className="mt-0.5 sm:mt-0 rounded border-gray-300 text-blue-600 focus:ring-blue-600 shrink-0"
                            />
                            <span>Sinkronkan semua gaji periode {currentMonthLabel} {year} dengan Rekap Absensi &amp; UMK</span>
                        </label>
                    </div>

                    <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                        <SecondaryButton type="button" onClick={() => setIsSettingsOpen(false)} className="w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[40px]">
                            Batal
                        </SecondaryButton>
                        <PrimaryButton disabled={settingsForm.processing} className="w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[40px]">
                            Simpan
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>

            {/* Modal: Tambah / Edit Gaji */}
            <Modal show={isFormOpen} onClose={() => setIsFormOpen(false)} maxWidth="4xl">
                <form onSubmit={handleSubmit} className="flex flex-col bg-white max-h-[88dvh] overflow-hidden">
                    <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-200 bg-gray-50">
                        <div className="min-w-0">
                            <h3 className="font-bold text-gray-900 text-base sm:text-lg truncate">
                                {editingPayroll ? 'Edit Gaji Karyawan' : 'Tambah Gaji Karyawan'}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsFormOpen(false)}
                            aria-label="Tutup form gaji"
                            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors shrink-0"
                        >
                            <X className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
                        {/* Employee & Period Selector */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-gray-50 p-3.5 sm:p-4 rounded-xl border border-gray-200">
                            <div className="md:col-span-12 min-w-0">
                                <InputLabel value="Karyawan *" />
                                {editingPayroll ? (
                                    <div className="mt-1 px-3 py-2.5 bg-white border border-gray-200 rounded-xl font-semibold text-gray-900 text-sm break-words">
                                        {editingPayroll.user?.name}
                                    </div>
                                ) : (
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={data.user_id}
                                            onChange={(val) => handleUserChange(val)}
                                            options={users.map((u) => ({
                                                value: u.id,
                                                label: `${u.name}${u.division?.name ? ` (${u.division.name})` : ''}`,
                                            }))}
                                            placeholder="-- Pilih Karyawan --"
                                        />
                                    </div>
                                )}
                                <InputError message={errors.user_id} className="mt-1" />
                            </div>

                            <div className="md:col-span-7 min-w-0">
                                <InputLabel value="Periode *" />
                                <div className="grid grid-cols-12 gap-2 mt-1">
                                    <div className="col-span-7 min-w-0">
                                        <CustomSelect
                                            value={data.period_month}
                                            onChange={(val) => {
                                                const m = parseInt(val, 10);
                                                setData('period_month', m);
                                                if (data.user_id) fetchAttendanceSummary(data.user_id, m, data.period_year, !editingPayroll);
                                            }}
                                            options={MONTHS.map((m) => ({ value: m.value, label: m.label }))}
                                        />
                                    </div>
                                    <div className="col-span-5 min-w-0">
                                        <CustomSelect
                                            value={data.period_year}
                                            onChange={(val) => {
                                                const y = parseInt(val, 10);
                                                setData('period_year', y);
                                                if (data.user_id) fetchAttendanceSummary(data.user_id, data.period_month, y, !editingPayroll);
                                            }}
                                            options={[2024, 2025, 2026, 2027, 2028].map((y) => ({ value: y, label: String(y) }))}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="md:col-span-5 min-w-0">
                                <InputLabel value="Tanggal Bayar" />
                                <div className="mt-1">
                                    <CustomDatePicker
                                        value={data.payment_date}
                                        onChange={(val) => setData('payment_date', val)}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Lembur & Keterlambatan */}
                        <div className="bg-gray-50 p-3.5 sm:p-4 rounded-xl border border-gray-200 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200 pb-2.5">
                                <div className="text-xs font-bold text-gray-900 flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                                    <span>Lembur &amp; Keterlambatan (Rekap Absensi)</span>
                                    {userAttendance && (
                                        <span className="font-normal text-gray-600 tabular-nums">
                                            &bull; Hadir: {userAttendance.hadir} | Terlambat: {userAttendance.terlambat}x | Lembur: {userAttendance.lembur_hari ?? 0} hari
                                        </span>
                                    )}
                                </div>
                                {data.user_id && (
                                    <button
                                        type="button"
                                        disabled={loadingAttendance}
                                        onClick={() => fetchAttendanceSummary(data.user_id, data.period_month, data.period_year, true)}
                                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors self-start sm:self-auto shrink-0"
                                    >
                                        <RefreshCw className={`w-3.5 h-3.5 ${loadingAttendance ? 'animate-spin' : ''}`} />
                                        Sinkron
                                    </button>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {/* Keterlambatan */}
                                <div className="bg-white p-3.5 rounded-xl border border-gray-200 space-y-2.5 min-w-0">
                                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-gray-900">
                                        <span>Keterlambatan</span>
                                        <span className="text-red-700 tabular-nums whitespace-nowrap">-{formatRp(data.potongan_keterlambatan)}</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                                        <div className="sm:col-span-4 min-w-0">
                                            <InputLabel value="Jumlah (Kali)" />
                                            <input
                                                type="number"
                                                min="0"
                                                value={data.jumlah_terlambat}
                                                onChange={(e) => updateOvertimeAndLateFields({ jumlah_terlambat: e.target.value })}
                                                className="mt-1 block w-full min-h-[42px] rounded-md border-gray-300 shadow-sm text-sm focus:border-blue-600 focus:ring-blue-600"
                                            />
                                        </div>
                                        <div className="sm:col-span-8 min-w-0">
                                            <InputLabel value="Potongan / Kali (Rp)" />
                                            <CurrencyInput
                                                className="mt-1 block w-full min-h-[42px] text-sm"
                                                value={data.tarif_potongan_terlambat}
                                                onChange={(val) => updateOvertimeAndLateFields({ tarif_potongan_terlambat: val })}
                                                placeholder="20000"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-between gap-2 text-xs text-gray-600 pt-2 border-t border-gray-100">
                                        <span>Sisa Operasional</span>
                                        <strong className="text-emerald-700 tabular-nums whitespace-nowrap">{formatRp(computedTotals.sisaOperasional)}</strong>
                                    </div>
                                </div>

                                {/* Rincian Lembur */}
                                <div className="bg-white p-3.5 rounded-xl border border-gray-200 space-y-2.5 min-w-0">
                                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-gray-900">
                                        <span>Rincian Lembur ({data.jumlah_jam_lembur || 0} Jam)</span>
                                        <span className="text-blue-700 tabular-nums whitespace-nowrap">+{formatRp(data.lembur)}</span>
                                    </div>
                                    <div className="space-y-2.5">
                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                            <div className="sm:col-span-4 min-w-0">
                                                <InputLabel value={`Sen-Jum ${defaultRates.jam_mulai_lembur_weekday} (Jam)`} />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={data.jumlah_lembur_weekday_pertama}
                                                    onChange={(e) => updateOvertimeAndLateFields({ jumlah_lembur_weekday_pertama: e.target.value })}
                                                    className="mt-1 block w-full min-h-[42px] rounded-md border-gray-300 shadow-sm text-sm focus:border-blue-600 focus:ring-blue-600"
                                                />
                                            </div>
                                            <div className="sm:col-span-8 min-w-0">
                                                <InputLabel value={`Tarif ${defaultRates.jam_mulai_lembur_weekday} (Rp)`} />
                                                <CurrencyInput
                                                    className="mt-1 block w-full min-h-[42px] text-sm"
                                                    value={data.tarif_lembur_weekday_pertama}
                                                    onChange={(val) => updateOvertimeAndLateFields({ tarif_lembur_weekday_pertama: val })}
                                                    placeholder="30000"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                            <div className="sm:col-span-4 min-w-0">
                                                <InputLabel value="Jam Berikutnya" />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={data.jumlah_jam_lembur_weekday_berikutnya}
                                                    onChange={(e) => updateOvertimeAndLateFields({ jumlah_jam_lembur_weekday_berikutnya: e.target.value })}
                                                    className="mt-1 block w-full min-h-[42px] rounded-md border-gray-300 shadow-sm text-sm focus:border-blue-600 focus:ring-blue-600"
                                                />
                                            </div>
                                            <div className="sm:col-span-8 min-w-0">
                                                <InputLabel value="Tarif Berikutnya (Rp/Jam)" />
                                                <CurrencyInput
                                                    className="mt-1 block w-full min-h-[42px] text-sm"
                                                    value={data.tarif_lembur_weekday_berikutnya}
                                                    onChange={(val) => updateOvertimeAndLateFields({ tarif_lembur_weekday_berikutnya: val })}
                                                    placeholder="20000"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                            <div className="sm:col-span-4 min-w-0">
                                                <InputLabel value="Sabtu / Libur (Jam)" />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={data.jumlah_jam_lembur_sabtu}
                                                    onChange={(e) => updateOvertimeAndLateFields({ jumlah_jam_lembur_sabtu: e.target.value })}
                                                    className="mt-1 block w-full min-h-[42px] rounded-md border-gray-300 shadow-sm text-sm focus:border-blue-600 focus:ring-blue-600"
                                                />
                                            </div>
                                            <div className="sm:col-span-8 min-w-0">
                                                <InputLabel value="Tarif Sabtu/Libur (Rp/Jam)" />
                                                <CurrencyInput
                                                    className="mt-1 block w-full min-h-[42px] text-sm"
                                                    value={data.tarif_lembur_sabtu}
                                                    onChange={(val) => updateOvertimeAndLateFields({ tarif_lembur_sabtu: val })}
                                                    placeholder="20000"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 1. Penerimaan */}
                        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-gray-200">
                            <div className="flex items-center justify-between gap-2 mb-3 border-b border-gray-200 pb-2">
                                <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">1. Penerimaan</h4>
                                <span className="text-xs font-bold text-blue-700 tabular-nums whitespace-nowrap">{formatRp(computedTotals.totalPenerimaan)}</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <div className="min-w-0">
                                    <InputLabel value="Gaji Pokok (Rp) *" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.gaji_pokok}
                                        onChange={handleGajiPokokChange}
                                        placeholder="0"
                                        required
                                    />
                                </div>
                                <div className="min-w-0">
                                    <InputLabel value="Operasional (Rp)" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.operasional}
                                        onChange={(val) => setData('operasional', val)}
                                        placeholder="0"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <InputLabel value="Total Lembur (Rp)" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.lembur}
                                        onChange={(val) => setData('lembur', val)}
                                        placeholder="0"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <InputLabel value="Tunjangan Jabatan (Rp)" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.tunjangan_jabatan}
                                        onChange={(val) => setData('tunjangan_jabatan', val)}
                                        placeholder="0"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <InputLabel value="THR (Rp)" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.thr}
                                        onChange={(val) => setData('thr', val)}
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 2. Tunjangan BPJS Perusahaan */}
                        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-gray-200 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
                                <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
                                    2. Tunjangan BPJS Perusahaan
                                </h4>
                                <span className="text-xs font-bold text-slate-800 tabular-nums whitespace-nowrap">{formatRp(computedTotals.totalBpjsPerusahaan)}</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="min-w-0">
                                    <div className="flex justify-between items-center gap-2">
                                        <InputLabel value="Tunjangan JKN" />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                max="100"
                                                value={data.tunjangan_jkn_persen}
                                                onChange={(e) => {
                                                    const pct = e.target.value;
                                                    const val = computedTotals.bpjsBase > 0 ? Math.round((computedTotals.bpjsBase * parseFloat(pct || 0)) / 100) : '';
                                                    setData((prev) => ({ ...prev, tunjangan_jkn_persen: pct, tunjangan_jkn: val }));
                                                }}
                                                className="w-16 text-xs py-1 px-1.5 rounded border-gray-300 text-right"
                                            />
                                            <span className="text-xs text-gray-500">%</span>
                                        </div>
                                    </div>
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.tunjangan_jkn !== '' ? data.tunjangan_jkn : computedTotals.tunjanganJkn}
                                        onChange={(val) => setData('tunjangan_jkn', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <div className="flex justify-between items-center gap-2">
                                        <InputLabel value="Tunjangan JKK" />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                max="100"
                                                value={data.tunjangan_jkk_persen}
                                                onChange={(e) => {
                                                    const pct = e.target.value;
                                                    const val = computedTotals.bpjsBase > 0 ? Math.round((computedTotals.bpjsBase * parseFloat(pct || 0)) / 100) : '';
                                                    setData((prev) => ({ ...prev, tunjangan_jkk_persen: pct, tunjangan_jkk: val }));
                                                }}
                                                className="w-16 text-xs py-1 px-1.5 rounded border-gray-300 text-right"
                                            />
                                            <span className="text-xs text-gray-500">%</span>
                                        </div>
                                    </div>
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.tunjangan_jkk !== '' ? data.tunjangan_jkk : computedTotals.tunjanganJkk}
                                        onChange={(val) => setData('tunjangan_jkk', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <div className="flex justify-between items-center gap-2">
                                        <InputLabel value="Tunjangan JKM" />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                max="100"
                                                value={data.tunjangan_jkm_persen}
                                                onChange={(e) => {
                                                    const pct = e.target.value;
                                                    const val = computedTotals.bpjsBase > 0 ? Math.round((computedTotals.bpjsBase * parseFloat(pct || 0)) / 100) : '';
                                                    setData((prev) => ({ ...prev, tunjangan_jkm_persen: pct, tunjangan_jkm: val }));
                                                }}
                                                className="w-16 text-xs py-1 px-1.5 rounded border-gray-300 text-right"
                                            />
                                            <span className="text-xs text-gray-500">%</span>
                                        </div>
                                    </div>
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.tunjangan_jkm !== '' ? data.tunjangan_jkm : computedTotals.tunjanganJkm}
                                        onChange={(val) => setData('tunjangan_jkm', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <div className="flex justify-between items-center gap-2">
                                        <InputLabel value="Tunjangan JHT" />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                max="100"
                                                value={data.tunjangan_jht_persen}
                                                onChange={(e) => {
                                                    const pct = e.target.value;
                                                    const val = computedTotals.bpjsBase > 0 ? Math.round((computedTotals.bpjsBase * parseFloat(pct || 0)) / 100) : '';
                                                    setData((prev) => ({ ...prev, tunjangan_jht_persen: pct, tunjangan_jht: val }));
                                                }}
                                                className="w-16 text-xs py-1 px-1.5 rounded border-gray-300 text-right"
                                            />
                                            <span className="text-xs text-gray-500">%</span>
                                        </div>
                                    </div>
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.tunjangan_jht !== '' ? data.tunjangan_jht : computedTotals.tunjanganJht}
                                        onChange={(val) => setData('tunjangan_jht', val)}
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 3. Potongan */}
                        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-gray-200">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-gray-200 pb-2">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">3. Potongan</h4>
                                    <button
                                        type="button"
                                        onClick={handleToggleFormTanpaBpjs}
                                        aria-pressed={Boolean(data.tanpa_potongan_bpjs)}
                                        className={`inline-flex items-center gap-2 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                            data.tanpa_potongan_bpjs
                                                ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                                                : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
                                        }`}
                                    >
                                        <span>Tanpa Potongan BPJS</span>
                                        <span className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${data.tanpa_potongan_bpjs ? 'bg-blue-800' : 'bg-gray-300'}`}>
                                            <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${data.tanpa_potongan_bpjs ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
                                        </span>
                                    </button>
                                </div>
                                <span className="text-xs font-bold text-red-700 tabular-nums whitespace-nowrap">{formatRp(computedTotals.totalPotongan)}</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="min-w-0">
                                    <InputLabel value="Keterlambatan (Rp)" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.potongan_keterlambatan}
                                        onChange={(val) => setData('potongan_keterlambatan', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className={`min-w-0 ${data.tanpa_potongan_bpjs ? 'opacity-60' : ''}`}>
                                    <div className="flex justify-between items-center gap-2">
                                        <InputLabel value="Iuran BPJS Kesehatan" />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                max="100"
                                                disabled={Boolean(data.tanpa_potongan_bpjs)}
                                                value={data.tanpa_potongan_bpjs ? '0' : data.bpjs_kesehatan_persen}
                                                onChange={(e) => {
                                                    const pct = e.target.value;
                                                    const val = computedTotals.bpjsBase > 0 ? Math.round((computedTotals.bpjsBase * parseFloat(pct || 0)) / 100) : '';
                                                    setData((prev) => ({ ...prev, bpjs_kesehatan_persen: pct, bpjs_kesehatan: val }));
                                                }}
                                                className="w-16 text-xs py-1 px-1.5 rounded border-gray-300 text-right disabled:bg-gray-100"
                                            />
                                            <span className="text-xs text-gray-500">%</span>
                                        </div>
                                    </div>
                                    <CurrencyInput
                                        className={`mt-1 block w-full min-h-[42px] text-sm ${data.tanpa_potongan_bpjs ? 'bg-gray-100' : ''}`}
                                        disabled={Boolean(data.tanpa_potongan_bpjs)}
                                        value={data.tanpa_potongan_bpjs ? 0 : (data.bpjs_kesehatan !== '' ? data.bpjs_kesehatan : computedTotals.bpjsKes)}
                                        onChange={(val) => setData('bpjs_kesehatan', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className={`min-w-0 ${data.tanpa_potongan_bpjs ? 'opacity-60' : ''}`}>
                                    <div className="flex justify-between items-center gap-2">
                                        <InputLabel value="Iuran BPJS Ketenagakerjaan" />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                max="100"
                                                disabled={Boolean(data.tanpa_potongan_bpjs)}
                                                value={data.tanpa_potongan_bpjs ? '0' : data.bpjs_ketenagakerjaan_persen}
                                                onChange={(e) => {
                                                    const pct = e.target.value;
                                                    const val = computedTotals.bpjsBase > 0 ? Math.round((computedTotals.bpjsBase * parseFloat(pct || 0)) / 100) : '';
                                                    setData((prev) => ({ ...prev, bpjs_ketenagakerjaan_persen: pct, bpjs_ketenagakerjaan: val }));
                                                }}
                                                className="w-16 text-xs py-1 px-1.5 rounded border-gray-300 text-right disabled:bg-gray-100"
                                            />
                                            <span className="text-xs text-gray-500">%</span>
                                        </div>
                                    </div>
                                    <CurrencyInput
                                        className={`mt-1 block w-full min-h-[42px] text-sm ${data.tanpa_potongan_bpjs ? 'bg-gray-100' : ''}`}
                                        disabled={Boolean(data.tanpa_potongan_bpjs)}
                                        value={data.tanpa_potongan_bpjs ? 0 : (data.bpjs_ketenagakerjaan !== '' ? data.bpjs_ketenagakerjaan : computedTotals.bpjsTk)}
                                        onChange={(val) => setData('bpjs_ketenagakerjaan', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <InputLabel value="Potongan Pinjaman" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.potongan_pinjaman}
                                        onChange={(val) => setData('potongan_pinjaman', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <InputLabel value="Pajak (PPh 21)" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.pajak}
                                        onChange={(val) => setData('pajak', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <InputLabel value="Potongan Absen" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.potongan_absen}
                                        onChange={(val) => setData('potongan_absen', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <InputLabel value="Piutang" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.piutang}
                                        onChange={(val) => setData('piutang', val)}
                                        placeholder="0"
                                    />
                                </div>

                                <div className="min-w-0">
                                    <InputLabel value="Potongan Lainnya" />
                                    <CurrencyInput
                                        className="mt-1 block w-full min-h-[42px] text-sm"
                                        value={data.potongan_lainnya}
                                        onChange={(val) => setData('potongan_lainnya', val)}
                                        placeholder="0"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* THP & Status */}
                        <div className="bg-gray-50 p-3.5 sm:p-4 rounded-xl border border-gray-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                                <span className="text-xs font-bold text-emerald-900 uppercase block tracking-wide">Gaji Bersih (THP)</span>
                                <span className="text-lg sm:text-xl font-extrabold text-emerald-800 tabular-nums break-words">{formatRp(computedTotals.totalDiterima)}</span>
                            </div>

                            <div className="w-full sm:w-48 shrink-0">
                                <CustomSelect
                                    value={data.status}
                                    onChange={(val) => setData('status', val)}
                                    options={[
                                        { value: 'published', label: 'Publik' },
                                        { value: 'paid', label: 'Dibayarkan' },
                                        { value: 'draft', label: 'Draft' },
                                    ]}
                                />
                            </div>
                        </div>

                        <div>
                            <InputLabel value="Catatan (Opsional)" />
                            <TextInput
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                placeholder="Catatan tambahan..."
                                className="mt-1 block w-full min-h-[42px] text-sm"
                            />
                        </div>
                    </div>

                    <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                        <SecondaryButton type="button" onClick={() => setIsFormOpen(false)} className="w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[40px]">
                            Batal
                        </SecondaryButton>
                        <PrimaryButton disabled={processing} className="w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[40px]">
                            Simpan
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>

            {/* Modal: Preview Slip Gaji */}
            <Modal show={!!previewPayroll} onClose={() => setPreviewPayroll(null)} maxWidth="xl">
                {previewPayroll && (
                    <div className="flex flex-col bg-white max-h-[88dvh] overflow-hidden">
                        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-200 bg-gray-50">
                            <div className="min-w-0">
                                <h3 className="font-bold text-gray-900 text-base truncate">
                                    Slip Gaji {MONTHS.find((m) => m.value === previewPayroll.period_month)?.label} {previewPayroll.period_year}
                                </h3>
                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                    {previewPayroll.user?.name} &bull; {previewPayroll.company?.name || previewPayroll.user?.company?.name || 'PT MEDICAL SOLUTION INDONESIA'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewPayroll(null)}
                                aria-label="Tutup pratinjau slip"
                                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors shrink-0"
                            >
                                <X className="w-4 h-4 sm:w-5 sm:h-5" />
                            </button>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs custom-scrollbar">
                            {(() => {
                                const jamLembur = getJamLembur(previewPayroll);
                                const { potonganKeterlambatan, potonganAbsen } = getLateAndAbsen(previewPayroll);
                                const coBpjs = getCompanyBpjsParts(previewPayroll);

                                return (
                                    <>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-1.5">
                                                <div className="font-bold text-gray-900 border-b border-gray-200 pb-1.5 uppercase tracking-wider">Penerimaan</div>
                                                <div className="flex justify-between text-gray-600"><span>Gaji Pokok</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.gaji_pokok)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Operasional</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.operasional)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Jam Lembur ({jamLembur} jam)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.lembur)}</strong></div>
                                                {Number(previewPayroll.tunjangan_jabatan || 0) > 0 && (
                                                    <div className="flex justify-between text-gray-600"><span>T. Jabatan</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.tunjangan_jabatan)}</strong></div>
                                                )}
                                                {Number(previewPayroll.thr || 0) > 0 && (
                                                    <div className="flex justify-between text-gray-600"><span>THR</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.thr)}</strong></div>
                                                )}
                                                <div className="flex justify-between border-t border-gray-200 pt-1.5 font-bold text-blue-700">
                                                    <span>Total Penerimaan</span><span className="tabular-nums">{formatRp(previewPayroll.total_penerimaan)}</span>
                                                </div>
                                            </div>

                                            <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-1.5">
                                                <div className="font-bold text-gray-900 border-b border-gray-200 pb-1.5 uppercase tracking-wider">Potongan</div>
                                                <div className="flex justify-between text-gray-600"><span>Keterlambatan ({previewPayroll.jumlah_terlambat || 0}x)</span><strong className="text-gray-900 tabular-nums">{formatRp(potonganKeterlambatan)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Iuran BPJS Kes ({previewPayroll.bpjs_kesehatan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.bpjs_kesehatan)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Iuran BPJS TK ({previewPayroll.bpjs_ketenagakerjaan_persen}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.bpjs_ketenagakerjaan)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Potongan Pinjaman</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.potongan_pinjaman)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Pajak</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.pajak)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Potongan Absen</span><strong className="text-gray-900 tabular-nums">{formatRp(potonganAbsen)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Piutang</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.piutang)}</strong></div>
                                                <div className="flex justify-between text-gray-600"><span>Potongan Lainnya</span><strong className="text-gray-900 tabular-nums">{formatRp(previewPayroll.potongan_lainnya)}</strong></div>
                                                <div className="flex justify-between border-t border-gray-200 pt-1.5 font-bold text-red-700">
                                                    <span>Total Potongan</span><span className="tabular-nums">{formatRp(previewPayroll.total_potongan)}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-2">
                                            <div className="flex justify-between items-center font-bold text-gray-900 border-b border-gray-200 pb-1.5">
                                                <span>Total BPJS Dibayarkan Perusahaan</span>
                                                <span className="tabular-nums">{formatRp(previewPayroll.total_bpjs_perusahaan)}</span>
                                            </div>
                                            {coBpjs.hasDetail ? (
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                                    <div><span className="text-gray-500 block">JKN ({coBpjs.jknPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkn)}</strong></div>
                                                    <div><span className="text-gray-500 block">JKK ({coBpjs.jkkPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkk)}</strong></div>
                                                    <div><span className="text-gray-500 block">JKM ({coBpjs.jkmPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jkm)}</strong></div>
                                                    <div><span className="text-gray-500 block">JHT ({coBpjs.jhtPct}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(coBpjs.jht)}</strong></div>
                                                </div>
                                            ) : (
                                                <div className="text-gray-600">
                                                    BPJS Kes ({previewPayroll.bpjs_kesehatan_perusahaan_persen}%): {formatRp(previewPayroll.bpjs_kesehatan_perusahaan)} | BPJS TK ({previewPayroll.bpjs_ketenagakerjaan_perusahaan_persen}%): {formatRp(previewPayroll.bpjs_ketenagakerjaan_perusahaan)}
                                                </div>
                                            )}
                                        </div>

                                        <div className="bg-gray-50 border border-gray-300 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                            <span className="font-bold text-emerald-900 uppercase tracking-wide">Total Diterima Karyawan (THP)</span>
                                            <span className="text-base font-extrabold text-emerald-800 tabular-nums whitespace-nowrap">{formatRp(previewPayroll.total_diterima)}</span>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-end gap-2">
                            <SecondaryButton type="button" onClick={() => setPreviewPayroll(null)} className="min-h-[42px]">
                                Tutup
                            </SecondaryButton>
                            <ExportDropdown
                                pdfRoute={route('salaries.slip.pdf', previewPayroll.id)}
                                defaultOrientation="portrait"
                                trigger={
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm"
                                    >
                                        <Download className="w-4 h-4" />
                                        Pratinjau &amp; Unduh PDF
                                    </button>
                                }
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}

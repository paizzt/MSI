import ExportDropdown from '@/Components/ExportDropdown';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router, Link } from '@inertiajs/react';
import {
    ClipboardList,
    Plus,
    Edit,
    Trash2,
    Package,
    Stethoscope,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    BarChart2,
    TrendingUp,
    PieChart,
    Table,
    Search,
    Calendar,
    MapPin,
    User as UserIcon,
    Building2,
    ArrowLeft,
    Tag,
    CreditCard,
} from 'lucide-react';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CustomSelect from '@/Components/CustomSelect';
import SearchableSelect from '@/Components/SearchableSelect';
import MultiSelect from '@/Components/MultiSelect';
import { ErrorBoundary } from '@/Components/ErrorBoundary';
import Swal from 'sweetalert2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    Tooltip as ChartTooltip,
    Legend as ChartLegend,
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    ChartTooltip,
    ChartLegend
);

const CHART_PALETTE = [
    '#1F6E43',
    '#19699B',
    '#9C1A1C',
    '#449558',
    '#308CC5',
    '#B45309',
    '#165C4A',
    '#BD2F33',
    '#13537C',
    '#475569',
];

const sanitizeNumericText = (raw) => {
    if (raw === null || raw === undefined) return '';
    return String(raw).replace(/[^0-9.,]/g, '');
};

const parseFlexibleNumber = (raw) => {
    if (raw === null || raw === undefined || raw === '') return 0;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;

    let str = String(raw).trim().replace(/[^0-9.,-]/g, '');
    if (str === '' || str === '-') return 0;

    const hasDot = str.includes('.');
    const hasComma = str.includes(',');

    if (hasDot && hasComma) {
        if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
            str = str.replace(/\./g, '').replace(',', '.');
        } else {
            str = str.replace(/,/g, '');
        }
    } else if (hasComma) {
        const commaCount = (str.match(/,/g) || []).length;
        if (commaCount > 1 || /^-?[1-9]\d{0,2},\d{3}$/.test(str)) {
            str = str.replace(/,/g, '');
        } else {
            str = str.replace(',', '.');
        }
    } else if (hasDot) {
        const dotCount = (str.match(/\./g) || []).length;
        if (dotCount > 1 || /^-?[1-9]\d{0,2}\.\d{3}$/.test(str)) {
            str = str.replace(/\./g, '');
        }
    }

    const num = parseFloat(str);
    return Number.isFinite(num) ? num : 0;
};

const parseRpToNumber = (str) => {
    if (!str) return 0;
    if (typeof str === 'number') return str;
    const s = str.toString().trim();
    if (/^-?\d+\.\d{1,2}$/.test(s)) return parseFloat(s);
    return parseFloat(s.replace(/Rp/gi, '').replace(/\./g, '').replace(/,/g, '.').replace(/ /g, '')) || 0;
};

const hasFraction = (num) => Math.abs(num - Math.round(num)) > 0.00001;

const formatIdNumber = (val) => {
    if (val === null || val === undefined || val === '') return '0';
    const rawNum = typeof val === 'number' ? val : parseFlexibleNumber(val);
    const rounded = Math.round(rawNum * 100) / 100;
    const digits = hasFraction(rounded) ? 2 : 0;
    return rounded.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const formatRupiah = (val) => {
    const rawNum = typeof val === 'number' ? val : parseFlexibleNumber(val);
    const rounded = Math.round((rawNum || 0) * 100) / 100;
    const digits = hasFraction(rounded) ? 2 : 0;
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(rounded);
};

const formatInitialNumberInput = (val) => {
    if (val === null || val === undefined || val === '') return '';
    const num = parseFloat(val);
    if (!Number.isFinite(num)) return String(val);
    const rounded = Math.round(num * 100) / 100;
    const digits = hasFraction(rounded) ? 2 : 0;
    return rounded.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const formatAxisRp = (value) => {
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    if (abs >= 1000000000) {
        return 'Rp ' + (num / 1000000000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M';
    }
    if (abs >= 1000000) {
        return 'Rp ' + (num / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' Jt';
    }
    if (abs >= 1000) {
        return 'Rp ' + (num / 1000).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + ' Rb';
    }
    return 'Rp ' + num.toLocaleString('id-ID');
};

const formatCompactRp = (value) => {
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    if (abs >= 1000000000) {
        const m = num / 1000000000;
        return 'Rp ' + (Math.abs(m) >= 10 ? m.toFixed(1) : m.toFixed(2)).replace('.', ',') + ' M';
    }
    if (abs >= 1000000) {
        const jt = num / 1000000;
        return 'Rp ' + (Math.abs(jt) >= 10 ? jt.toFixed(1) : jt.toFixed(2)).replace('.', ',') + ' Jt';
    }
    if (abs >= 1000) {
        return 'Rp ' + (num / 1000).toFixed(0) + ' Rb';
    }
    return 'Rp ' + num.toLocaleString('id-ID');
};

const getProgressMeta = (capaianStr) => {
    let perc = parseFloat(String(capaianStr || '0').replace(',', '.').replace('%', ''));
    if (Number.isNaN(perc)) perc = 0;
    const fillPerc = Math.min(Math.max(perc, 0), 100);

    if (perc < 34) {
        return { fillPerc, barColor: 'bg-red-600', badgeColor: 'bg-red-600 text-white' };
    }
    if (perc < 67) {
        return { fillPerc, barColor: 'bg-amber-600', badgeColor: 'bg-amber-600 text-white' };
    }
    return { fillPerc, barColor: 'bg-blue-600', badgeColor: 'bg-blue-600 text-white' };
};

const DesktopDetailView = ({ isDesktop, detailModal, onClose, renderDetailContent, children }) => {
    const detailRef = useRef(null);

    useEffect(() => {
        if (isDesktop && detailModal.isOpen && detailRef.current) {
            detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [isDesktop, detailModal.isOpen]);

    if (isDesktop && detailModal.isOpen) {
        return (
            <div ref={detailRef} className="scroll-mt-24 space-y-6 animate-panel-enter">
                <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 mb-6">
                    <div className="flex items-center gap-3 sm:gap-4 mb-5 border-b border-slate-200 pb-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2.5 bg-white text-slate-700 hover:text-blue-700 hover:bg-slate-100 rounded-xl shadow-sm transition-all border border-slate-300 shrink-0 cursor-pointer"
                            title="Kembali"
                            aria-label="Tutup detail"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <h3 className="text-lg sm:text-xl font-bold text-slate-900 min-w-0 break-words">
                            Detail {detailModal.title}
                        </h3>
                    </div>
                    <div className="custom-scrollbar max-h-[75vh] overflow-y-auto pr-1 sm:pr-2">
                        {renderDetailContent()}
                    </div>
                </div>
                {children}
            </div>
        );
    }

    return <>{children}</>;
};

export default function Index({
    auth,
    items,
    sales = [],
    outlets = [],
    companies = [],
    warehouseStocks = [],
    availableYears = [],
    filters = {},
    isMarketingRestricted = false,
    lockedSalesName = '',
    summary = {},
}) {
    const rows = Array.isArray(items) ? items : (Array.isArray(items?.data) ? items.data : []);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [detailModal, setDetailModal] = useState({ isOpen: false, title: '', type: '', data: null });
    const [isDesktop, setIsDesktop] = useState(typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
    const [bulanView, setBulanView] = useState('chart');
    const [chartFormat, setChartFormat] = useState('compact');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const handleResize = () => setIsDesktop(window.innerWidth >= 768);
            window.addEventListener('resize', handleResize);
            return () => window.removeEventListener('resize', handleResize);
        }
    }, []);

    useEffect(() => {
        if (!detailModal.isOpen) return;
        const onKey = (e) => {
            if (e.key === 'Escape') {
                setDetailModal((prev) => ({ ...prev, isOpen: false }));
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [detailModal.isOpen]);

    const [filterData, setFilterData] = useState({
        bulan: filters?.bulan
            ? (Array.isArray(filters.bulan) ? filters.bulan : String(filters.bulan).split(','))
                  .map((v) => String(v).trim())
                  .filter(Boolean)
            : [],
        tahun: filters?.tahun ? String(filters.tahun) : '',
        company_id: filters?.company_id
            ? (Array.isArray(filters.company_id) ? filters.company_id : String(filters.company_id).split(','))
                  .map((v) => String(v).trim())
                  .filter(Boolean)
            : [],
        jenis_barang: filters?.jenis_barang || '',
        metode_pembayaran: filters?.metode_pembayaran || '',
        outlet_id: filters?.outlet_id ? String(filters.outlet_id) : '',
        nama_sales: filters?.nama_sales || '',
        search: filters?.search || '',
    });

    const monthOptions = [
        { value: '1', label: 'Januari' },
        { value: '2', label: 'Februari' },
        { value: '3', label: 'Maret' },
        { value: '4', label: 'April' },
        { value: '5', label: 'Mei' },
        { value: '6', label: 'Juni' },
        { value: '7', label: 'Juli' },
        { value: '8', label: 'Agustus' },
        { value: '9', label: 'September' },
        { value: '10', label: 'Oktober' },
        { value: '11', label: 'November' },
        { value: '12', label: 'Desember' },
    ];

    const currentYear = new Date().getFullYear();
    const yearList = Array.isArray(availableYears) && availableYears.length > 0
        ? availableYears
        : Array.from({ length: 6 }, (_, i) => currentYear - i);
    const yearOptions = [
        { value: '', label: 'Semua Tahun' },
        ...yearList.map((y) => ({ value: String(y), label: String(y) })),
    ];

    const getQueryString = () => {
        const params = new URLSearchParams();
        Object.entries(filterData).forEach(([key, value]) => {
            if (Array.isArray(value)) {
                value.forEach((val) => params.append(`${key}[]`, val));
            } else if (value !== '' && value !== null && value !== undefined) {
                params.append(key, value);
            }
        });
        return params.toString();
    };

    const navigateWithFilters = (nextFilters) => {
        setFilterData(nextFilters);
        router.get(route('logistic-reports.index'), nextFilters, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleFilter = (e) => {
        if (e) e.preventDefault();
        navigateWithFilters(filterData);
    };

    const applyFilter = (key, value) => {
        navigateWithFilters({ ...filterData, [key]: value });
    };

    const resetFilter = () => {
        navigateWithFilters({
            bulan: [],
            tahun: '',
            company_id: [],
            jenis_barang: '',
            metode_pembayaran: '',
            outlet_id: '',
            nama_sales: isMarketingRestricted ? lockedSalesName : '',
            search: '',
        });
    };

    const hasActiveFilters = Boolean(
        filterData.bulan.length > 0 ||
            filterData.tahun ||
            filterData.company_id.length > 0 ||
            filterData.jenis_barang ||
            filterData.metode_pembayaran ||
            filterData.outlet_id ||
            (!isMarketingRestricted && filterData.nama_sales) ||
            filterData.search.trim()
    );

    const getTodayDate = () => {
        const today = new Date();
        return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    };

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors, transform } = useForm({
        tanggal: getTodayDate(),
        company_id: '',
        outlet_name: '',
        jenis_pelanggan: '',
        nama_sales: isMarketingRestricted ? lockedSalesName : '',
        no_faktur: '',
        id_paket: '',
        brand: '',
        warehouse_stock_id: '',
        nama_produk: '',
        qty: '',
        satuan: '',
        hna: '',
        subtotal: '',
        ppn_percentage: '11',
        ppn: '',
        total: '',
        grand_total: '',
        jenis_barang: '',
        metode_pembayaran: '',
    });

    useEffect(() => {
        const q = parseFlexibleNumber(data.qty);
        const h = parseFlexibleNumber(data.hna);
        const sub = Math.round(q * h * 100) / 100;

        if (sub !== parseFlexibleNumber(data.subtotal) || (data.qty === '' && data.hna === '' && data.subtotal !== '')) {
            setData((current) => ({ ...current, subtotal: data.qty === '' && data.hna === '' ? '' : sub }));
        }
    }, [data.qty, data.hna]);

    useEffect(() => {
        if (data.subtotal === '' && data.ppn_percentage === '') return;

        const subtotal = parseFlexibleNumber(data.subtotal);
        const ppnPercent = parseFlexibleNumber(data.ppn_percentage);
        const p = Math.round(subtotal * (ppnPercent / 100) * 100) / 100;
        const tot = Math.round((subtotal + p) * 100) / 100;

        if (p !== parseFlexibleNumber(data.ppn) || tot !== parseFlexibleNumber(data.total)) {
            setData((current) => ({ ...current, ppn: p, total: tot }));
        }
    }, [data.subtotal, data.ppn_percentage]);

    const openModal = (item = null) => {
        if (item) {
            setEditingItem(item);

            let ppnPercent = '11';
            if (Number(item.subtotal) > 0 && item.ppn !== null && item.ppn !== undefined) {
                const calcPct = Math.round((Number(item.ppn) / Number(item.subtotal)) * 10000) / 100;
                ppnPercent = String(calcPct).replace('.', ',');
            }

            setData({
                tanggal: item.tanggal || getTodayDate(),
                company_id: item.company_id || '',
                outlet_name: item.outlet ? item.outlet.name : '',
                jenis_pelanggan: item.jenis_pelanggan || '',
                nama_sales: item.nama_sales || '',
                no_faktur: item.no_faktur || '',
                id_paket: item.id_paket || '',
                brand: item.brand || '',
                warehouse_stock_id: item.warehouse_stock_id ? String(item.warehouse_stock_id) : '',
                nama_produk: item.nama_produk || '',
                qty: item.qty !== null && item.qty !== undefined ? String(item.qty) : '',
                satuan: item.satuan || '',
                hna: formatInitialNumberInput(item.hna),
                subtotal: item.subtotal !== null && item.subtotal !== undefined ? Number(item.subtotal) : '',
                ppn_percentage: ppnPercent,
                ppn: item.ppn !== null && item.ppn !== undefined ? Number(item.ppn) : '',
                total: item.total !== null && item.total !== undefined ? Number(item.total) : '',
                grand_total: item.grand_total || '',
                jenis_barang: item.jenis_barang || '',
                metode_pembayaran: item.metode_pembayaran ? String(item.metode_pembayaran).toUpperCase() : '',
            });
        } else {
            setEditingItem(null);
            reset();
            setTimeout(() => {
                setData((current) => ({
                    ...current,
                    tanggal: getTodayDate(),
                    ppn_percentage: '11',
                    nama_sales: isMarketingRestricted ? lockedSalesName : '',
                }));
            }, 0);
        }
        clearErrors();
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        reset();
        setEditingItem(null);
    };

    const stockOptions = useMemo(() => {
        return [
            { value: '', label: 'Input manual (tidak pilih stok gudang)' },
            ...(warehouseStocks || []).map((s) => ({
                value: String(s.id),
                label: `${s.name} (Stok: ${s.quantity ?? 0} ${s.unit || 'unit'})`,
            })),
        ];
    }, [warehouseStocks]);

    const selectedStock = useMemo(() => {
        if (!Array.isArray(warehouseStocks) || warehouseStocks.length === 0) return null;
        if (data.warehouse_stock_id) {
            const byId = warehouseStocks.find((s) => String(s.id) === String(data.warehouse_stock_id));
            if (byId) return byId;
        }
        const trimmedName = String(data.nama_produk || '').trim().toLowerCase();
        if (trimmedName !== '') {
            return warehouseStocks.find((s) => String(s.name || '').trim().toLowerCase() === trimmedName) || null;
        }
        return null;
    }, [warehouseStocks, data.warehouse_stock_id, data.nama_produk]);

    const stockPreviewMeta = useMemo(() => {
        if (!selectedStock) return null;
        const currentQty = Number(selectedStock.quantity || 0);
        const restoredPrev =
            editingItem && Number(editingItem.warehouse_stock_id) === Number(selectedStock.id)
                ? Number(editingItem.stock_deducted_qty || 0)
                : 0;
        const availableBeforeSale = currentQty + restoredPrev;
        const requestedQty = Math.max(0, Math.round(parseFlexibleNumber(data.qty)));
        const remaining = Math.max(0, availableBeforeSale - requestedQty);
        const exceedsStock = requestedQty > availableBeforeSale;
        return {
            availableBeforeSale,
            requestedQty,
            remaining,
            exceedsStock,
            unit: selectedStock.unit || data.satuan || 'unit',
        };
    }, [selectedStock, editingItem, data.qty, data.satuan]);

    const handleWarehouseStockSelect = (val) => {
        if (!val) {
            setData('warehouse_stock_id', '');
            return;
        }
        const stock = (warehouseStocks || []).find((s) => String(s.id) === String(val));
        if (!stock) {
            setData('warehouse_stock_id', '');
            return;
        }
        setData((current) => ({
            ...current,
            warehouse_stock_id: String(stock.id),
            nama_produk: stock.name || current.nama_produk,
            satuan: stock.unit || current.satuan,
            hna:
                current.hna === '' && Number(stock.price || 0) > 0
                    ? formatInitialNumberInput(stock.price)
                    : current.hna,
        }));
    };

    const handleNamaProdukChange = (value) => {
        const trimmed = String(value || '').trim().toLowerCase();
        const exactMatch =
            trimmed !== ''
                ? (warehouseStocks || []).find((s) => String(s.name || '').trim().toLowerCase() === trimmed)
                : null;
        setData((current) => ({
            ...current,
            nama_produk: value,
            warehouse_stock_id: exactMatch ? String(exactMatch.id) : '',
            satuan: exactMatch && !current.satuan && exactMatch.unit ? exactMatch.unit : current.satuan,
        }));
    };

    const submit = (e) => {
        e.preventDefault();

        transform((formData) => ({
            ...formData,
            hna: formData.hna === '' ? '' : parseFlexibleNumber(formData.hna),
            subtotal: formData.subtotal === '' ? '' : parseFlexibleNumber(formData.subtotal),
            ppn: formData.ppn === '' ? '' : parseFlexibleNumber(formData.ppn),
            total: formData.total === '' ? '' : parseFlexibleNumber(formData.total),
        }));

        if (editingItem) {
            put(route('logistic-reports.update', editingItem.id), {
                onSuccess: () => {
                    closeModal();
                    Swal.fire({
                        icon: 'success',
                        title: 'Berhasil',
                        text: 'Data penjualan berhasil diperbarui.',
                        timer: 1500,
                        showConfirmButton: false,
                    });
                },
            });
        } else {
            post(route('logistic-reports.store'), {
                onSuccess: () => {
                    closeModal();
                    Swal.fire({
                        icon: 'success',
                        title: 'Berhasil',
                        text: 'Data penjualan baru berhasil ditambahkan.',
                        timer: 1500,
                        showConfirmButton: false,
                    });
                },
            });
        }
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus data penjualan?',
            text: 'Data yang dihapus tidak dapat dikembalikan. Jika terhubung dengan Stok Gudang, stok akan dikembalikan otomatis.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('logistic-reports.destroy', id), {
                    onSuccess: () => {
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus',
                            text: 'Data berhasil dihapus.',
                            timer: 1500,
                            showConfirmButton: false,
                        });
                    },
                });
            }
        });
    };

    const handleCardKeyDown = (e, onActivate) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onActivate();
        }
    };

    const openMonthlyDetail = () => {
        const hasData =
            (summary?.target_detail && Object.keys(summary.target_detail).length > 0) ||
            (summary?.pt_penjualan_bulan_ini && Object.keys(summary.pt_penjualan_bulan_ini).length > 0) ||
            (summary?.sales_penjualan_bulan_ini && Object.keys(summary.sales_penjualan_bulan_ini).length > 0);
        if (!hasData) return;
        setDetailModal({
            isOpen: true,
            title: 'Target Bulanan',
            type: 'target',
            data: summary?.target_detail || {},
        });
    };

    const openAnnualDetail = () => {
        const hasData =
            (summary?.target_tahunan_detail && Object.keys(summary.target_tahunan_detail).length > 0) ||
            (summary?.pt_penjualan_tahunan && Object.keys(summary.pt_penjualan_tahunan).length > 0) ||
            (summary?.sales_penjualan_tahunan && Object.keys(summary.sales_penjualan_tahunan).length > 0);
        if (!hasData) return;
        setDetailModal({
            isOpen: true,
            title: 'Target Tahunan',
            type: 'target',
            data: summary?.target_tahunan_detail || {},
        });
    };

    const renderDetailContent = () => {
        const ptData =
            detailModal.type === 'target' && detailModal.title === 'Target Bulanan'
                ? summary?.pt_penjualan_bulan_ini || summary?.pt_penjualan_detail
                : detailModal.type === 'target' && detailModal.title === 'Target Tahunan'
                  ? summary?.pt_penjualan_tahunan || summary?.pt_penjualan_detail
                  : null;
        const ptTitle =
            detailModal.title === 'Target Bulanan'
                ? 'Total Penjualan per PT (Bulan Terpilih)'
                : 'Total Penjualan per PT (Tahunan)';

        const salesData =
            detailModal.type === 'target' && detailModal.title === 'Target Bulanan'
                ? summary?.sales_penjualan_bulan_ini || summary?.penjualan_detail
                : detailModal.type === 'target' && detailModal.title === 'Target Tahunan'
                  ? summary?.sales_penjualan_tahunan || summary?.penjualan_detail
                  : null;
        const salesTitle =
            detailModal.title === 'Target Bulanan'
                ? 'Total Penjualan per Sales (Bulan Terpilih)'
                : 'Total Penjualan per Sales (Tahunan)';

        const hasPrimaryData = detailModal.data && Object.keys(detailModal.data).length > 0;
        const hasAny =
            hasPrimaryData ||
            (ptData && Object.keys(ptData).length > 0) ||
            (salesData && Object.keys(salesData).length > 0);

        if (!hasAny) {
            return (
                <div className="text-center py-8 text-sm text-slate-600">
                    Tidak ada detail data yang tersedia.
                </div>
            );
        }

        let totalValue = null;
        if (detailModal.type === 'target') {
            totalValue =
                detailModal.title === 'Target Bulanan'
                    ? summary?.total_penjualan_bulan_ini
                    : summary?.total_penjualan;
        } else if (detailModal.type === 'outlet') {
            totalValue = summary?.total_outlet || summary?.total_penjualan_filtered;
        } else if (detailModal.type === 'produk') {
            totalValue = summary?.total_produk || summary?.total_penjualan_filtered;
        }

        return (
            <div className="space-y-4">
                {totalValue && (
                    <div className="flex flex-wrap justify-between items-center p-3.5 sm:p-4 bg-[#0D281D] rounded-xl border border-[#184432] gap-2">
                        <span className="font-bold text-blue-100 text-xs sm:text-base shrink-0">
                            Total Keseluruhan
                        </span>
                        <span className="font-bold text-white text-sm sm:text-lg text-right break-words tabular-nums">
                            {totalValue}
                        </span>
                    </div>
                )}

                {ptData && Object.keys(ptData).length > 0 && (
                    <div className="pb-4 border-b border-dashed border-slate-200">
                        <h4 className="text-sm font-bold text-slate-900 mb-3 px-1">{ptTitle}</h4>
                        <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-slate-600 uppercase tracking-wider px-3 pb-2 border-b border-slate-200">
                            <span>Nama PT</span>
                            <span>Total (Rp)</span>
                        </div>
                        <div className="space-y-2 mt-2.5 max-h-[45vh] overflow-y-auto pr-1 custom-scrollbar">
                            {Object.entries(ptData).map(([key, value], idx) => (
                                <div
                                    key={key}
                                    className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors gap-1.5 sm:gap-3"
                                >
                                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                            {idx + 1}
                                        </div>
                                        <div className="text-xs sm:text-sm font-semibold text-slate-900 break-words leading-snug">
                                            {key}
                                        </div>
                                    </div>
                                    <span className="text-xs sm:text-sm font-bold text-slate-900 shrink-0 text-right tabular-nums pl-8 sm:pl-0">
                                        {value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {salesData && Object.keys(salesData).length > 0 && (
                    <div className="pb-4 border-b border-dashed border-slate-200">
                        <h4 className="text-sm font-bold text-slate-900 mb-3 px-1">{salesTitle}</h4>
                        <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-slate-600 uppercase tracking-wider px-3 pb-2 border-b border-slate-200">
                            <span>Nama Sales</span>
                            <span>Total (Rp)</span>
                        </div>
                        <div className="space-y-2 mt-2.5 max-h-[45vh] overflow-y-auto pr-1 custom-scrollbar">
                            {Object.entries(salesData).map(([key, value], idx) => (
                                <div
                                    key={key}
                                    className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors gap-1.5 sm:gap-3"
                                >
                                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                        <div className="w-6 h-6 rounded-full bg-msi-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                            {idx + 1}
                                        </div>
                                        <div className="text-xs sm:text-sm font-semibold text-slate-900 break-words leading-snug">
                                            {key}
                                        </div>
                                    </div>
                                    <span className="text-xs sm:text-sm font-bold text-slate-900 shrink-0 text-right tabular-nums pl-8 sm:pl-0">
                                        {value}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {hasPrimaryData && (
                    <div>
                        <h4 className="text-sm font-bold text-slate-900 mb-3 px-1">
                            {detailModal.type === 'target'
                                ? 'Rincian Target & Capaian'
                                : detailModal.type === 'outlet'
                                  ? 'Peringkat Outlet Teratas (Top 15)'
                                  : 'Peringkat Produk Terlaris (Top 15)'}
                        </h4>
                        <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-slate-600 uppercase tracking-wider px-3 pb-2 border-b border-slate-200 gap-2">
                            <span>
                                {detailModal.type === 'target'
                                    ? 'Nama PT / Sales'
                                    : detailModal.type === 'outlet'
                                      ? 'Nama Outlet'
                                      : 'Nama Produk'}
                            </span>
                            <span className="text-right">
                                {detailModal.type === 'target' ? 'Realisasi (% Capaian)' : 'Total (Rp)'}
                            </span>
                        </div>
                        <div className="space-y-2.5 mt-3 max-h-[55vh] overflow-y-auto pr-1 custom-scrollbar">
                            {detailModal.type === 'outlet' || detailModal.type === 'produk'
                                ? Object.entries(detailModal.data || {}).map(([key, value], idx) => (
                                      <div
                                          key={key}
                                          className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-sm"
                                      >
                                          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start border-b border-slate-100 pb-3 mb-3 gap-2">
                                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                                  <div
                                                      className={`w-6 h-6 rounded-full ${
                                                          detailModal.type === 'outlet'
                                                              ? 'bg-blue-600 text-white'
                                                              : 'bg-[#0D281D] text-white'
                                                      } flex items-center justify-center text-xs font-bold shrink-0`}
                                                  >
                                                      {idx + 1}
                                                  </div>
                                                  <div className="min-w-0 flex-1">
                                                      <h5 className="font-bold text-slate-900 text-xs sm:text-sm break-words leading-snug">
                                                          {key}
                                                      </h5>
                                                      {detailModal.type === 'produk' &&
                                                          typeof value === 'object' &&
                                                          value?.qty !== undefined && (
                                                              <p className="text-[11px] text-slate-600 mt-0.5 break-words">
                                                                  Qty:{' '}
                                                                  <span className="font-semibold text-slate-800 tabular-nums">
                                                                      {Number(value?.qty || 0).toLocaleString('id-ID')}{' '}
                                                                      {value?.satuan || ''}
                                                                  </span>
                                                                  {value?.count && (
                                                                      <span className="ml-2 text-slate-600">
                                                                          ({value.count} transaksi)
                                                                      </span>
                                                                  )}
                                                              </p>
                                                          )}
                                                      {detailModal.type === 'outlet' &&
                                                          typeof value === 'object' &&
                                                          value?.count && (
                                                              <p className="text-[11px] text-slate-600 mt-0.5">
                                                                  {value.count} transaksi
                                                              </p>
                                                          )}
                                                  </div>
                                              </div>
                                              <span className="font-bold text-blue-700 text-xs sm:text-sm shrink-0 text-right tabular-nums pl-8 sm:pl-0">
                                                  {typeof value === 'object' ? value?.total_formatted || '-' : value}
                                              </span>
                                          </div>
                                          {typeof value === 'object' && (value?.pt || value?.bulan) && (
                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                                                  {value?.pt && Object.keys(value.pt).length > 0 && (
                                                      <div className="min-w-0">
                                                          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                                              Berdasarkan PT
                                                          </p>
                                                          <div className="space-y-1">
                                                              {Object.entries(value.pt).map(([pt, val]) => (
                                                                  <div
                                                                      key={pt}
                                                                      className="flex justify-between gap-2 text-[11px] sm:text-xs"
                                                                  >
                                                                      <span className="text-slate-600 truncate min-w-0" title={pt}>
                                                                          {pt}
                                                                      </span>
                                                                      <span className="font-semibold text-slate-900 shrink-0 tabular-nums">
                                                                          {val}
                                                                      </span>
                                                                  </div>
                                                              ))}
                                                          </div>
                                                      </div>
                                                  )}
                                                  {value?.bulan && Object.keys(value.bulan).length > 0 && (
                                                      <div className="min-w-0">
                                                          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                                              Berdasarkan Bulan
                                                          </p>
                                                          <div className="space-y-1">
                                                              {Object.entries(value.bulan).map(([bln, val]) => (
                                                                  <div
                                                                      key={bln}
                                                                      className="flex justify-between gap-2 text-[11px] sm:text-xs"
                                                                  >
                                                                      <span className="text-slate-600 truncate min-w-0" title={bln}>
                                                                          {bln}
                                                                      </span>
                                                                      <span className="font-semibold text-slate-900 shrink-0 tabular-nums">
                                                                          {val}
                                                                      </span>
                                                                  </div>
                                                              ))}
                                                          </div>
                                                      </div>
                                                  )}
                                              </div>
                                          )}
                                      </div>
                                  ))
                                : Object.entries(detailModal.data || {}).map(([key, value], idx) => (
                                      <div
                                          key={key}
                                          className="flex flex-col sm:flex-row sm:justify-between sm:items-center p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors gap-1.5 sm:gap-3"
                                      >
                                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                              <div className="w-6 h-6 rounded-full bg-[#0D281D] text-white flex items-center justify-center text-xs font-bold shrink-0">
                                                  {idx + 1}
                                              </div>
                                              <div className="text-xs sm:text-sm font-semibold text-slate-900 break-words leading-snug">
                                                  {key}
                                              </div>
                                          </div>
                                          <span className="text-xs sm:text-sm font-bold text-slate-900 shrink-0 text-right tabular-nums pl-8 sm:pl-0">
                                              {value}
                                          </span>
                                      </div>
                                  ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const renderAnalyticsCharts = () => {
        const dataBulan =
            summary?.bulan_detail && Object.keys(summary.bulan_detail).length > 0
                ? Object.entries(summary.bulan_detail).map(([name, val]) => ({
                      name,
                      Penjualan: parseRpToNumber(val),
                  }))
                : [];

        const dataSales =
            !isMarketingRestricted && summary?.penjualan_detail && Object.keys(summary.penjualan_detail).length > 0
                ? Object.entries(summary.penjualan_detail)
                      .map(([name, val]) => ({
                          name,
                          Penjualan: parseRpToNumber(val),
                      }))
                      .slice(0, 10)
                : [];

        const dataBrand =
            summary?.brand_detail && Object.keys(summary.brand_detail).length > 0
                ? Object.entries(summary.brand_detail)
                      .map(([name, val], index) => ({
                          name,
                          Penjualan: parseRpToNumber(val),
                          color: CHART_PALETTE[index % CHART_PALETTE.length],
                      }))
                      .slice(0, 10)
                : [];

        if (dataBulan.length === 0 && dataSales.length === 0 && dataBrand.length === 0) {
            return null;
        }

        const maxBulanPenjualan = dataBulan.length > 0 ? Math.max(...dataBulan.map((d) => d.Penjualan), 1) : 1;

        const pieOptions = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        font: { size: 11 },
                        boxWidth: 12,
                        padding: 10,
                    },
                },
                tooltip: {
                    callbacks: {
                        label: (context) => ' ' + formatRupiah(context.raw),
                    },
                },
            },
        };

        const bulanMinWidth =
            chartFormat === 'full'
                ? `${Math.max(dataBulan.length * 118, 760)}px`
                : !isDesktop
                  ? `${Math.max(dataBulan.length * 70, 560)}px`
                  : dataBulan.length > 8
                    ? `${Math.max(dataBulan.length * 76, 720)}px`
                    : '100%';

        return (
            <div className="flex flex-col gap-5 sm:gap-6">
                {dataBulan.length > 0 && (
                    <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 w-full min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-3 border-b border-slate-200 gap-2.5">
                            <h4 className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2 min-w-0">
                                <TrendingUp className="w-5 h-5 text-blue-600 shrink-0" />
                                <span className="truncate">Penjualan Per Bulan</span>
                            </h4>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                                {bulanView === 'chart' && (
                                    <button
                                        type="button"
                                        onClick={() => setChartFormat((prev) => (prev === 'compact' ? 'full' : 'compact'))}
                                        className="text-xs px-3 py-1.5 min-h-[38px] bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl font-semibold transition-colors border border-slate-200 whitespace-nowrap cursor-pointer"
                                    >
                                        {chartFormat === 'compact' ? 'Label: Singkat (M/Jt)' : 'Label: Penuh (Rp)'}
                                    </button>
                                )}

                                <div className="inline-flex p-0.5 bg-slate-100 rounded-xl text-xs font-semibold border border-slate-200">
                                    <button
                                        type="button"
                                        onClick={() => setBulanView('chart')}
                                        className={`px-3 py-1.5 min-h-[36px] rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                            bulanView === 'chart'
                                                ? 'bg-white text-blue-700 shadow-sm'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        <BarChart2 className="w-3.5 h-3.5" /> Grafik
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulanView('table')}
                                        className={`px-3 py-1.5 min-h-[36px] rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                                            bulanView === 'table'
                                                ? 'bg-white text-blue-700 shadow-sm'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        <Table className="w-3.5 h-3.5" /> Rincian
                                    </button>
                                </div>
                            </div>
                        </div>

                        {bulanView === 'table' ? (
                            <div className="space-y-2.5">
                                <div className="flex justify-between items-center text-xs font-bold text-slate-600 uppercase tracking-wider px-2 pb-1.5 border-b border-slate-200">
                                    <span>Bulan</span>
                                    <span>Total Penjualan</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                                    {dataBulan.map((item, idx) => {
                                        const percentOfMax =
                                            maxBulanPenjualan > 0 ? (item.Penjualan / maxBulanPenjualan) * 100 : 0;
                                        return (
                                            <div
                                                key={item.name}
                                                className="p-3 rounded-xl border bg-slate-50 hover:bg-slate-100 border-slate-200 transition-colors"
                                            >
                                                <div className="flex justify-between items-center gap-2 mb-1.5">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 bg-blue-600 text-white">
                                                            {idx + 1}
                                                        </div>
                                                        <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                                                            {item.name}
                                                        </span>
                                                    </div>
                                                    <span className="font-extrabold text-xs sm:text-sm text-blue-700 text-right tabular-nums shrink-0">
                                                        {formatRupiah(item.Penjualan)}
                                                    </span>
                                                </div>
                                                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-blue-600"
                                                        style={{ width: `${percentOfMax}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="w-full overflow-x-auto custom-scrollbar pb-2">
                                <div className="h-64 sm:h-72 lg:h-80" style={{ minWidth: bulanMinWidth }}>
                                    <Bar
                                        plugins={[ChartDataLabels]}
                                        data={{
                                            labels: dataBulan.map((d) => d.name),
                                            datasets: [
                                                {
                                                    data: dataBulan.map((d) => d.Penjualan),
                                                    backgroundColor: '#1F6E43',
                                                    borderRadius: 6,
                                                    maxBarThickness: 56,
                                                },
                                            ],
                                        }}
                                        options={{
                                            responsive: true,
                                            maintainAspectRatio: false,
                                            plugins: {
                                                legend: { display: false },
                                                datalabels: {
                                                    anchor: 'end',
                                                    align: 'top',
                                                    offset: 2,
                                                    color: '#185835',
                                                    font: { weight: 'bold', size: chartFormat === 'full' ? 9 : 10 },
                                                    formatter: (value) => {
                                                        if (!value || value === 0) return '';
                                                        if (chartFormat === 'compact') {
                                                            return formatCompactRp(value);
                                                        }
                                                        return formatRupiah(value);
                                                    },
                                                },
                                                tooltip: {
                                                    callbacks: {
                                                        label: (context) => formatRupiah(context.raw),
                                                    },
                                                },
                                            },
                                            layout: {
                                                padding: { top: 30, left: 4, right: 8 },
                                            },
                                            scales: {
                                                x: {
                                                    grid: { display: false },
                                                    ticks: {
                                                        font: { size: !isDesktop ? 10 : 11 },
                                                        color: '#475569',
                                                        maxRotation: !isDesktop ? 40 : 0,
                                                        autoSkip: false,
                                                    },
                                                },
                                                y: {
                                                    grid: { color: '#f1f5f9', drawBorder: false },
                                                    border: { display: false },
                                                    ticks: {
                                                        font: { size: !isDesktop ? 10 : 11 },
                                                        color: '#475569',
                                                        callback: formatAxisRp,
                                                    },
                                                },
                                            },
                                        }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {(dataSales.length > 0 || dataBrand.length > 0) && (
                    <div
                        className={`grid grid-cols-1 ${
                            dataSales.length > 0 && dataBrand.length > 0 ? 'lg:grid-cols-2' : ''
                        } gap-5 sm:gap-6`}
                    >
                        {dataSales.length > 0 && (
                            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 min-w-0">
                                <h4 className="font-bold text-sm sm:text-base text-slate-900 mb-4 flex items-center gap-2">
                                    <PieChart className="w-5 h-5 text-blue-600 shrink-0" />
                                    <span className="truncate">Top 10 Penjualan per Sales</span>
                                </h4>
                                <div className="h-72 sm:h-80 w-full flex items-center justify-center">
                                    <Pie
                                        data={{
                                            labels: dataSales.map((d) => d.name),
                                            datasets: [
                                                {
                                                    data: dataSales.map((d) => d.Penjualan),
                                                    backgroundColor: CHART_PALETTE,
                                                    borderWidth: 2,
                                                    borderColor: '#ffffff',
                                                },
                                            ],
                                        }}
                                        options={pieOptions}
                                    />
                                </div>
                            </div>
                        )}

                        {dataBrand.length > 0 && (
                            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-200 min-w-0">
                                <h4 className="font-bold text-sm sm:text-base text-slate-900 mb-4 flex items-center gap-2">
                                    <Tag className="w-5 h-5 text-blue-600 shrink-0" />
                                    <span className="truncate">Penjualan per Brand</span>
                                </h4>
                                <div className="h-72 sm:h-80 w-full flex items-center justify-center">
                                    <Pie
                                        data={{
                                            labels: dataBrand.map((d) => d.name),
                                            datasets: [
                                                {
                                                    data: dataBrand.map((d) => d.Penjualan),
                                                    backgroundColor: dataBrand.map((d) => d.color),
                                                    borderWidth: 2,
                                                    borderColor: '#ffffff',
                                                    hoverOffset: 4,
                                                },
                                            ],
                                        }}
                                        options={pieOptions}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const monthlyMeta = getProgressMeta(summary?.capaian_target);
    const annualMeta = getProgressMeta(summary?.capaian_tahunan);

    return (
        <ErrorBoundary>
            <AuthenticatedLayout
                user={auth.user}
                header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Penjualan</h2>}
            >
                <Head title="Penjualan" />

                <div className="pb-6 pt-0 space-y-5 sm:space-y-6">
                    {/* Top Action Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2 min-w-0">
                                <BarChart2 className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 shrink-0" />
                                <span className="truncate">Ringkasan &amp; Data Penjualan</span>
                            </h3>
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto">
                            <div className="w-full sm:w-auto [&>div]:w-full sm:[&>div]:w-auto [&_button]:w-full sm:[&_button]:w-auto [&_button]:justify-center">
                                <ExportDropdown
                                    pdfRoute={`${route('logistic-reports.export.pdf')}?${getQueryString()}`}
                                    excelRoute={`${route('logistic-reports.export.excel')}?${getQueryString()}`}
                                    availableColumns={[
                                        'No',
                                        'Nama PT',
                                        'Pelanggan',
                                        'Jenis',
                                        'Tanggal',
                                        'Sales Name',
                                        'No Faktur',
                                        'ID PAKET',
                                        'BRAND',
                                        'Nama Produk',
                                        'Qty',
                                        'Satuan',
                                        'HNA',
                                        'Subtotal',
                                        'PPN',
                                        'Total',
                                        'Grand Total',
                                        'Jenis Brg',
                                        'Pembayaran',
                                    ]}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => openModal()}
                                className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                            >
                                <Plus className="w-4 h-4 shrink-0" />
                                Tambah Data
                            </button>
                        </div>
                    </div>

                    {/* Top Filter Bar (Mirrors Dashboard Laporan) */}
                    <div className="bg-white p-3.5 sm:p-4 lg:p-5 rounded-2xl shadow-sm border border-slate-200 relative z-30">
                        <form
                            onSubmit={handleFilter}
                            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 items-start"
                        >
                            <div className="relative z-40 min-w-0 sm:col-span-1 lg:col-span-3">
                                <MultiSelect
                                    options={monthOptions}
                                    value={filterData.bulan}
                                    onChange={(val) => applyFilter('bulan', val)}
                                    icon={Calendar}
                                    placeholder="Semua Bulan"
                                />
                            </div>

                            <div className="relative z-30 min-w-0 sm:col-span-1 lg:col-span-2">
                                <CustomSelect
                                    options={yearOptions}
                                    value={filterData.tahun}
                                    onChange={(val) => applyFilter('tahun', val)}
                                    icon={Calendar}
                                    searchable={false}
                                    placeholder="Semua Tahun"
                                />
                            </div>

                            <div className="relative z-20 min-w-0 sm:col-span-2 lg:col-span-4">
                                <MultiSelect
                                    options={(companies || []).map((c) => ({ value: c.id.toString(), label: c.name }))}
                                    value={filterData.company_id}
                                    onChange={(val) => applyFilter('company_id', val)}
                                    icon={Building2}
                                    placeholder="Semua PT"
                                />
                            </div>

                            {!isMarketingRestricted && (
                                <div className="relative z-20 min-w-0 sm:col-span-1 lg:col-span-3">
                                    <CustomSelect
                                        options={[
                                            { value: '', label: 'Semua Sales' },
                                            ...(sales || []).map((s) => ({ value: s.name, label: s.name })),
                                        ]}
                                        value={filterData.nama_sales}
                                        onChange={(val) => applyFilter('nama_sales', val)}
                                        icon={UserIcon}
                                        placeholder="Semua Sales"
                                    />
                                </div>
                            )}

                            <div className="relative z-10 min-w-0 sm:col-span-1 lg:col-span-2">
                                <CustomSelect
                                    options={[
                                        { value: '', label: 'Semua Jenis Barang' },
                                        { value: 'BMHP', label: 'BMHP' },
                                        { value: 'ALAT', label: 'ALAT' },
                                    ]}
                                    value={filterData.jenis_barang}
                                    onChange={(val) => applyFilter('jenis_barang', val)}
                                    icon={Package}
                                    searchable={false}
                                    placeholder="Semua Jenis"
                                />
                            </div>

                            <div className="relative z-10 min-w-0 sm:col-span-1 lg:col-span-2">
                                <CustomSelect
                                    options={[
                                        { value: '', label: 'Semua Pembayaran' },
                                        { value: 'CASH', label: 'Cash' },
                                        { value: 'KREDIT', label: 'Kredit' },
                                    ]}
                                    value={filterData.metode_pembayaran}
                                    onChange={(val) => applyFilter('metode_pembayaran', val)}
                                    icon={CreditCard}
                                    searchable={false}
                                    placeholder="Pembayaran"
                                />
                            </div>

                            <div className="relative z-10 min-w-0 sm:col-span-2 lg:col-span-4">
                                <CustomSelect
                                    options={[
                                        { value: '', label: 'Semua Pelanggan / Outlet' },
                                        ...(outlets || []).map((o) => ({ value: o.id.toString(), label: o.name })),
                                    ]}
                                    value={filterData.outlet_id}
                                    onChange={(val) => applyFilter('outlet_id', val)}
                                    icon={MapPin}
                                    placeholder="Semua Pelanggan"
                                />
                            </div>

                            <div className="flex items-center gap-2 min-w-0 sm:col-span-2 lg:col-span-4">
                                <div className="relative flex-1 min-w-0">
                                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <TextInput
                                        type="text"
                                        className="w-full min-h-[44px] pl-9 pr-3 rounded-xl text-sm"
                                        value={filterData.search}
                                        onChange={(e) => setFilterData({ ...filterData, search: e.target.value })}
                                        placeholder="Cari outlet, produk, brand, faktur..."
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="bg-blue-600 text-white px-4 py-2.5 min-h-[44px] rounded-xl hover:bg-blue-700 transition-colors shadow-sm flex items-center justify-center font-bold text-sm shrink-0 cursor-pointer"
                                >
                                    Cari
                                </button>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={resetFilter}
                                        title="Reset semua filter"
                                        aria-label="Reset semua filter"
                                        className="min-w-[44px] min-h-[44px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    {/* 4 Main Dashboard KPI Cards (Exact Mirror of Dashboard Laporan -> Logistik) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={openMonthlyDetail}
                            onKeyDown={(e) => handleCardKeyDown(e, openMonthlyDetail)}
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col justify-between transition-colors hover:border-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer min-w-0"
                        >
                            <div>
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-semibold text-slate-600">Penjualan Bulanan</p>
                                        {summary?.monthly_period_label && (
                                            <p className="text-[11px] text-slate-500 truncate">{summary.monthly_period_label}</p>
                                        )}
                                    </div>
                                    <span
                                        className={`text-xs font-bold px-2 py-0.5 rounded-md shrink-0 tabular-nums ${monthlyMeta.badgeColor}`}
                                    >
                                        {summary?.capaian_target || '0%'}
                                    </span>
                                </div>
                                <div className="mt-2.5">
                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
                                        <span className="text-xs font-medium text-slate-500">Target:</span>
                                        <span className="text-xs sm:text-sm font-bold text-slate-700 tabular-nums">
                                            {summary?.target_bulanan || 'Tanpa Target'}
                                        </span>
                                    </div>
                                    <h4
                                        className="text-lg sm:text-xl xl:text-lg 2xl:text-xl leading-snug break-words font-extrabold text-blue-700 tabular-nums"
                                        title={summary?.total_penjualan_bulan_ini || 'Rp 0'}
                                    >
                                        {summary?.total_penjualan_bulan_ini || 'Rp 0'}
                                    </h4>
                                </div>
                            </div>
                            <div className="mt-3 w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full transition-[width] duration-500 ease-snappy ${monthlyMeta.barColor}`}
                                    style={{ width: `${monthlyMeta.fillPerc}%` }}
                                />
                            </div>
                        </div>

                        <div
                            role="button"
                            tabIndex={0}
                            onClick={openAnnualDetail}
                            onKeyDown={(e) => handleCardKeyDown(e, openAnnualDetail)}
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col justify-between transition-colors hover:border-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer min-w-0"
                        >
                            <div>
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-semibold text-slate-600">Penjualan Tahunan</p>
                                        {summary?.annual_period_label && (
                                            <p className="text-[11px] text-slate-500 truncate">{summary.annual_period_label}</p>
                                        )}
                                    </div>
                                    <span
                                        className={`text-xs font-bold px-2 py-0.5 rounded-md shrink-0 tabular-nums ${annualMeta.badgeColor}`}
                                    >
                                        {summary?.capaian_tahunan || '-'}
                                    </span>
                                </div>
                                <div className="mt-2.5">
                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
                                        <span className="text-xs font-medium text-slate-500">Target:</span>
                                        <span className="text-xs sm:text-sm font-bold text-slate-700 tabular-nums">
                                            {summary?.target_tahunan || 'Tanpa Target'}
                                        </span>
                                    </div>
                                    <h4
                                        className="text-lg sm:text-xl xl:text-lg 2xl:text-xl leading-snug break-words font-extrabold text-slate-900 tabular-nums"
                                        title={summary?.total_penjualan || 'Rp 0'}
                                    >
                                        {summary?.total_penjualan || 'Rp 0'}
                                    </h4>
                                </div>
                            </div>
                            <div className="mt-3 w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full transition-[width] duration-500 ease-snappy ${annualMeta.barColor}`}
                                    style={{ width: `${annualMeta.fillPerc}%` }}
                                />
                            </div>
                        </div>

                        <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                setDetailModal({
                                    isOpen: true,
                                    title: 'Top Outlet',
                                    type: 'outlet',
                                    data: summary?.outlet_detail || {},
                                })
                            }
                            onKeyDown={(e) =>
                                handleCardKeyDown(e, () =>
                                    setDetailModal({
                                        isOpen: true,
                                        title: 'Top Outlet',
                                        type: 'outlet',
                                        data: summary?.outlet_detail || {},
                                    })
                                )
                            }
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col justify-between transition-colors cursor-pointer hover:border-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 min-w-0"
                        >
                            <div className="mb-3">
                                <p className="text-xs sm:text-sm font-semibold text-slate-600">Top Outlet</p>
                                <h4
                                    className="text-base sm:text-lg xl:text-base 2xl:text-lg leading-snug break-words font-bold text-slate-900 mt-1"
                                    title={summary?.top_outlet || '-'}
                                >
                                    {summary?.top_outlet || '-'}
                                </h4>
                            </div>
                            <p className="text-xs text-slate-600 tabular-nums">
                                {summary?.top_outlet_count > 0
                                    ? `${summary.top_outlet_count} transaksi tercatat`
                                    : 'Outlet dengan nilai penjualan tertinggi'}
                            </p>
                        </div>

                        <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                                setDetailModal({
                                    isOpen: true,
                                    title: 'Top Produk',
                                    type: 'produk',
                                    data: summary?.produk_detail || {},
                                })
                            }
                            onKeyDown={(e) =>
                                handleCardKeyDown(e, () =>
                                    setDetailModal({
                                        isOpen: true,
                                        title: 'Top Produk',
                                        type: 'produk',
                                        data: summary?.produk_detail || {},
                                    })
                                )
                            }
                            className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col justify-between transition-colors cursor-pointer hover:border-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 min-w-0"
                        >
                            <div className="mb-3">
                                <p className="text-xs sm:text-sm font-semibold text-slate-600">Top Produk</p>
                                <h4
                                    className="text-base sm:text-lg xl:text-base 2xl:text-lg leading-snug break-words font-bold text-slate-900 mt-1"
                                    title={summary?.top_produk || '-'}
                                >
                                    {summary?.top_produk || '-'}
                                </h4>
                            </div>
                            <p className="text-xs text-slate-600 tabular-nums">
                                {summary?.top_produk_count > 0
                                    ? `${summary.top_produk_count} transaksi tercatat`
                                    : 'Produk dengan nilai penjualan tertinggi'}
                            </p>
                        </div>
                    </div>

                    {/* Quick Jenis Barang Filter Cards (BMHP / ALAT / Semua) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <button
                            type="button"
                            onClick={() => applyFilter('jenis_barang', '')}
                            className={`text-left bg-white rounded-2xl px-4 py-3.5 shadow-sm border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                filterData.jenis_barang === ''
                                    ? 'border-blue-600 ring-1 ring-blue-600'
                                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                        filterData.jenis_barang === ''
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                                    }`}
                                >
                                    <ClipboardList className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600">
                                        Total Terfilter ({summary?.total_transaksi || 0} transaksi)
                                    </p>
                                    <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
                                        {formatRupiah(summary?.total_pendapatan || 0)}
                                    </p>
                                </div>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => applyFilter('jenis_barang', filterData.jenis_barang === 'BMHP' ? '' : 'BMHP')}
                            className={`text-left bg-white rounded-2xl px-4 py-3.5 shadow-sm border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                filterData.jenis_barang === 'BMHP'
                                    ? 'border-blue-600 ring-1 ring-blue-600'
                                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                        filterData.jenis_barang === 'BMHP'
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                                    }`}
                                >
                                    <Stethoscope className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600">Pendapatan BMHP</p>
                                    <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
                                        {formatRupiah(summary?.pendapatan_bmhp || 0)}
                                    </p>
                                </div>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => applyFilter('jenis_barang', filterData.jenis_barang === 'ALAT' ? '' : 'ALAT')}
                            className={`text-left bg-white rounded-2xl px-4 py-3.5 shadow-sm border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                filterData.jenis_barang === 'ALAT'
                                    ? 'border-blue-600 ring-1 ring-blue-600'
                                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                        filterData.jenis_barang === 'ALAT'
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                                    }`}
                                >
                                    <Package className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600">Pendapatan ALAT</p>
                                    <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
                                        {formatRupiah(summary?.pendapatan_alat || 0)}
                                    </p>
                                </div>
                            </div>
                        </button>
                    </div>

                    {/* Desktop Detail Drill-Down + Charts + Data Table */}
                    <DesktopDetailView
                        isDesktop={isDesktop}
                        detailModal={detailModal}
                        onClose={() => setDetailModal((prev) => ({ ...prev, isOpen: false }))}
                        renderDetailContent={renderDetailContent}
                    >
                        {renderAnalyticsCharts()}

                        {/* Responsive Data Table Card */}
                        <div
                            id="data-table-container"
                            className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
                        >
                            <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                                    <ClipboardList className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />
                                    <span>Data Transaksi Penjualan</span>
                                </h3>
                                <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                    {items?.total ?? rows.length} data
                                </span>
                            </div>

                            {/* Mobile Cards (< md) */}
                            <div className="md:hidden divide-y divide-slate-200">
                                {rows.length > 0 ? (
                                    rows.map((item) => (
                                        <div key={item.id} className="p-4 space-y-2.5 bg-white">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-bold text-slate-900 break-words flex items-start gap-1.5">
                                                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                                                        <span>{item.outlet ? item.outlet.name : '-'}</span>
                                                    </p>
                                                    {item.company?.name && (
                                                        <p className="text-[11px] text-slate-600 mt-0.5 pl-5 truncate">
                                                            {item.company.name}
                                                            {item.no_faktur ? ` · ${item.no_faktur}` : ''}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="text-xs font-extrabold text-blue-700 tabular-nums block">
                                                        {formatRupiah(item.grand_total || item.total || 0)}
                                                    </span>
                                                    <div className="flex items-center justify-end gap-1 mt-1 flex-wrap">
                                                        {item.jenis_barang && (
                                                            <span
                                                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                                                    item.jenis_barang === 'BMHP'
                                                                        ? 'bg-blue-600 text-white'
                                                                        : 'bg-msi-blue-600 text-white'
                                                                }`}
                                                            >
                                                                {item.jenis_barang}
                                                            </span>
                                                        )}
                                                        {item.metode_pembayaran && (
                                                            <span
                                                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                                    String(item.metode_pembayaran).toUpperCase() === 'CASH'
                                                                        ? 'bg-white text-blue-700 border-blue-600'
                                                                        : 'bg-white text-amber-800 border-amber-600'
                                                                }`}
                                                            >
                                                                {String(item.metode_pembayaran).toUpperCase() === 'CASH' ? 'Cash' : 'Kredit'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="text-xs text-slate-800 break-words leading-relaxed bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                                                <p className="font-semibold text-slate-900">{item.nama_produk || '-'}</p>
                                                <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                                                    Qty: {item.qty || 0} {item.satuan || ''}
                                                    {item.brand ? ` · Brand: ${item.brand}` : ''}
                                                    {Number(item.stock_deducted_qty || 0) > 0
                                                        ? ` · Stok gudang -${item.stock_deducted_qty}`
                                                        : ''}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                                                <span className="inline-flex items-center gap-1 font-medium text-slate-700 min-w-0 break-words">
                                                    <UserIcon className="w-3 h-3 text-slate-500 shrink-0" />
                                                    {item.nama_sales || '-'}
                                                </span>
                                                <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                                                    <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
                                                    {item.tanggal || '-'}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                                                <button
                                                    type="button"
                                                    onClick={() => openModal(item)}
                                                    className="flex-1 min-h-[44px] px-3 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                                >
                                                    <Edit className="w-3.5 h-3.5" /> Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(item.id)}
                                                    className="flex-1 min-h-[44px] px-3 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="px-4 py-12 text-center text-sm text-slate-600">
                                        Belum ada data penjualan yang cocok.
                                    </div>
                                )}
                            </div>

                            {/* Desktop Table (>= md) */}
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-sm text-left text-slate-700">
                                    <thead className="text-xs text-slate-600 uppercase bg-slate-50 border-b border-slate-200">
                                        <tr>
                                            <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                                            <th className="px-4 py-3.5">Pelanggan &amp; PT</th>
                                            <th className="px-4 py-3.5 whitespace-nowrap">Jenis</th>
                                            <th className="px-4 py-3.5 whitespace-nowrap">Pembayaran</th>
                                            <th className="px-4 py-3.5">Sales</th>
                                            <th className="px-4 py-3.5">Produk &amp; Brand</th>
                                            <th className="px-4 py-3.5 whitespace-nowrap text-right">Qty</th>
                                            <th className="px-4 py-3.5 whitespace-nowrap text-right">Grand Total</th>
                                            <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 bg-white">
                                        {rows.length > 0 ? (
                                            rows.map((item) => (
                                                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-700 tabular-nums">
                                                        <Calendar className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                                                        {item.tanggal || '-'}
                                                    </td>
                                                    <td className="px-4 py-3.5 min-w-[170px] max-w-[230px]">
                                                        <p className="font-semibold text-slate-900 break-words leading-snug">
                                                            {item.outlet ? item.outlet.name : '-'}
                                                        </p>
                                                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                                                            {item.company ? item.company.name : '-'}
                                                            {item.no_faktur ? ` · ${item.no_faktur}` : ''}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        {item.jenis_barang ? (
                                                            <span
                                                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                                                    item.jenis_barang === 'BMHP'
                                                                        ? 'bg-blue-600 text-white'
                                                                        : 'bg-msi-blue-600 text-white'
                                                                }`}
                                                            >
                                                                {item.jenis_barang}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400">-</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        {item.metode_pembayaran ? (
                                                            <span
                                                                className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold border ${
                                                                    String(item.metode_pembayaran).toUpperCase() === 'CASH'
                                                                        ? 'bg-white text-blue-700 border-blue-600'
                                                                        : 'bg-white text-amber-800 border-amber-600'
                                                                }`}
                                                            >
                                                                {String(item.metode_pembayaran).toUpperCase() === 'CASH' ? 'Cash' : 'Kredit'}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400">-</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 min-w-[120px] max-w-[170px] font-medium text-slate-800 break-words">
                                                        {item.nama_sales || '-'}
                                                    </td>
                                                    <td
                                                        className="px-4 py-3.5 min-w-[200px] max-w-[280px]"
                                                        title={item.nama_produk}
                                                    >
                                                        <p className="text-slate-900 break-words leading-snug">
                                                            {item.nama_produk || '-'}
                                                        </p>
                                                        {item.brand && (
                                                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                                                                {item.brand}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums text-slate-800">
                                                        <div>
                                                            {item.qty} {item.satuan}
                                                        </div>
                                                        {Number(item.stock_deducted_qty || 0) > 0 && (
                                                            <div className="text-[11px] font-medium text-slate-600 mt-0.5">
                                                                Stok -{item.stock_deducted_qty}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap text-right font-bold text-blue-700 tabular-nums">
                                                        {item.grand_total ? formatRupiah(item.grand_total) : formatRupiah(item.total || 0)}
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openModal(item)}
                                                                aria-label="Edit data penjualan"
                                                                title="Edit"
                                                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-blue-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors cursor-pointer"
                                                            >
                                                                <Edit className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(item.id)}
                                                                aria-label="Hapus data penjualan"
                                                                title="Hapus"
                                                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-red-700 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors cursor-pointer"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="9" className="px-6 py-12 text-center text-slate-600">
                                                    Belum ada data penjualan yang cocok.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Responsive Pagination (Mobile + Desktop) */}
                            {items?.data && items?.links && items.links.length > 3 && (
                                <div className="px-4 sm:px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                                    <span className="text-xs sm:text-sm text-slate-600 text-center sm:text-left tabular-nums">
                                        Menampilkan{' '}
                                        <span className="font-semibold text-slate-900">{items.from || 0}</span> -{' '}
                                        <span className="font-semibold text-slate-900">{items.to || 0}</span> dari{' '}
                                        <span className="font-semibold text-slate-900">{items.total || rows.length}</span> data
                                    </span>
                                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                                        {items.links.map((link, index) => {
                                            const labelStr = String(link.label || '');
                                            const isPrev = index === 0 || /previous|&laquo;|«/i.test(labelStr);
                                            const isNext = index === items.links.length - 1 || /next|&raquo;|»/i.test(labelStr);
                                            const navTitle = isPrev
                                                ? 'Halaman sebelumnya'
                                                : isNext
                                                  ? 'Halaman selanjutnya'
                                                  : undefined;
                                            const content = isPrev ? (
                                                <ChevronLeft className="w-4 h-4" />
                                            ) : isNext ? (
                                                <ChevronRight className="w-4 h-4" />
                                            ) : (
                                                <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                            );

                                            return link.url ? (
                                                <Link
                                                    key={index}
                                                    href={link.url}
                                                    preserveState
                                                    aria-label={navTitle}
                                                    title={navTitle}
                                                    className={`inline-flex items-center justify-center text-xs sm:text-sm rounded-xl border min-h-[40px] min-w-[40px] ${
                                                        isPrev || isNext ? 'px-2.5' : 'px-3'
                                                    } ${
                                                        link.active
                                                            ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-sm'
                                                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {content}
                                                </Link>
                                            ) : (
                                                <span
                                                    key={index}
                                                    aria-label={navTitle}
                                                    title={navTitle}
                                                    className={`inline-flex items-center justify-center text-xs sm:text-sm rounded-xl border min-h-[40px] min-w-[40px] bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed ${
                                                        isPrev || isNext ? 'px-2.5' : 'px-3'
                                                    }`}
                                                >
                                                    {content}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </DesktopDetailView>
                </div>

                {/* Mobile Detail Modal */}
                {!isDesktop && (
                    <Modal
                        show={detailModal.isOpen}
                        onClose={() => setDetailModal((prev) => ({ ...prev, isOpen: false }))}
                        maxWidth="md"
                    >
                        <div className="p-4 sm:p-6">
                            <div className="flex items-center gap-3 mb-4 border-b border-slate-200 pb-3.5">
                                <button
                                    type="button"
                                    onClick={() => setDetailModal((prev) => ({ ...prev, isOpen: false }))}
                                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2.5 bg-white text-slate-700 hover:text-blue-700 hover:bg-slate-100 rounded-xl shadow-sm transition-all border border-slate-300 shrink-0 cursor-pointer"
                                    title="Kembali"
                                    aria-label="Tutup detail"
                                >
                                    <ArrowLeft className="w-5 h-5" />
                                </button>
                                <h3 className="text-lg font-bold text-slate-900 min-w-0 break-words">
                                    Detail {detailModal.title}
                                </h3>
                            </div>
                            <div className="max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar">
                                {renderDetailContent()}
                            </div>
                        </div>
                    </Modal>
                )}

                {/* Add / Edit CRUD Modal */}
                <Modal show={isModalOpen} onClose={closeModal} maxWidth="4xl">
                    <form onSubmit={submit} className="p-5 sm:p-6">
                        <h2 className="text-lg font-bold text-slate-900 mb-5 pb-3 border-b border-slate-200">
                            {editingItem ? 'Edit Data Penjualan' : 'Tambah Data Penjualan'}
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <InputLabel htmlFor="company_id" value="Nama PT" />
                                <SearchableSelect
                                    options={companies ? companies.map((c) => ({ value: c.id.toString(), label: c.name })) : []}
                                    value={data.company_id ? data.company_id.toString() : ''}
                                    onChange={(val) => setData('company_id', val)}
                                />
                                <InputError message={errors.company_id} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="outlet_name" value="Pelanggan" />
                                <TextInput
                                    id="outlet_name"
                                    className="mt-1 block w-full"
                                    value={data.outlet_name}
                                    onChange={(e) => setData('outlet_name', e.target.value)}
                                />
                                <InputError message={errors.outlet_name} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="jenis_pelanggan" value="Jenis Pelanggan" />
                                <SearchableSelect
                                    options={[
                                        { value: 'DINAS KESEHATAN', label: 'DINAS KESEHATAN' },
                                        { value: 'REKANAN', label: 'REKANAN' },
                                        { value: 'RS NEGERI', label: 'RS NEGERI' },
                                        { value: 'RS SWASTA', label: 'RS SWASTA' },
                                    ]}
                                    value={data.jenis_pelanggan}
                                    onChange={(val) => setData('jenis_pelanggan', val)}
                                />
                                <InputError message={errors.jenis_pelanggan} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="tanggal" value="Tanggal" />
                                <CustomDatePicker value={data.tanggal} onChange={(val) => setData('tanggal', val)} />
                                <InputError message={errors.tanggal} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="nama_sales" value="Nama Sales" />
                                {isMarketingRestricted ? (
                                    <div className="mt-1 block w-full min-h-[44px] py-2.5 px-3.5 bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800">
                                        {lockedSalesName || auth?.user?.name || '-'}
                                    </div>
                                ) : (
                                    <SearchableSelect
                                        options={sales ? sales.map((s) => ({ value: s.name, label: s.name })) : []}
                                        value={data.nama_sales}
                                        onChange={(val) => setData('nama_sales', val)}
                                    />
                                )}
                                <InputError message={errors.nama_sales} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="no_faktur" value="No Faktur" />
                                <TextInput
                                    id="no_faktur"
                                    className="mt-1 block w-full"
                                    value={data.no_faktur}
                                    onChange={(e) => setData('no_faktur', e.target.value)}
                                />
                                <InputError message={errors.no_faktur} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="id_paket" value="ID PAKET" />
                                <TextInput
                                    id="id_paket"
                                    className="mt-1 block w-full"
                                    value={data.id_paket}
                                    onChange={(e) => setData('id_paket', e.target.value)}
                                />
                                <InputError message={errors.id_paket} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="brand" value="BRAND" />
                                <TextInput
                                    id="brand"
                                    className="mt-1 block w-full"
                                    value={data.brand}
                                    onChange={(e) => setData('brand', e.target.value)}
                                />
                                <InputError message={errors.brand} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="metode_pembayaran" value="Pembayaran (Cash / Kredit)" />
                                <div className="mt-1">
                                    <CustomSelect
                                        options={[
                                            { value: '', label: 'Pilih Cash / Kredit' },
                                            { value: 'CASH', label: 'Cash' },
                                            { value: 'KREDIT', label: 'Kredit' },
                                        ]}
                                        value={data.metode_pembayaran}
                                        onChange={(val) => setData('metode_pembayaran', val)}
                                        searchable={false}
                                        placeholder="Pilih Cash / Kredit"
                                    />
                                </div>
                                <InputError message={errors.metode_pembayaran} className="mt-2" />
                            </div>
                            <div className="md:col-span-3">
                                <InputLabel value="Ambil dari Stok Gudang (Opsional, otomatis potong stok)" />
                                <div className="mt-1">
                                    <SearchableSelect
                                        options={stockOptions}
                                        value={data.warehouse_stock_id ? String(data.warehouse_stock_id) : ''}
                                        onChange={handleWarehouseStockSelect}
                                        placeholder="Pilih barang dari Stok Gudang..."
                                    />
                                </div>
                                {stockPreviewMeta && (
                                    <div
                                        className={`mt-2 px-3 py-2 rounded-xl border text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                                            stockPreviewMeta.exceedsStock
                                                ? 'bg-white border-red-600 text-red-700'
                                                : 'bg-slate-50 border-slate-200 text-slate-700'
                                        }`}
                                    >
                                        <span>
                                            Stok tersedia: <strong className="tabular-nums">{stockPreviewMeta.availableBeforeSale}</strong>{' '}
                                            {stockPreviewMeta.unit}
                                            {stockPreviewMeta.requestedQty > 0
                                                ? ` | Perkiraan sisa: ${stockPreviewMeta.remaining} ${stockPreviewMeta.unit}`
                                                : ''}
                                        </span>
                                        {stockPreviewMeta.exceedsStock && (
                                            <span className="font-bold">Qty melebihi stok; sisa stok akan menjadi 0</span>
                                        )}
                                    </div>
                                )}
                                <InputError message={errors.warehouse_stock_id} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="nama_produk" value="Nama Produk" />
                                <TextInput
                                    id="nama_produk"
                                    className="mt-1 block w-full"
                                    value={data.nama_produk}
                                    onChange={(e) => handleNamaProdukChange(e.target.value)}
                                />
                                <InputError message={errors.nama_produk} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="qty" value="Qty" />
                                <TextInput
                                    id="qty"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0"
                                    className="mt-1 block w-full"
                                    value={data.qty}
                                    onChange={(e) => setData('qty', sanitizeNumericText(e.target.value))}
                                />
                                <InputError message={errors.qty} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="satuan" value="Satuan" />
                                <TextInput
                                    id="satuan"
                                    className="mt-1 block w-full"
                                    value={data.satuan}
                                    onChange={(e) => setData('satuan', e.target.value)}
                                />
                                <InputError message={errors.satuan} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel htmlFor="jenis_barang" value="Jenis (BMHP/ALAT)" />
                                <SearchableSelect
                                    options={[
                                        { value: 'BMHP', label: 'BMHP' },
                                        { value: 'ALAT', label: 'ALAT' },
                                    ]}
                                    value={data.jenis_barang}
                                    onChange={(val) => setData('jenis_barang', val)}
                                />
                                <InputError message={errors.jenis_barang} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel htmlFor="hna" value="HNA (Rp)" />
                                <div className="relative w-full mt-1">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600 font-medium pointer-events-none">
                                        Rp
                                    </span>
                                    <input
                                        id="hna"
                                        type="text"
                                        inputMode="decimal"
                                        placeholder="0"
                                        className="block w-full pl-10 pr-4 py-2.5 rounded-xl border-slate-300 focus:border-blue-600 focus:ring-blue-600 shadow-sm tabular-nums"
                                        value={data.hna}
                                        onChange={(e) => setData('hna', sanitizeNumericText(e.target.value))}
                                    />
                                </div>
                                <InputError message={errors.hna} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel value="Subtotal" />
                                <div className="mt-1 block w-full py-2.5 px-4 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 tabular-nums">
                                    {data.subtotal ? `Rp ${formatIdNumber(data.subtotal)}` : 'Rp 0'}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <div className="w-1/3">
                                    <InputLabel htmlFor="ppn_percentage" value="PPN (%)" />
                                    <TextInput
                                        id="ppn_percentage"
                                        type="text"
                                        inputMode="decimal"
                                        className="mt-1 block w-full"
                                        value={data.ppn_percentage}
                                        onChange={(e) => setData('ppn_percentage', sanitizeNumericText(e.target.value))}
                                    />
                                </div>
                                <div className="w-2/3">
                                    <InputLabel htmlFor="ppn" value="PPN (Rp)" />
                                    <div className="mt-1 block w-full py-2.5 px-4 bg-slate-100 border border-slate-200 rounded-xl font-semibold text-slate-800 tabular-nums">
                                        {data.ppn ? `Rp ${formatIdNumber(data.ppn)}` : 'Rp 0'}
                                    </div>
                                    <InputError message={errors.ppn} className="mt-2" />
                                </div>
                            </div>

                            <div>
                                <InputLabel value="Total" />
                                <div className="mt-1 block w-full py-2.5 px-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-blue-700 tabular-nums">
                                    {data.total ? `Rp ${formatIdNumber(data.total)}` : 'Rp 0'}
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                            <SecondaryButton type="button" onClick={closeModal} className="min-h-[44px] justify-center">
                                Batal
                            </SecondaryButton>
                            <button
                                type="submit"
                                disabled={processing}
                                className="min-h-[44px] px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {processing ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </Modal>
            </AuthenticatedLayout>
        </ErrorBoundary>
    );
}

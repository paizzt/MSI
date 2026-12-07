import ExportDropdown from '@/Components/ExportDropdown';
import React, { useState, useEffect } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router, Link } from '@inertiajs/react';
import { ClipboardList, Plus, Edit, Trash2, Filter, Package, Stethoscope, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import CustomDatePicker from '@/Components/CustomDatePicker';
import SearchableSelect from '@/Components/SearchableSelect';
import MultiSelect from '@/Components/MultiSelect';
import Swal from 'sweetalert2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip as ChartTooltip,
  Legend as ChartLegend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  ChartTooltip,
  ChartLegend
);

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
            // Format Indonesia: 1.705.164.713,82
            str = str.replace(/\./g, '').replace(',', '.');
        } else {
            // Format Inggris/US: 1,705,164,713.82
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

export default function Index({ auth, items, sales, outlets, companies, filters, summary, chartData }) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);

    const [filterData, setFilterData] = useState({
        bulan: filters?.bulan ? (Array.isArray(filters.bulan) ? filters.bulan : String(filters.bulan).split(',')).map(v => String(v).trim()).filter(Boolean) : [],
        tahun: filters?.tahun || '',
        company_id: filters?.company_id ? (Array.isArray(filters.company_id) ? filters.company_id : String(filters.company_id).split(',')).map(v => String(v).trim()).filter(Boolean) : [],
        jenis_barang: filters?.jenis_barang || '',
        outlet_id: filters?.outlet_id || '',
        nama_sales: filters?.nama_sales || '',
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
    const yearOptions = [
        { value: '', label: 'Semua Tahun' },
        ...Array.from({ length: 10 }, (_, i) => ({ value: String(currentYear - i), label: String(currentYear - i) }))
    ];

    const getQueryString = () => {
        const params = new URLSearchParams();
        Object.entries(filterData).forEach(([key, value]) => {
            if (Array.isArray(value)) {
                value.forEach(val => params.append(`${key}[]`, val));
            } else if (value !== '') {
                params.append(key, value);
            }
        });
        return params.toString();
    };
    const handleFilter = (e) => {
        if(e) e.preventDefault();
        router.get(route('logistic-reports.index'), filterData, { preserveState: true, replace: true });
    };

    const applyFilter = (key, value) => {
        const newFilters = { ...filterData, [key]: value };
        setFilterData(newFilters);
        router.get(route('logistic-reports.index'), newFilters, { preserveState: true, replace: true });
    };

    const resetFilter = () => {
        const cleared = { bulan: [], tahun: '', company_id: [], jenis_barang: '', outlet_id: '', nama_sales: '' };
        setFilterData(cleared);
        router.get(route('logistic-reports.index'), cleared, { preserveState: true, replace: true });
    };

    const getTodayDate = () => {
        const today = new Date();
        return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    };

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors, transform } = useForm({
        tanggal: getTodayDate(),
        company_id: '',
        outlet_name: '',
        jenis_pelanggan: '',
        nama_sales: '',
        no_faktur: '',
        id_paket: '',
        brand: '',
        nama_produk: '',
        qty: '',
        satuan: '',
        hna: '',
        subtotal: '',
        ppn_percentage: '11',
        ppn: '',
        total: '',
        grand_total: '',
        jenis_barang: '' 
    });

    // Kalkulasi otomatis
    useEffect(() => {
        const q = parseFlexibleNumber(data.qty);
        const h = parseFlexibleNumber(data.hna);
        const sub = Math.round(q * h * 100) / 100;
        
        if (sub !== parseFlexibleNumber(data.subtotal) || (data.qty === '' && data.hna === '' && data.subtotal !== '')) {
            setData(current => ({ ...current, subtotal: (data.qty === '' && data.hna === '') ? '' : sub }));
        }
    }, [data.qty, data.hna]);

    useEffect(() => {
        if (data.subtotal === '' && data.ppn_percentage === '') return;
        
        const subtotal = parseFlexibleNumber(data.subtotal);
        const ppn_percent = parseFlexibleNumber(data.ppn_percentage);
        const p = Math.round(subtotal * (ppn_percent / 100) * 100) / 100;
        const tot = Math.round((subtotal + p) * 100) / 100;
        
        if (p !== parseFlexibleNumber(data.ppn) || tot !== parseFlexibleNumber(data.total)) {
            setData(current => ({ ...current, ppn: p, total: tot }));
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
                nama_produk: item.nama_produk || '',
                qty: item.qty !== null && item.qty !== undefined ? String(item.qty) : '',
                satuan: item.satuan || '',
                hna: formatInitialNumberInput(item.hna),
                subtotal: item.subtotal !== null && item.subtotal !== undefined ? Number(item.subtotal) : '',
                ppn_percentage: ppnPercent,
                ppn: item.ppn !== null && item.ppn !== undefined ? Number(item.ppn) : '',
                total: item.total !== null && item.total !== undefined ? Number(item.total) : '',
                grand_total: item.grand_total || '',
                jenis_barang: item.jenis_barang || '' 
            });
        } else {
            setEditingItem(null);
            reset();
            setTimeout(() => {
                setData(current => ({
                    ...current,
                    tanggal: getTodayDate(),
                    ppn_percentage: '11'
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
                        title: 'Berhasil!',
                        text: 'Data laporan berhasil diperbarui.',
                        timer: 1500,
                        showConfirmButton: false
                    });
                },
            });
        } else {
            post(route('logistic-reports.store'), {
                onSuccess: () => {
                    closeModal();
                    Swal.fire({
                        icon: 'success',
                        title: 'Berhasil!',
                        text: 'Data laporan baru berhasil ditambahkan.',
                        timer: 1500,
                        showConfirmButton: false
                    });
                },
            });
        }
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Apakah Anda yakin?',
            text: "Data yang dihapus tidak dapat dikembalikan!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('logistic-reports.destroy', id), {
                    onSuccess: () => {
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus!',
                            text: 'Data berhasil dihapus.',
                            timer: 1500,
                            showConfirmButton: false
                        });
                    }
                });
            }
        });
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">Laporan Logistik</h2>}
        >
            <Head title="Laporan Logistik" />

            <div className="">
                <div className="">
                    
                    <div className="mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div 
                            onClick={() => applyFilter('jenis_barang', '')}
                            className={`bg-white rounded-xl shadow-sm border p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-200 ${filterData.jenis_barang === '' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'}`}
                        >
                            <div className="p-3 bg-gray-100 border border-gray-200 rounded-full mb-3">
                                <Package className="w-6 h-6 text-slate-700" />
                            </div>
                            <h4 className="text-gray-500 text-sm font-medium">Total Transaksi</h4>
                            <p className="text-2xl font-bold text-gray-900">{summary?.total_transaksi || 0}</p>
                        </div>
                        <div 
                            onClick={() => applyFilter('jenis_barang', '')}
                            className={`bg-white rounded-xl shadow-sm border p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-200 ${filterData.jenis_barang === '' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'}`}
                        >
                            <div className="p-3 bg-gray-100 border border-gray-200 rounded-full mb-3 flex items-center justify-center w-12 h-12">
                                <span className="font-bold text-slate-700 text-lg">Rp</span>
                            </div>
                            <h4 className="text-gray-500 text-sm font-medium">Total Pendapatan</h4>
                            <p className="text-xl font-bold text-gray-900">
                                {formatRupiah(summary?.total_pendapatan || 0)}
                            </p>
                        </div>
                        <div 
                            onClick={() => applyFilter('jenis_barang', 'BMHP')}
                            className={`bg-white rounded-xl shadow-sm border p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-200 ${filterData.jenis_barang === 'BMHP' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'}`}
                        >
                            <div className="p-3 bg-gray-100 border border-gray-200 rounded-full mb-3">
                                <Stethoscope className="w-6 h-6 text-slate-700" />
                            </div>
                            <h4 className="text-gray-500 text-sm font-medium">Pendapatan BMHP</h4>
                            <p className="text-xl font-bold text-gray-900">
                                {formatRupiah(summary?.pendapatan_bmhp || 0)}
                            </p>
                        </div>
                        <div 
                            onClick={() => applyFilter('jenis_barang', 'ALAT')}
                            className={`bg-white rounded-xl shadow-sm border p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-200 ${filterData.jenis_barang === 'ALAT' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:bg-slate-50'}`}
                        >
                            <div className="p-3 bg-gray-100 border border-gray-200 rounded-full mb-3">
                                <Package className="w-6 h-6 text-slate-700" />
                            </div>
                            <h4 className="text-gray-500 text-sm font-medium">Pendapatan ALAT</h4>
                            <p className="text-xl font-bold text-gray-900">
                                {formatRupiah(summary?.pendapatan_alat || 0)}
                            </p>
                        </div>
                    </div>

                    {/* Chart */}
                    <div className="bg-white rounded-lg shadow p-6 mb-6">
                        <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                            <span className="font-bold text-emerald-600 text-lg px-1">Rp</span> Grafik Pendapatan
                        </h3>
                        <div className="h-72 w-full">
                            <Bar 
                                data={{
                                    labels: (chartData || []).map(d => d.tanggal),
                                    datasets: [{
                                        label: 'Total Pendapatan',
                                        data: (chartData || []).map(d => d.total),
                                        backgroundColor: '#1F6E43',
                                        borderRadius: 4
                                    }]
                                }} 
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: {
                                        legend: { display: true },
                                        tooltip: {
                                            callbacks: {
                                                label: function(context) {
                                                    return formatRupiah(context.raw);
                                                }
                                            }
                                        }
                                    },
                                    scales: {
                                        x: { grid: { display: false } },
                                        y: {
                                            ticks: {
                                                callback: function(value) {
                                                    return new Intl.NumberFormat('id-ID', { notation: 'compact', compactDisplay: 'short' }).format(value);
                                                }
                                            }
                                        }
                                    }
                                }} 
                            />
                        </div>
                    </div>

                    <div className="bg-white overflow-visible shadow-sm sm:rounded-lg">
                        <div className="p-6 bg-white border-b border-gray-200">
                            
                            {/* Filter Form */}
                            <form onSubmit={handleFilter} className="mb-6 flex flex-wrap gap-4 p-4 bg-gray-50 rounded-lg border border-gray-100 items-end">
                                <div className="w-full md:w-48">
                                    <InputLabel value="Bulan" className="mb-1" />
                                    <MultiSelect 
                                        options={monthOptions} 
                                        value={filterData.bulan} 
                                        onChange={val => setFilterData({...filterData, bulan: val})} placeholder="Semua Bulan"
                                        />
                                </div>
                                <div className="w-full md:w-32">
                                    <InputLabel value="Tahun" className="mb-1" />
                                    <SearchableSelect 
                                        options={yearOptions} 
                                        value={filterData.tahun} 
                                        onChange={val => setFilterData({...filterData, tahun: val})} 
                                        />
                                </div>
                                <div className="w-full md:flex-1 min-w-[240px]">
                                    <InputLabel value="Nama PT" className="mb-1" />
                                    <MultiSelect
                                        options={(companies || []).map(c => ({ value: c.id.toString(), label: c.name }))}
                                        value={filterData.company_id}
                                        onChange={val => setFilterData({...filterData, company_id: val})}
                                        placeholder="Semua PT"
                                    />
                                </div>
                                <div className="w-full md:w-48">
                                    <InputLabel value="Jenis Barang" className="mb-1" />
                                    <SearchableSelect 
                                        options={[
                                            {value: '', label: 'Semua Jenis'},
                                            {value: 'BMHP', label: 'BMHP'},
                                            {value: 'ALAT', label: 'ALAT'}
                                        ]} 
                                        value={filterData.jenis_barang} 
                                        onChange={val => setFilterData({...filterData, jenis_barang: val})} 
                                        />
                                </div>
                                <div className="w-full md:flex-1 min-w-[200px]">
                                    <InputLabel value="Pelanggan" className="mb-1" />
                                    <SearchableSelect 
                                        options={[{value:'', label:'Semua Pelanggan'}, ...(outlets || []).map(o => ({ value: o.id.toString(), label: o.name }))]} 
                                        value={filterData.outlet_id} 
                                        onChange={val => setFilterData({...filterData, outlet_id: val})} 
                                        />
                                </div>
                                <div className="w-full md:flex-1 min-w-[200px]">
                                    <InputLabel value="Nama Sales" className="mb-1" />
                                    <SearchableSelect 
                                        options={[{value:'', label:'Semua Sales'}, ...(sales || []).map(s => ({ value: s.name, label: s.name }))]} 
                                        value={filterData.nama_sales} 
                                        onChange={val => setFilterData({...filterData, nama_sales: val})} 
                                        />
                                </div>
                                <div className="w-full md:w-auto flex items-center gap-2 h-11">
                                    <PrimaryButton type="submit" >
                                        <Filter className="w-4 h-4 mr-2" /> Filter
                                    </PrimaryButton>
                                    <SecondaryButton type="button" onClick={resetFilter} >
                                        <RefreshCw className="w-4 h-4" />
                                    </SecondaryButton>
                                </div>
                            </form>
                            
                            <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-6 gap-4">
                                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                                    <ClipboardList className="w-5 h-5 text-blue-500" />
                                    Data Laporan Logistik
                                </h3>
                                <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                                <ExportDropdown 
                                    pdfRoute={`${route('logistic-reports.export.pdf')}?${getQueryString()}`}
                                    excelRoute={`${route('logistic-reports.export.excel')}?${getQueryString()}`}
                                    availableColumns={['No', 'Nama PT', 'Pelanggan', 'Jenis', 'Tanggal', 'Sales Name', 'No Faktur', 'ID PAKET', 'BRAND', 'Nama Produk', 'Qty', 'Satuan', 'HNA', 'Subtotal', 'PPN', 'Total', 'Grand Total', 'Jenis Brg']}
                                />
                                <PrimaryButton onClick={() => openModal()}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    Tambah</PrimaryButton>
                            </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tgl</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pelanggan</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Jenis Brg</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sales</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Produk</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grand Total</th>
                                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {(items.data || items).length > 0 ? (items.data || items).map((item) => (
                                            <tr key={item.id}>
                                                <td className="px-6 py-4 whitespace-nowrap">{item.tanggal}</td>
                                                <td className="px-6 py-4 whitespace-normal break-words min-w-[150px]">{item.outlet ? item.outlet.name : '-'}</td>
                                                <td className="px-6 py-4 whitespace-nowrap">{item.jenis_barang}</td>
                                                <td className="px-6 py-4 whitespace-normal break-words min-w-[120px]">{item.nama_sales}</td>
                                                <td className="px-6 py-4 whitespace-normal break-words min-w-[200px]" title={item.nama_produk}>{item.nama_produk}</td>
                                                <td className="px-6 py-4 whitespace-nowrap">{item.qty} {item.satuan}</td>
                                                <td className="px-6 py-4 whitespace-nowrap">{item.grand_total ? formatRupiah(item.grand_total) : ''}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                    <button onClick={() => openModal(item)} className="text-blue-600 hover:text-blue-900 mr-4">
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button onClick={() => handleDelete(item.id)} className="text-red-600 hover:text-red-900">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td colSpan="8" className="px-6 py-12 text-center text-gray-500">
                                                    Belum ada data laporan logistik.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            
                            {items.data && items.links && items.links.length > 3 && (
                                <div className="flex flex-col md:flex-row items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
                                    <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                                        <div>
                                            <p className="text-sm text-gray-700">
                                                Menampilkan <span className="font-medium">{items.from}</span> - <span className="font-medium">{items.to}</span> dari <span className="font-medium">{items.total}</span> data
                                            </p>
                                        </div>
                                        <div>
                                            <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                                                {items.links.map((link, index) => {
                                                    const labelStr = String(link.label || '');
                                                    const isPrev = index === 0 || /previous|&laquo;|«/i.test(labelStr);
                                                    const isNext = index === items.links.length - 1 || /next|&raquo;|»/i.test(labelStr);
                                                    const navTitle = isPrev ? 'Halaman sebelumnya' : isNext ? 'Halaman selanjutnya' : undefined;
                                                    const content = isPrev ? <ChevronLeft className="w-4 h-4" /> : isNext ? <ChevronRight className="w-4 h-4" /> : <span dangerouslySetInnerHTML={{ __html: link.label }} />;

                                                    return link.url ? (
                                                        <Link
                                                            key={index}
                                                            href={link.url}
                                                            preserveState
                                                            aria-label={navTitle}
                                                            title={navTitle}
                                                            className={`relative inline-flex items-center justify-center border ${isPrev || isNext ? 'px-2.5' : 'px-4'} py-2 text-sm font-medium ${
                                                                link.active
                                                                    ? 'z-10 bg-blue-600 border-blue-600 text-white focus:z-20'
                                                                    : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                                                            } ${index === 0 ? 'rounded-l-md' : ''} ${index === items.links.length - 1 ? 'rounded-r-md' : ''}`}
                                                        >
                                                            {content}
                                                        </Link>
                                                    ) : (
                                                        <span
                                                            key={index}
                                                            aria-label={navTitle}
                                                            title={navTitle}
                                                            className={`relative inline-flex items-center justify-center border ${isPrev || isNext ? 'px-2.5' : 'px-4'} py-2 text-sm font-medium text-gray-400 bg-white cursor-not-allowed ${index === 0 ? 'rounded-l-md' : ''} ${index === items.links.length - 1 ? 'rounded-r-md' : ''}`}
                                                        >
                                                            {content}
                                                        </span>
                                                    );
                                                })}
                                            </nav>
                                        </div>
                                    </div>
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            </div>

            <Modal show={isModalOpen} onClose={closeModal} maxWidth="4xl">
                <form onSubmit={submit} className="p-6">
                    <h2 className="text-lg font-medium text-gray-900 mb-6">
                        {editingItem ? 'Edit Data Logistik' : 'Tambah Logistik'}
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <InputLabel htmlFor="company_id" value="Nama PT" />
                            <SearchableSelect
                                options={companies ? companies.map(c => ({ value: c.id.toString(), label: c.name })) : []}
                                value={data.company_id ? data.company_id.toString() : ''}
                                onChange={val => setData('company_id', val)}
                                />
                            <InputError message={errors.company_id} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="outlet_name" value="Pelanggan" />
                            <TextInput id="outlet_name" className="mt-1 block w-full" value={data.outlet_name} onChange={e => setData('outlet_name', e.target.value)} />
                            <InputError message={errors.outlet_name} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="jenis_pelanggan" value="Jenis Pelanggan" />
                            <SearchableSelect
                                options={[
                                    {value: 'DINAS KESEHATAN', label: 'DINAS KESEHATAN'},
                                    {value: 'REKANAN', label: 'REKANAN'},
                                    {value: 'RS NEGERI', label: 'RS NEGERI'},
                                    {value: 'RS SWASTA', label: 'RS SWASTA'}
                                ]}
                                value={data.jenis_pelanggan}
                                onChange={val => setData('jenis_pelanggan', val)}
                                />
                            <InputError message={errors.jenis_pelanggan} className="mt-2" />
                        </div>
                        
                        <div>
                            <InputLabel htmlFor="tanggal" value="Tanggal" />
                            <CustomDatePicker value={data.tanggal} onChange={val => setData('tanggal', val)} />
                            <InputError message={errors.tanggal} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="nama_sales" value="Nama Sales" />
                            <SearchableSelect
                                options={sales ? sales.map(s => ({ value: s.name, label: s.name })) : []}
                                value={data.nama_sales}
                                onChange={val => setData('nama_sales', val)}
                                />
                            <InputError message={errors.nama_sales} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="no_faktur" value="No Faktur" />
                            <TextInput id="no_faktur" className="mt-1 block w-full" value={data.no_faktur} onChange={e => setData('no_faktur', e.target.value)} />
                            <InputError message={errors.no_faktur} className="mt-2" />
                        </div>
                        
                        <div>
                            <InputLabel htmlFor="id_paket" value="ID PAKET" />
                            <TextInput id="id_paket" className="mt-1 block w-full" value={data.id_paket} onChange={e => setData('id_paket', e.target.value)} />
                            <InputError message={errors.id_paket} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="brand" value="BRAND" />
                            <TextInput id="brand" className="mt-1 block w-full" value={data.brand} onChange={e => setData('brand', e.target.value)} />
                            <InputError message={errors.brand} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="nama_produk" value="Nama Produk" />
                            <TextInput id="nama_produk" className="mt-1 block w-full" value={data.nama_produk} onChange={e => setData('nama_produk', e.target.value)} />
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
                                onChange={e => setData('qty', sanitizeNumericText(e.target.value))}
                            />
                            <InputError message={errors.qty} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="satuan" value="Satuan" />
                            <TextInput id="satuan" className="mt-1 block w-full" value={data.satuan} onChange={e => setData('satuan', e.target.value)} />
                            <InputError message={errors.satuan} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel htmlFor="jenis_barang" value="Jenis (BMHP/ALAT)" />
                            <SearchableSelect
                                options={[{value: 'BMHP', label: 'BMHP'}, {value: 'ALAT', label: 'ALAT'}]}
                                value={data.jenis_barang}
                                onChange={val => setData('jenis_barang', val)}
                                />
                            <InputError message={errors.jenis_barang} className="mt-2" />
                        </div>
                        
                        <div>
                            <InputLabel htmlFor="hna" value="HNA (Rp)" />
                            <div className="relative w-full mt-1">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-medium pointer-events-none">Rp</span>
                                <input
                                    id="hna"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0"
                                    className="block w-full pl-10 pr-4 py-2.5 rounded-xl border-gray-300 focus:border-blue-600 focus:ring-blue-600 shadow-sm"
                                    value={data.hna}
                                    onChange={e => setData('hna', sanitizeNumericText(e.target.value))}
                                />
                            </div>
                            <InputError message={errors.hna} className="mt-2" />
                        </div>
                        <div>
                            <InputLabel value="Subtotal" />
                            <div className="mt-1 block w-full py-2.5 px-4 bg-gray-50 border border-gray-200 rounded-xl shadow-sm font-semibold text-gray-700 tabular-nums">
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
                                    onChange={e => setData('ppn_percentage', sanitizeNumericText(e.target.value))}
                                />
                            </div>
                            <div className="w-2/3">
                                <InputLabel htmlFor="ppn" value="PPN (Rp)" />
                                <div className="mt-1 block w-full py-2.5 px-4 bg-gray-100 border border-gray-200 rounded-xl shadow-sm font-semibold text-gray-700 tabular-nums">
                                    {data.ppn ? `Rp ${formatIdNumber(data.ppn)}` : 'Rp 0'}
                                </div>
                                <InputError message={errors.ppn} className="mt-2" />
                            </div>
                        </div>
                        
                        <div>
                            <InputLabel value="Total" />
                            <div className="mt-1 block w-full py-2.5 px-4 bg-gray-50 border border-gray-200 rounded-xl shadow-sm font-semibold text-gray-700 tabular-nums">
                                {data.total ? `Rp ${formatIdNumber(data.total)}` : 'Rp 0'}
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                        <SecondaryButton onClick={closeModal}>Batal</SecondaryButton>
                        <PrimaryButton disabled={processing}>Simpan</PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}


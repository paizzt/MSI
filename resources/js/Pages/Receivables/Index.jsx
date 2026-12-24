import ExportDropdown from '@/Components/ExportDropdown';
import React, { useState, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router } from '@inertiajs/react';
import { Wallet, Plus, Edit, Trash2, ClipboardList, Search, SlidersHorizontal, X } from 'lucide-react';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import SearchableSelect from '@/Components/SearchableSelect';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import ClientPagination from '@/Components/ClientPagination';
import MultiSelect from '@/Components/MultiSelect';
import Swal from 'sweetalert2';

export default function Index({ auth, items = [], outlets, companies, filters, dailyReports = [], users = [], totalAll, lastUpdated }) {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [activeTab, setActiveTab] = useState('data');
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50;

    // PHP empty arrays `[]` from `$request->only()` can be passed here instead of `{}`.
    // If filters is `[]`, `filters.sort` evaluates to `Array.prototype.sort`, crashing useState!
    const safeFilters = (filters && typeof filters === 'object' && !Array.isArray(filters)) ? filters : {};

    const [filterSearch, setFilterSearch] = useState(safeFilters.search || '');
    const [filterPt, setFilterPt] = useState(safeFilters.pt ? (Array.isArray(safeFilters.pt) ? safeFilters.pt : String(safeFilters.pt).split(',')).map(s => String(s).trim()).filter(Boolean) : []);
    const [filterYear, setFilterYear] = useState(safeFilters.year ? (Array.isArray(safeFilters.year) ? safeFilters.year : String(safeFilters.year).split(',')).map(s => String(s).trim()).filter(Boolean) : []);
    const [filterSort, setFilterSort] = useState(typeof safeFilters.sort === 'string' ? safeFilters.sort : '');

    const activeAdvancedFilterCount = (filterPt.length > 0 ? 1 : 0) + (filterYear.length > 0 ? 1 : 0) + (filterSort ? 1 : 0);
    const hasAnyFilter = Boolean(filterSearch.trim() || activeAdvancedFilterCount > 0);

    const applyFilter = (overrides = {}) => {
        const nextSearch = overrides.search !== undefined ? overrides.search : filterSearch;
        const nextPt = overrides.pt !== undefined ? overrides.pt : filterPt;
        const nextYear = overrides.year !== undefined ? overrides.year : filterYear;
        const nextSort = overrides.sort !== undefined ? overrides.sort : filterSort;

        setCurrentPage(1);
        router.get(route('receivables.index'), {
            search: nextSearch,
            pt: Array.isArray(nextPt) ? nextPt.join(',') : nextPt,
            year: Array.isArray(nextYear) ? nextYear.join(',') : nextYear,
            sort: nextSort
        }, { preserveState: true, replace: true });
    };

    const resetFilter = () => {
        setCurrentPage(1);
        setFilterSearch('');
        setFilterPt([]);
        setFilterYear([]);
        setFilterSort('');
        setMobileFiltersOpen(false);
        router.get(route('receivables.index'), {}, { preserveState: true, replace: true });
    };

    const getFilteredDetails = (details) => {
        let detailsArray = details;
        if (typeof details === 'string') {
            try {
                detailsArray = JSON.parse(details);
            } catch {
                detailsArray = [];
            }
        }
        if (!Array.isArray(detailsArray)) return [];
        if (filterYear.length === 0) return detailsArray;
        return detailsArray.filter(d => filterYear.includes(String(d.year)));
    };

    const getFilteredTotal = (details) => {
        return getFilteredDetails(details).reduce((sum, d) => sum + Number(d.amount || 0), 0);
    };

    const { yearEntries, ptEntries, totalOutlets, totalPiutangKeseluruhan } = useMemo(() => {
        const safeItemsArr = Array.isArray(items) ? items : [];
        try {
            const summaryByYear = safeItemsArr.reduce((acc, item) => {
                const filteredDetails = getFilteredDetails(item.details);
                if (Array.isArray(filteredDetails)) {
                    filteredDetails.forEach(d => {
                        if (d && d.year && d.year !== 'Total') {
                            acc[d.year] = (acc[d.year] || 0) + Number(d.amount || 0);
                        }
                    });
                }
                return acc;
            }, {});

            const summaryByPT = safeItemsArr.reduce((acc, item) => {
                const companyName = item.company && item.company.name ? item.company.name : '-';
                if (companyName) {
                    acc[companyName] = (acc[companyName] || 0) + getFilteredTotal(item.details);
                }
                return acc;
            }, {});

            const safeSummaryByYear = (summaryByYear && typeof summaryByYear === 'object') ? summaryByYear : {};
            const safeSummaryByPT = (summaryByPT && typeof summaryByPT === 'object') ? summaryByPT : {};

            return {
                yearEntries: Object.entries(safeSummaryByYear).sort(([a], [b]) => Number(b) - Number(a)),
                ptEntries: Object.entries(safeSummaryByPT),
                totalOutlets: new Set(safeItemsArr.filter(item => getFilteredTotal(item.details) > 0).map(item => item.outlet && item.outlet.name ? item.outlet.name : '').filter(Boolean)).size,
                totalPiutangKeseluruhan: safeItemsArr.reduce((sum, item) => sum + getFilteredTotal(item.details), 0),
            };
        } catch (e) {
            console.error('Summary computation error:', e);
            return { yearEntries: [], ptEntries: [], totalOutlets: 0, totalPiutangKeseluruhan: 0 };
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items, filterYear]);

    const processedItems = useMemo(() => {
        const list = Array.isArray(items) ? [...items] : [];
        if (filterSort === 'terbesar') {
            list.sort((a, b) => getFilteredTotal(b.details) - getFilteredTotal(a.details));
        } else if (filterSort === 'terkecil') {
            list.sort((a, b) => getFilteredTotal(a.details) - getFilteredTotal(b.details));
        }
        return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items, filterSort, filterYear]);

    const paginatedItems = useMemo(() => {
        return processedItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    }, [processedItems, currentPage]);

    const formatRupiah = (number) => {
        return new Intl.NumberFormat('id-ID', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        }).format(number);
    };

    const formatInputCurrency = (val) => {
        if (!val) return '';
        const parts = val.toString().split('.');
        let intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return parts.length > 1 ? intPart + ',' + parts[1] : intPart;
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('id-ID', {
            day: 'numeric', month: 'long', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }) + ' WIB';
    };

    const { data, setData, post, processing, errors, reset } = useForm({
        id: '',
        company_id: '',
        outlet_name: '',
        details: [{ year: new Date().getFullYear().toString(), amount: '' }]
    });

    const openModal = (item = null) => {
        if (item) {
            setEditingItem(item);
            let parsedDetails = item.details;
            if (typeof parsedDetails === 'string') {
                try {
                    parsedDetails = JSON.parse(parsedDetails);
                } catch {
                    parsedDetails = [];
                }
            }
            const safeDetails = Array.isArray(parsedDetails) && parsedDetails.length > 0
                ? parsedDetails.map(d => ({ ...d }))
                : [{ year: new Date().getFullYear().toString(), amount: '' }];
            setData({
                id: item.id,
                company_id: item.company_id || '',
                outlet_name: item.outlet ? item.outlet.name : '',
                details: safeDetails
            });
        } else {
            setEditingItem(null);
            reset();
            setData('details', [{ year: new Date().getFullYear().toString(), amount: '' }]);
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        reset();
        setEditingItem(null);
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('receivables.store'), {
            preserveScroll: true,
            onSuccess: () => {
                closeModal();
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: 'Data piutang berhasil disimpan',
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 3000
                });
            }
        });
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Data?',
            text: "Data yang dihapus tidak dapat dikembalikan!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!'
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('receivables.destroy', id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus',
                            text: 'Data berhasil dihapus.',
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 3000
                        });
                    }
                });
            }
        });
    };

    const getLocalToday = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const dailyForm = useForm({
        billing_date: getLocalToday(),
        user_id: auth.user.id.toString(),
        outlet_name: '',
        result: ''
    });

    const submitDaily = (e) => {
        e.preventDefault();
        dailyForm.post(route('receivables.dailyReport.store'), {
            preserveScroll: true,
            onSuccess: () => {
                dailyForm.reset('outlet_name', 'result');
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil',
                    text: 'Laporan harian berhasil disimpan',
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 3000
                });
            }
        });
    };

    const formatBillingDate = (billingDate) => {
        if (!billingDate) return '-';
        const m = String(billingDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
        const dt = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(billingDate);
        return Number.isNaN(dt.getTime()) ? '-' : dt.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        });
    };

    // Generate year options from 2020 to 2030
    const yearOptions = Array.from({ length: 11 }, (_, i) => {
        const y = (2020 + i).toString();
        return { value: y, label: y };
    });

    const filterParams = {
        search: filterSearch,
        pt: Array.isArray(filterPt) ? filterPt.join(',') : filterPt,
        year: Array.isArray(filterYear) ? filterYear.join(',') : filterYear,
        sort: filterSort,
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-lg sm:text-xl text-gray-800 leading-tight">Data Piutang</h2>}
        >
            <Head title="Data Piutang" />

            <div className="space-y-4 sm:space-y-6 pb-6">
                {/* Tab Navigation */}
                <div className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 bg-white border border-gray-200 rounded-xl shadow-sm w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={() => setActiveTab('data')}
                        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ease-snappy ${
                            activeTab === 'data'
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                    >
                        <Wallet className="w-4 h-4 shrink-0" />
                        <span className="truncate">Data Piutang</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('daily')}
                        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ease-snappy ${
                            activeTab === 'daily'
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                    >
                        <ClipboardList className="w-4 h-4 shrink-0" />
                        <span className="truncate">Laporan Harian</span>
                    </button>
                </div>

                {activeTab === 'data' && (
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden animate-panel-enter">
                        {/* Header & Actions */}
                        <div className="p-4 sm:p-5 lg:p-6 border-b border-gray-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                                    <Wallet className="w-5 h-5 text-blue-600 shrink-0" />
                                    <span className="truncate">Daftar Piutang Outlet</span>
                                </h3>
                                <p className="text-xs text-gray-600 mt-0.5 tabular-nums">
                                    {processedItems.length} data piutang tercatat
                                </p>
                            </div>
                            <div className="flex items-center gap-2.5 w-full md:w-auto">
                                <ExportDropdown
                                    pdfRoute={route('receivables.export.pdf', filterParams)}
                                    excelRoute={route('receivables.export.excel', filterParams)}
                                    className="flex-1 md:flex-initial min-h-[44px] justify-center"
                                />
                                <PrimaryButton
                                    type="button"
                                    onClick={() => openModal()}
                                    className="flex-1 md:flex-initial justify-center min-h-[44px] whitespace-nowrap"
                                >
                                    <Plus className="w-4 h-4 mr-1.5 shrink-0" />
                                    Tambah
                                </PrimaryButton>
                            </div>
                        </div>

                        <div className="p-4 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
                            {/* Summary Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                                <div className="bg-slate-900 text-white border border-slate-800 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col justify-between min-w-0">
                                    <div>
                                        <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Total Semua Piutang</h4>
                                        <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums break-words mt-1.5 leading-snug">
                                            Rp {formatRupiah(totalPiutangKeseluruhan)}
                                        </p>
                                    </div>
                                    <p className="text-[11px] text-slate-300 mt-3 pt-2.5 border-t border-slate-800 leading-relaxed">
                                        Diperbarui: {formatDate(lastUpdated)}
                                    </p>
                                </div>

                                <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-row sm:flex-col items-center sm:items-start justify-between gap-3 min-w-0">
                                    <div className="min-w-0">
                                        <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Outlet Berpiutang</h4>
                                        <p className="text-xs text-gray-500 mt-1">Total outlet dengan saldo aktif</p>
                                    </div>
                                    <div className="flex items-baseline gap-1.5 shrink-0">
                                        <span className="text-3xl sm:text-4xl font-extrabold text-blue-700 tabular-nums">{totalOutlets}</span>
                                        <span className="text-xs sm:text-sm font-semibold text-gray-600">Outlet</span>
                                    </div>
                                </div>

                                <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col min-w-0">
                                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-gray-200">
                                        <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Berdasarkan Tahun</h4>
                                        <span className="text-[11px] font-medium text-gray-500 tabular-nums">{yearEntries.length} tahun</span>
                                    </div>
                                    <div className="max-h-40 overflow-y-auto custom-scrollbar pr-0.5 divide-y divide-gray-100">
                                        {yearEntries.map(([year, amount]) => (
                                            <div key={year} className="flex items-center justify-between gap-3 py-1.5 text-xs sm:text-sm">
                                                <span className="text-gray-600 font-semibold shrink-0 tabular-nums">{year}</span>
                                                <span className="font-bold text-gray-900 text-right tabular-nums break-words">Rp {formatRupiah(amount)}</span>
                                            </div>
                                        ))}
                                        {yearEntries.length === 0 && (
                                            <div className="text-xs text-gray-500 py-2">Belum ada rincian tahun.</div>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col min-w-0">
                                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-gray-200">
                                        <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Berdasarkan PT</h4>
                                        <span className="text-[11px] font-medium text-gray-500 tabular-nums">{ptEntries.length} PT</span>
                                    </div>
                                    <div className="max-h-40 overflow-y-auto custom-scrollbar pr-0.5 divide-y divide-gray-100">
                                        {ptEntries.map(([pt, amount]) => (
                                            <div key={pt} className="flex items-center justify-between gap-3 py-1.5 text-xs sm:text-sm">
                                                <span className="text-gray-700 font-medium leading-snug min-w-0 break-words">{pt}</span>
                                                <span className="font-bold text-gray-900 text-right tabular-nums shrink-0">Rp {formatRupiah(amount)}</span>
                                            </div>
                                        ))}
                                        {ptEntries.length === 0 && (
                                            <div className="text-xs text-gray-500 py-2">Belum ada rincian PT.</div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Filter Panel */}
                            <div className="bg-gray-50 border border-gray-200 p-3.5 sm:p-4 rounded-xl space-y-3">
                                {/* Mobile Quick Search & Filter Toggle */}
                                <div className="flex items-center gap-2 md:hidden">
                                    <div className="relative flex-1 min-w-0">
                                        <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={filterSearch}
                                            onChange={e => setFilterSearch(e.target.value)}
                                            onKeyDown={e => e.key === 'Enter' && applyFilter()}
                                            placeholder="Cari outlet, PT, tahun..."
                                            className="w-full min-h-[44px] pl-9 pr-9 py-2 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600"
                                        />
                                        {filterSearch && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setFilterSearch('');
                                                    applyFilter({ search: '' });
                                                }}
                                                aria-label="Hapus pencarian"
                                                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 text-gray-500 hover:text-gray-800 rounded-lg"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setMobileFiltersOpen(prev => !prev)}
                                        aria-expanded={mobileFiltersOpen}
                                        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold shrink-0 transition-all duration-150 ease-snappy active:scale-[0.98] ${
                                            mobileFiltersOpen || activeAdvancedFilterCount > 0
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                                        }`}
                                    >
                                        <SlidersHorizontal className="w-4 h-4 shrink-0" />
                                        <span>Filter</span>
                                        {activeAdvancedFilterCount > 0 && (
                                            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-white text-blue-700 text-[10px] font-bold tabular-nums">
                                                {activeAdvancedFilterCount}
                                            </span>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => applyFilter()}
                                        aria-label="Cari data"
                                        className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shrink-0 shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98]"
                                    >
                                        <Search className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Filter Grid (Collapsible on Mobile, Always Visible on md+) */}
                                <div className={`${mobileFiltersOpen ? 'grid animate-panel-enter pt-2 border-t border-gray-200 md:pt-0 md:border-t-0' : 'hidden'} md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 items-end`}>
                                    <div className="hidden md:block">
                                        <InputLabel value="Cari Outlet, PT, Nominal, Tahun..." />
                                        <TextInput
                                            type="text"
                                            className="w-full mt-1"
                                            placeholder="Ketik kata kunci..."
                                            value={filterSearch}
                                            onChange={e => setFilterSearch(e.target.value)}
                                            onKeyDown={e => e.key === 'Enter' && applyFilter()}
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Filter PT" />
                                        <div className="mt-1">
                                            <MultiSelect
                                                options={companies ? companies.map(c => ({ value: c.id.toString(), label: c.name })) : []}
                                                value={filterPt}
                                                onChange={setFilterPt}
                                                placeholder="Semua PT"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <InputLabel value="Filter Tahun" />
                                        <div className="mt-1">
                                            <MultiSelect
                                                options={yearOptions}
                                                value={filterYear}
                                                onChange={setFilterYear}
                                                placeholder="Semua Tahun"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <InputLabel value="Urutkan Nominal" />
                                        <div className="mt-1">
                                            <CustomSelect
                                                value={filterSort}
                                                onChange={(val) => setFilterSort(val)}
                                                searchable={false}
                                                options={[
                                                    { value: '', label: 'Terbaru (Default)' },
                                                    { value: 'terbesar', label: 'Terbesar' },
                                                    { value: 'terkecil', label: 'Terkecil' },
                                                ]}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-1">
                                        <PrimaryButton onClick={() => applyFilter()} type="button" className="min-h-[44px] justify-center">
                                            Terapkan
                                        </PrimaryButton>
                                        <SecondaryButton onClick={resetFilter} type="button" className="min-h-[44px] justify-center">
                                            Reset
                                        </SecondaryButton>
                                    </div>
                                </div>
                            </div>

                            {/* Mobile Card List (< md) */}
                            <div className="md:hidden space-y-3">
                                {paginatedItems.length > 0 ? paginatedItems.map((item) => {
                                    const filteredDetails = getFilteredDetails(item.details);
                                    const itemTotal = getFilteredTotal(item.details);

                                    return (
                                        <div
                                            key={item.id}
                                            className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <span className="inline-block text-[11px] font-semibold text-gray-700 bg-gray-100 border border-gray-200 rounded-md px-2 py-0.5 mb-1.5 max-w-full truncate">
                                                        {item.company ? item.company.name : '-'}
                                                    </span>
                                                    <h4 className="text-sm font-bold text-gray-900 leading-snug break-words">
                                                        {item.outlet ? item.outlet.name : '-'}
                                                    </h4>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="block text-[11px] font-medium text-gray-500">Total Piutang</span>
                                                    <span className="text-sm font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
                                                        Rp {formatRupiah(itemTotal)}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1.5">
                                                <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                                                    <span>Tahun</span>
                                                    <span>Nominal Piutang</span>
                                                </div>
                                                {filteredDetails.length > 0 ? (
                                                    <div className="divide-y divide-gray-200">
                                                        {filteredDetails.map((d, i) => (
                                                            <div key={i} className="flex items-center justify-between gap-2 py-1.5 first:pt-1 last:pb-0 text-xs">
                                                                <span className="font-semibold text-gray-800 tabular-nums">{d.year}</span>
                                                                <span className="font-semibold text-gray-900 tabular-nums text-right">
                                                                    Rp {formatRupiah(d.amount || 0)}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-gray-500 pt-1">Tidak ada rincian nominal.</p>
                                                )}
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openModal(item)}
                                                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-300 text-gray-800 hover:bg-gray-100 transition-all duration-150 ease-snappy active:scale-[0.98]"
                                                >
                                                    <Edit className="w-4 h-4 text-blue-600 shrink-0" />
                                                    <span>Edit</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(item.id)}
                                                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-300 text-red-700 hover:bg-gray-100 transition-all duration-150 ease-snappy active:scale-[0.98]"
                                                >
                                                    <Trash2 className="w-4 h-4 text-red-600 shrink-0" />
                                                    <span>Hapus</span>
                                                </button>
                                            </div>
                                        </div>
                                    );
                                }) : (
                                    <div className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-10 text-center space-y-3">
                                        <p className="text-sm font-medium text-gray-700">
                                            {hasAnyFilter ? 'Tidak ada data piutang yang cocok dengan filter.' : 'Belum ada data piutang.'}
                                        </p>
                                        {hasAnyFilter ? (
                                            <SecondaryButton type="button" onClick={resetFilter} className="min-h-[44px]">
                                                Reset Filter
                                            </SecondaryButton>
                                        ) : (
                                            <PrimaryButton type="button" onClick={() => openModal()} className="min-h-[44px]">
                                                <Plus className="w-4 h-4 mr-1.5" />
                                                Tambah Piutang
                                            </PrimaryButton>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Desktop & Tablet Table (md+) */}
                            <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-xl">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Nama PT</th>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Nama Outlet</th>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Tahun</th>
                                            <th className="px-5 py-3.5 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Nominal Piutang</th>
                                            <th className="px-5 py-3.5 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Total Piutang</th>
                                            <th className="px-5 py-3.5 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200 text-sm">
                                        {paginatedItems.length > 0 ? paginatedItems.map((item) => (
                                            <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-5 py-4 whitespace-nowrap font-medium text-gray-800">{item.company ? item.company.name : '-'}</td>
                                                <td className="px-5 py-4 whitespace-normal break-words max-w-xs lg:max-w-md font-semibold text-gray-900">{item.outlet ? item.outlet.name : '-'}</td>
                                                <td className="px-5 py-4 align-top">
                                                    {getFilteredDetails(item.details).map((d, i) => (
                                                        <div key={i} className="text-sm font-semibold text-gray-700 mb-1 last:mb-0 tabular-nums">
                                                            {d.year}
                                                        </div>
                                                    ))}
                                                </td>
                                                <td className="px-5 py-4 align-top text-right">
                                                    {getFilteredDetails(item.details).map((d, i) => (
                                                        <div key={i} className="text-sm text-gray-800 mb-1 last:mb-0 whitespace-nowrap tabular-nums">
                                                            Rp {formatRupiah(d.amount || 0)}
                                                        </div>
                                                    ))}
                                                </td>
                                                <td className="px-5 py-4 whitespace-nowrap text-right font-bold text-emerald-700 tabular-nums">
                                                    Rp {formatRupiah(getFilteredTotal(item.details))}
                                                </td>
                                                <td className="px-5 py-4 whitespace-nowrap text-right">
                                                    <div className="inline-flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openModal(item)}
                                                            aria-label={`Edit piutang ${item.outlet ? item.outlet.name : ''}`}
                                                            title="Edit"
                                                            className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg border border-gray-200 bg-white text-blue-600 hover:bg-gray-100 hover:text-blue-800 transition-colors"
                                                        >
                                                            <Edit className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(item.id)}
                                                            aria-label={`Hapus piutang ${item.outlet ? item.outlet.name : ''}`}
                                                            title="Hapus"
                                                            className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg border border-gray-200 bg-white text-red-600 hover:bg-gray-100 hover:text-red-800 transition-colors"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                                                    {hasAnyFilter ? 'Tidak ada data piutang yang cocok dengan filter.' : 'Belum ada data piutang.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {processedItems.length > 0 && (
                            <ClientPagination
                                total={processedItems.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                            />
                        )}
                    </div>
                )}

                {activeTab === 'daily' && (
                    <div className="space-y-4 sm:space-y-6 animate-panel-enter">
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
                            <h3 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2 mb-4 sm:mb-6">
                                <ClipboardList className="w-5 h-5 text-blue-600 shrink-0" />
                                <span>Form Laporan Harian Penagihan</span>
                            </h3>

                            <form onSubmit={submitDaily} className="space-y-4 sm:space-y-5 max-w-3xl">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <InputLabel value="Tanggal Penagihan" />
                                        <CustomDatePicker
                                            className="mt-1"
                                            value={dailyForm.data.billing_date}
                                            onChange={(val) => dailyForm.setData('billing_date', val)}
                                            ariaLabel="Tanggal Penagihan"
                                        />
                                        <InputError message={dailyForm.errors.billing_date} className="mt-2" />
                                    </div>
                                    <div>
                                        <InputLabel value="Nama Penagih" />
                                        <div className="mt-1">
                                            <SearchableSelect
                                                options={users ? users.map(u => ({ value: u.id.toString(), label: u.name })) : []}
                                                value={dailyForm.data.user_id}
                                                onChange={val => dailyForm.setData('user_id', val)}
                                            />
                                        </div>
                                        <InputError message={dailyForm.errors.user_id} className="mt-2" />
                                    </div>
                                </div>
                                <div>
                                    <InputLabel value="Nama Outlet" />
                                    <div className="mt-1">
                                        <TextInput
                                            className="w-full min-h-[44px]"
                                            placeholder="Masukkan nama outlet"
                                            value={dailyForm.data.outlet_name}
                                            onChange={e => dailyForm.setData('outlet_name', e.target.value)}
                                        />
                                    </div>
                                    <InputError message={dailyForm.errors.outlet_name} className="mt-2" />
                                </div>
                                <div>
                                    <InputLabel value="Hasil" />
                                    <textarea
                                        className="mt-1 block w-full border-gray-300 focus:border-blue-600 focus:ring-blue-600 rounded-xl shadow-sm text-sm"
                                        rows="3"
                                        placeholder="Catat hasil penagihan..."
                                        value={dailyForm.data.result}
                                        onChange={e => dailyForm.setData('result', e.target.value)}
                                    />
                                    <InputError message={dailyForm.errors.result} className="mt-2" />
                                </div>
                                <div className="flex justify-end pt-1">
                                    <PrimaryButton
                                        type="submit"
                                        disabled={dailyForm.processing}
                                        className="w-full sm:w-auto min-h-[44px] justify-center"
                                    >
                                        Simpan Laporan
                                    </PrimaryButton>
                                </div>
                            </form>
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6">
                            <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
                                <h3 className="text-base sm:text-lg font-bold text-gray-900">Riwayat Penagihan</h3>
                                <span className="text-xs font-medium text-gray-600 tabular-nums">{dailyReports.length} catatan</span>
                            </div>

                            {/* Mobile Cards (< md) */}
                            <div className="md:hidden space-y-3">
                                {dailyReports.length > 0 ? dailyReports.map((report) => (
                                    <div key={report.id} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2.5 shadow-sm">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <h4 className="text-sm font-bold text-gray-900 break-words leading-snug">
                                                    {report.outlet?.name || '-'}
                                                </h4>
                                                <p className="text-xs text-gray-600 mt-0.5">
                                                    Penagih: <span className="font-semibold text-gray-800">{report.user?.name || '-'}</span>
                                                </p>
                                            </div>
                                            <span className="text-xs font-semibold text-gray-700 bg-gray-100 border border-gray-200 rounded-md px-2 py-1 shrink-0 tabular-nums">
                                                {formatBillingDate(report.billing_date)}
                                            </span>
                                        </div>
                                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs sm:text-sm text-gray-800 leading-relaxed break-words">
                                            {report.result || '-'}
                                        </div>
                                    </div>
                                )) : (
                                    <div className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-10 text-center text-sm text-gray-600">
                                        Belum ada laporan harian penagihan.
                                    </div>
                                )}
                            </div>

                            {/* Desktop Table (md+) */}
                            <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-xl">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Tanggal</th>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Penagih</th>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Outlet</th>
                                            <th className="px-5 py-3.5 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">Hasil</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200 text-sm">
                                        {dailyReports.length > 0 ? dailyReports.map((report) => (
                                            <tr key={report.id} className="hover:bg-gray-50 transition-colors">
                                                <td className="px-5 py-4 whitespace-nowrap tabular-nums text-gray-700">
                                                    {formatBillingDate(report.billing_date)}
                                                </td>
                                                <td className="px-5 py-4 whitespace-nowrap font-medium text-gray-900">{report.user?.name || '-'}</td>
                                                <td className="px-5 py-4 whitespace-normal break-words font-semibold text-gray-900">{report.outlet?.name || '-'}</td>
                                                <td className="px-5 py-4 text-sm text-gray-800 leading-relaxed">{report.result || '-'}</td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                                                    Belum ada laporan harian.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <Modal show={isModalOpen} onClose={closeModal} maxWidth="2xl">
                <form onSubmit={submit} className="p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-gray-200">
                        <h2 className="text-base sm:text-lg font-bold text-gray-900">
                            {editingItem ? 'Edit Data Piutang' : 'Tambah Data Piutang'}
                        </h2>
                        <button
                            type="button"
                            onClick={closeModal}
                            aria-label="Tutup modal"
                            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="space-y-4 max-h-[62vh] overflow-y-auto pr-1 custom-scrollbar">
                        <div>
                            <InputLabel htmlFor="company_id" value="Nama PT (Perusahaan)" />
                            <div className="mt-1">
                                <CustomSelect
                                    value={data.company_id}
                                    onChange={(val) => setData('company_id', val)}
                                    placeholder="Pilih PT..."
                                    options={[
                                        { value: '', label: 'Pilih PT...' },
                                        ...(companies || []).map((c) => ({ value: c.id, label: c.name })),
                                    ]}
                                />
                            </div>
                            <InputError message={errors.company_id} className="mt-2" />
                        </div>

                        <div>
                            <InputLabel htmlFor="outlet_name" value="Nama Outlet" />
                            <TextInput
                                id="outlet_name"
                                className="mt-1 block w-full min-h-[44px]"
                                placeholder="Masukkan nama outlet"
                                value={data.outlet_name}
                                onChange={e => setData('outlet_name', e.target.value)}
                            />
                            <InputError message={errors.outlet_name} className="mt-2" />
                        </div>

                        <div className="pt-2">
                            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                                <h4 className="text-sm font-bold text-gray-900">Daftar Piutang per Tahun</h4>
                                <button
                                    type="button"
                                    onClick={() => setData('details', [...data.details, { year: new Date().getFullYear().toString(), amount: '' }])}
                                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-150 ease-snappy active:scale-[0.98]"
                                >
                                    <Plus className="w-3.5 h-3.5 shrink-0" />
                                    <span>Tambah Tahun</span>
                                </button>
                            </div>

                            <div className="space-y-2.5">
                                {data.details.map((detail, index) => (
                                    <div
                                        key={index}
                                        className="grid grid-cols-[1fr_auto] sm:grid-cols-[112px_1fr_auto] gap-2.5 items-center bg-gray-50 sm:bg-transparent border border-gray-200 sm:border-0 rounded-xl p-3 sm:p-0"
                                    >
                                        <div className="order-1">
                                            <label className="block sm:hidden text-[11px] font-semibold text-gray-600 mb-1">Tahun</label>
                                            <TextInput
                                                type="number"
                                                className="w-full min-h-[44px] tabular-nums"
                                                placeholder="Tahun"
                                                value={detail.year}
                                                onChange={e => {
                                                    const newDetails = data.details.map((item, i) =>
                                                        i === index ? { ...item, year: e.target.value } : item
                                                    );
                                                    setData('details', newDetails);
                                                }}
                                            />
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                const newDetails = data.details.filter((_, i) => i !== index);
                                                setData('details', newDetails);
                                            }}
                                            aria-label={`Hapus baris tahun ${detail.year || index + 1}`}
                                            className="order-2 sm:order-3 self-end sm:self-center inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-gray-200 bg-white text-red-600 hover:bg-gray-100 hover:text-red-800 transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>

                                        <div className="col-span-2 sm:col-span-1 order-3 sm:order-2">
                                            <label className="block sm:hidden text-[11px] font-semibold text-gray-600 mb-1">Nominal Piutang</label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                    <span className="text-gray-500 text-sm font-medium">Rp</span>
                                                </div>
                                                <TextInput
                                                    type="text"
                                                    inputMode="decimal"
                                                    className="w-full min-h-[44px] pl-10 font-mono text-right tabular-nums"
                                                    placeholder="0"
                                                    value={detail.amount !== undefined && detail.amount !== null ? formatInputCurrency(detail.amount) : ''}
                                                    onChange={e => {
                                                        let rawStr = e.target.value.split('.').join('').replace(',', '.').replace(/[^0-9.]/g, '');
                                                        let parts = rawStr.split('.');
                                                        if (parts.length > 2) rawStr = parts[0] + '.' + parts.slice(1).join('');
                                                        parts = rawStr.split('.');
                                                        if (parts.length > 1) rawStr = parts[0] + '.' + parts[1].substring(0, 2);

                                                        const newDetails = data.details.map((item, i) =>
                                                            i === index ? { ...item, amount: rawStr } : item
                                                        );
                                                        setData('details', newDetails);
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-4 p-3.5 sm:p-4 bg-gray-50 rounded-xl border border-gray-200 flex flex-wrap justify-between items-center gap-2">
                                <span className="text-sm font-semibold text-gray-700">Total Piutang:</span>
                                <span className="text-lg sm:text-xl font-extrabold text-emerald-700 tabular-nums">
                                    Rp {formatRupiah(data.details.reduce((sum, d) => sum + (parseFloat(d.amount) || 0), 0))}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-200 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                        <SecondaryButton type="button" onClick={closeModal} className="w-full sm:w-auto min-h-[44px] justify-center">
                            Batal
                        </SecondaryButton>
                        <PrimaryButton type="submit" disabled={processing} className="w-full sm:w-auto min-h-[44px] justify-center">
                            Simpan
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

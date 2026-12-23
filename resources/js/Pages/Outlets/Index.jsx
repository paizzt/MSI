import React, { useState, useEffect, useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import Modal from '@/Components/Modal';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import CustomSelect from '@/Components/CustomSelect';
import SearchableSelect from '@/Components/SearchableSelect';
import Swal from 'sweetalert2';
import {
    Store,
    Plus,
    Edit,
    Trash2,
    X,
    MapPin,
    Phone,
    User as UserIcon,
    Building2,
    Briefcase,
    Search,
    SlidersHorizontal,
    RefreshCw,
    Star,
    GitBranch,
    Tag,
    Navigation,
} from 'lucide-react';

const OUTLET_TYPE_OPTIONS = [
    { value: 'RS', label: 'Rumah Sakit (RS)' },
    { value: 'DINKES', label: 'Dinas Kesehatan (DINKES)' },
    { value: 'KLINIK', label: 'Klinik' },
    { value: 'APOTEK', label: 'Apotek' },
    { value: 'LAINNYA', label: 'Lainnya' },
];

export default function Index({ outlets = [], areas = [], areaProvinces = [] }) {
    const { auth, flash } = usePage().props;

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingOutlet, setEditingOutlet] = useState(null);
    const [formProvince, setFormProvince] = useState('');

    const [selectedIds, setSelectedIds] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterProvince, setFilterProvince] = useState('');
    const [filterCity, setFilterCity] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterPareto, setFilterPareto] = useState(false);
    const [showMobileFilters, setShowMobileFilters] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        name: '',
        type: '',
        marketing_area_id: '',
        pic_name: '',
        pic_position: '',
        phone: '',
        coordinates: '',
        is_pareto: false,
    });

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({
                icon: 'success',
                title: 'Berhasil',
                text: flash.success,
                showConfirmButton: false,
                timer: 1600,
            });
            setIsModalOpen(false);
            setEditingOutlet(null);
            setFormProvince('');
            reset();
        }
        if (flash?.error) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal',
                text: flash.error,
            });
        }
    }, [flash]);

    const areaById = useMemo(() => {
        const map = new Map();
        (areas || []).forEach((a) => map.set(Number(a.id), a));
        return map;
    }, [areas]);

    const areaByUpperName = useMemo(() => {
        const map = new Map();
        (areas || []).forEach((a) => {
            const key = String(a.name || '').trim().toUpperCase();
            if (key && !map.has(key)) map.set(key, a);
        });
        return map;
    }, [areas]);

    const resolveOutletArea = (outlet) => {
        if (outlet.marketing_area) return outlet.marketing_area;
        if (outlet.marketing_area_id && areaById.has(Number(outlet.marketing_area_id))) {
            return areaById.get(Number(outlet.marketing_area_id));
        }
        const cityKey = String(outlet.city || '').trim().toUpperCase();
        if (cityKey && areaByUpperName.has(cityKey)) {
            return areaByUpperName.get(cityKey);
        }
        return null;
    };

    const orderedProvinces = useMemo(() => {
        const list = Array.isArray(areaProvinces) && areaProvinces.length > 0 ? [...areaProvinces] : [];
        (areas || []).forEach((a) => {
            if (a.province && !list.includes(a.province)) list.push(a.province);
        });
        return list;
    }, [areaProvinces, areas]);

    const filterProvinceOptions = useMemo(
        () => [
            { value: '', label: 'Semua Provinsi' },
            ...orderedProvinces.map((p) => ({ value: p, label: p })),
        ],
        [orderedProvinces]
    );

    const formProvinceOptions = useMemo(
        () => [
            { value: '', label: 'Pilih Provinsi...' },
            ...orderedProvinces.map((p) => ({ value: p, label: p })),
        ],
        [orderedProvinces]
    );

    const formCityOptions = useMemo(() => {
        if (!formProvince) return [];
        return (areas || [])
            .filter((a) => a.province === formProvince)
            .map((a) => ({ value: String(a.id), label: a.name }));
    }, [areas, formProvince]);

    const types = useMemo(
        () => [...new Set((outlets || []).map((o) => o.type).filter(Boolean))].sort(),
        [outlets]
    );

    const filterCityOptions = useMemo(() => {
        const citySet = new Set();
        (outlets || []).forEach((o) => {
            const area = resolveOutletArea(o);
            const prov = area?.province || '';
            if (filterProvince && prov !== filterProvince) return;
            const cityName = (area?.name || o.city || '').trim().toUpperCase();
            if (cityName) citySet.add(cityName);
        });
        return [
            { value: '', label: 'Semua Kota / Kab' },
            ...[...citySet].sort().map((c) => ({ value: c, label: c })),
        ];
    }, [outlets, filterProvince, areaById, areaByUpperName]);

    const filteredOutlets = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return (outlets || []).filter((outlet) => {
            const area = resolveOutletArea(outlet);
            const cityName = (area?.name || outlet.city || '').trim();
            const provName = (area?.province || '').trim();

            const matchSearch =
                q === '' ||
                (outlet.name || '').toLowerCase().includes(q) ||
                cityName.toLowerCase().includes(q) ||
                provName.toLowerCase().includes(q) ||
                (outlet.pic_name || '').toLowerCase().includes(q) ||
                (outlet.phone || '').toLowerCase().includes(q);
            const matchType = filterType ? outlet.type === filterType : true;
            const matchProvince = filterProvince ? provName === filterProvince : true;
            const matchCity = filterCity ? cityName.toUpperCase() === filterCity : true;
            const matchPareto = filterPareto ? Boolean(outlet.is_pareto) : true;

            return matchSearch && matchType && matchProvince && matchCity && matchPareto;
        });
    }, [outlets, searchTerm, filterType, filterProvince, filterCity, filterPareto, areaById, areaByUpperName]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filterType, filterProvince, filterCity, filterPareto, itemsPerPage]);

    const currentOutlets = useMemo(
        () => filteredOutlets.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
        [filteredOutlets, currentPage, itemsPerPage]
    );

    const hasActiveFilters = Boolean(
        searchTerm.trim() || filterProvince || filterCity || filterType || filterPareto
    );

    const activeFilterBadgeCount = [filterProvince, filterCity, filterType, filterPareto].filter(Boolean).length;

    const resetFilters = () => {
        setSearchTerm('');
        setFilterProvince('');
        setFilterCity('');
        setFilterType('');
        setFilterPareto(false);
    };

    const totalOutlet = outlets.length;
    const totalRS = useMemo(() => outlets.filter((o) => o.type === 'RS').length, [outlets]);
    const totalDinkes = useMemo(() => outlets.filter((o) => o.type === 'DINKES').length, [outlets]);
    const totalKlinik = useMemo(() => outlets.filter((o) => o.type === 'KLINIK').length, [outlets]);
    const totalPareto = useMemo(() => outlets.filter((o) => Boolean(o.is_pareto)).length, [outlets]);

    const allFilteredSelected =
        filteredOutlets.length > 0 && filteredOutlets.every((o) => selectedIds.includes(o.id));

    const handleSelectAll = (e) => {
        if (e.target.checked) {
            setSelectedIds(filteredOutlets.map((o) => o.id));
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectOne = (id) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingOutlet(null);
        clearErrors();
        reset();
        setFormProvince(filterProvince || '');
        setIsModalOpen(true);
    };

    const openEditModal = (outlet) => {
        setIsEditMode(true);
        setEditingOutlet(outlet);
        clearErrors();

        const resolvedArea = resolveOutletArea(outlet);
        setFormProvince(resolvedArea?.province || '');

        setData({
            name: outlet.name || '',
            type: outlet.type || '',
            marketing_area_id: resolvedArea ? String(resolvedArea.id) : outlet.marketing_area_id ? String(outlet.marketing_area_id) : '',
            pic_name: outlet.pic_name || '',
            pic_position: outlet.pic_position || '',
            phone: outlet.phone || '',
            coordinates: outlet.coordinates || '',
            is_pareto: Boolean(outlet.is_pareto),
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (processing) return;
        setIsModalOpen(false);
        setEditingOutlet(null);
        clearErrors();
    };

    const handleFormProvinceChange = (prov) => {
        setFormProvince(prov);
        setData('marketing_area_id', '');
    };

    const submitForm = (e) => {
        e.preventDefault();
        if (isEditMode && editingOutlet) {
            put(route('outlets.update', editingOutlet.id), { preserveScroll: true });
        } else {
            post(route('outlets.store'), { preserveScroll: true });
        }
    };

    const handleDelete = (outlet) => {
        Swal.fire({
            title: 'Hapus Outlet?',
            text: `Outlet "${outlet.name}" akan dihapus permanen dan tidak dapat dikembalikan.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('outlets.destroy', outlet.id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        setSelectedIds((prev) => prev.filter((id) => id !== outlet.id));
                    },
                });
            }
        });
    };

    const handleBulkDelete = () => {
        Swal.fire({
            title: 'Hapus Outlet Terpilih?',
            text: `${selectedIds.length} outlet yang dipilih akan dihapus permanen.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                router.post(
                    route('outlets.bulkDestroy'),
                    { ids: selectedIds },
                    {
                        preserveScroll: true,
                        onSuccess: () => setSelectedIds([]),
                    }
                );
            }
        });
    };

    const handleDeleteMapping = (mappingId, rawName) => {
        Swal.fire({
            title: 'Hapus Pemetaan Typo?',
            text: `Nama "${rawName}" akan dihapus dari pemetaan outlet ini.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#9c1a1c',
            cancelButtonColor: '#475569',
            confirmButtonText: 'Ya, Hapus',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('outlet-mappings.destroy', mappingId), {
                    preserveScroll: true,
                    onSuccess: () => {
                        setEditingOutlet((prev) =>
                            prev
                                ? {
                                      ...prev,
                                      mappings: (prev.mappings || []).filter((m) => m.id !== mappingId),
                                  }
                                : prev
                        );
                        Swal.fire({
                            icon: 'success',
                            title: 'Terhapus',
                            text: 'Pemetaan nama berhasil dihapus.',
                            showConfirmButton: false,
                            timer: 1400,
                        });
                    },
                });
            }
        });
    };

    const exportQueryString = useMemo(() => {
        const params = new URLSearchParams();
        if (searchTerm.trim()) params.set('search', searchTerm.trim());
        if (filterProvince) params.set('province', filterProvince);
        if (filterCity) params.set('city', filterCity);
        if (filterType) params.set('type', filterType);
        if (filterPareto) params.set('pareto', '1');
        return params.toString();
    }, [searchTerm, filterProvince, filterCity, filterType, filterPareto]);

    const pdfRoute = exportQueryString
        ? `${route('outlets.export.pdf')}?${exportQueryString}`
        : route('outlets.export.pdf');
    const excelRoute = exportQueryString
        ? `${route('outlets.export.excel')}?${exportQueryString}`
        : route('outlets.export.excel');

    const statCards = [
        {
            key: 'all',
            label: 'Total Outlet',
            value: totalOutlet,
            icon: Store,
            active: !filterType && !filterPareto,
            onClick: () => {
                setFilterType('');
                setFilterPareto(false);
            },
        },
        {
            key: 'rs',
            label: 'Rumah Sakit',
            value: totalRS,
            icon: Building2,
            active: filterType === 'RS' && !filterPareto,
            onClick: () => {
                setFilterType(filterType === 'RS' ? '' : 'RS');
                setFilterPareto(false);
            },
        },
        {
            key: 'dinkes',
            label: 'Dinas Kesehatan',
            value: totalDinkes,
            icon: Store,
            active: filterType === 'DINKES' && !filterPareto,
            onClick: () => {
                setFilterType(filterType === 'DINKES' ? '' : 'DINKES');
                setFilterPareto(false);
            },
        },
        {
            key: 'klinik',
            label: 'Klinik',
            value: totalKlinik,
            icon: Store,
            active: filterType === 'KLINIK' && !filterPareto,
            onClick: () => {
                setFilterType(filterType === 'KLINIK' ? '' : 'KLINIK');
                setFilterPareto(false);
            },
        },
        {
            key: 'pareto',
            label: 'Outlet Pareto',
            value: totalPareto,
            icon: Star,
            active: filterPareto,
            onClick: () => {
                setFilterPareto(!filterPareto);
                setFilterType('');
            },
        },
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">
                    Data Outlet
                </h2>
            }
        >
            <Head title="Data Outlet" />

            <div className="pb-6 pt-0 space-y-5">
                {/* Header Banner */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-blue-600 text-white inline-flex items-center justify-center shrink-0">
                            <Store className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                Daftar Outlet
                            </h1>
                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                {totalOutlet} outlet terdaftar
                                {hasActiveFilters ? ` · ${filteredOutlets.length} sesuai filter` : ''}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto">
                        <div className="w-full sm:w-auto [&>div]:w-full sm:[&>div]:w-auto [&_button]:w-full sm:[&_button]:w-auto [&_button]:justify-center">
                            <ExportDropdown
                                pdfRoute={pdfRoute}
                                excelRoute={excelRoute}
                                availableColumns={[
                                    'No',
                                    'Nama Outlet',
                                    'Jenis',
                                    'Provinsi',
                                    'Kota/Kabupaten',
                                    'Nama PIC',
                                    'No. HP',
                                    'Pareto',
                                ]}
                            />
                        </div>
                        <Link
                            href={route('outlet-mappings.index')}
                            className="min-h-[44px] px-3.5 py-2.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                        >
                            <GitBranch className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                            <span>Pemetaan</span>
                        </Link>
                        {selectedIds.length > 0 && (
                            <button
                                type="button"
                                onClick={handleBulkDelete}
                                className="col-span-2 sm:col-span-1 min-h-[44px] px-3.5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer tabular-nums"
                            >
                                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Hapus ({selectedIds.length})</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="col-span-2 sm:col-span-1 min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                        >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Tambah Outlet</span>
                        </button>
                    </div>
                </div>

                {/* 5 Interactive Stat Filter Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {statCards.map((card, idx) => {
                        const Icon = card.icon;
                        const isLastOddMobile = idx === statCards.length - 1;
                        return (
                            <button
                                key={card.key}
                                type="button"
                                onClick={card.onClick}
                                className={`${
                                    isLastOddMobile ? 'col-span-2 sm:col-span-1' : ''
                                } text-left rounded-2xl p-4 border shadow-sm flex items-center gap-3 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                    card.active
                                        ? 'bg-slate-900 border-slate-900 text-white'
                                        : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                <span
                                    className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${
                                        card.active
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                                    }`}
                                >
                                    <Icon className="w-5 h-5" aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                    <p
                                        className={`text-xs font-semibold truncate ${
                                            card.active ? 'text-slate-300' : 'text-slate-600'
                                        }`}
                                    >
                                        {card.label}
                                    </p>
                                    <p className="text-xl sm:text-2xl font-extrabold tabular-nums leading-tight mt-0.5">
                                        {card.value}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Filter Bar Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 relative z-20 space-y-3">
                    {/* Mobile compact search + Filter toggle */}
                    <div className="flex md:hidden items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <TextInput
                                type="text"
                                className="w-full min-h-[44px] pl-9 pr-3 text-sm rounded-xl"
                                placeholder="Cari nama outlet, kota, PIC..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowMobileFilters((v) => !v)}
                            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                                showMobileFilters || activeFilterBadgeCount > 0
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-300'
                            }`}
                        >
                            <SlidersHorizontal className="w-4 h-4" />
                            <span>
                                Filter{activeFilterBadgeCount > 0 ? ` (${activeFilterBadgeCount})` : ''}
                            </span>
                        </button>
                    </div>

                    {/* Desktop grid & mobile expandable grid */}
                    <div
                        className={`${
                            showMobileFilters ? 'grid' : 'hidden md:grid'
                        } grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end`}
                    >
                        <div className="hidden md:block lg:col-span-4 min-w-0">
                            <InputLabel value="Pencarian" className="text-xs mb-1" />
                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <TextInput
                                    type="text"
                                    className="w-full min-h-[42px] pl-9 pr-3 text-sm rounded-xl"
                                    placeholder="Cari nama outlet, kota, atau PIC..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="lg:col-span-3 min-w-0">
                            <InputLabel value="Provinsi" className="text-xs mb-1" />
                            <CustomSelect
                                value={filterProvince}
                                onChange={(val) => {
                                    setFilterProvince(val);
                                    setFilterCity('');
                                }}
                                options={filterProvinceOptions}
                                icon={MapPin}
                                placeholder="Semua Provinsi"
                            />
                        </div>

                        <div className="lg:col-span-3 min-w-0">
                            <InputLabel value="Kota / Kabupaten" className="text-xs mb-1" />
                            <CustomSelect
                                value={filterCity}
                                onChange={setFilterCity}
                                options={filterCityOptions}
                                placeholder="Semua Kota / Kab"
                            />
                        </div>

                        <div className="lg:col-span-2 flex items-end gap-2 min-w-0">
                            <div className="flex-1 min-w-0">
                                <InputLabel value="Jenis" className="text-xs mb-1" />
                                <CustomSelect
                                    value={filterType}
                                    onChange={setFilterType}
                                    options={[
                                        { value: '', label: 'Semua Jenis' },
                                        ...types.map((t) => ({ value: t, label: t })),
                                    ]}
                                    searchable={false}
                                    placeholder="Semua Jenis"
                                />
                            </div>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    title="Reset semua filter"
                                    aria-label="Reset semua filter"
                                    className="min-w-[42px] min-h-[42px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Data Container */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-slate-700 tabular-nums">
                            Menampilkan <strong className="text-slate-900">{filteredOutlets.length}</strong> outlet
                        </span>
                        {selectedIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                                Batal pilih ({selectedIds.length})
                            </button>
                        )}
                    </div>

                    {/* Mobile Cards (< md) */}
                    <div className="md:hidden divide-y divide-slate-200">
                        {currentOutlets.length > 0 ? (
                            currentOutlets.map((outlet) => {
                                const area = resolveOutletArea(outlet);
                                const cityLabel = area?.name || outlet.city || '-';
                                const provLabel = area?.province || '';
                                const checked = selectedIds.includes(outlet.id);

                                return (
                                    <div key={outlet.id} className="p-4 space-y-2.5 bg-white">
                                        <div className="flex items-start gap-3">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => handleSelectOne(outlet.id)}
                                                aria-label={`Pilih ${outlet.name}`}
                                                className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-600 w-4 h-4 shrink-0"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-start justify-between gap-2">
                                                    <p className="font-bold text-sm text-slate-900 uppercase break-words leading-snug">
                                                        {outlet.name}
                                                    </p>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        {outlet.is_pareto ? (
                                                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold uppercase">
                                                                Pareto
                                                            </span>
                                                        ) : null}
                                                        {outlet.type && (
                                                            <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                                                                {outlet.type}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1.5 text-xs text-slate-700 mt-1">
                                                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                                    <span className="font-medium truncate">
                                                        {cityLabel}
                                                        {provLabel ? ` · ${provLabel}` : ''}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {outlet.pic_name && (
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 space-y-0.5">
                                                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                                                    <UserIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                                    <span>{outlet.pic_name}</span>
                                                    {outlet.pic_position && (
                                                        <span className="font-normal text-slate-600">
                                                            ({outlet.pic_position})
                                                        </span>
                                                    )}
                                                </p>
                                                {outlet.phone && (
                                                    <p className="text-blue-700 font-medium flex items-center gap-1.5 tabular-nums">
                                                        <Phone className="w-3.5 h-3.5 shrink-0" />
                                                        <span>{outlet.phone}</span>
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-100">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(outlet)}
                                                className="min-h-[44px] px-3 py-2 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                            >
                                                <Edit className="w-3.5 h-3.5" />
                                                <span>Edit</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(outlet)}
                                                className="min-h-[44px] px-3 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-slate-300 hover:border-red-600 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                <span>Hapus</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <EmptyOutletState
                                hasActiveFilters={hasActiveFilters}
                                onReset={resetFilters}
                                onAdd={openCreateModal}
                            />
                        )}
                    </div>

                    {/* Desktop Table (>= md) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-slate-700">
                            <thead className="text-[11px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3.5 w-12 text-center">
                                        <input
                                            type="checkbox"
                                            onChange={handleSelectAll}
                                            checked={allFilteredSelected}
                                            aria-label="Pilih semua outlet"
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                                        />
                                    </th>
                                    <th className="px-4 py-3.5">Nama Outlet</th>
                                    <th className="px-4 py-3.5 whitespace-nowrap">Jenis</th>
                                    <th className="px-4 py-3.5">Kota / Kabupaten &amp; Provinsi</th>
                                    <th className="px-4 py-3.5">Data PIC</th>
                                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {currentOutlets.length > 0 ? (
                                    currentOutlets.map((outlet) => {
                                        const area = resolveOutletArea(outlet);
                                        const cityLabel = area?.name || outlet.city || '-';
                                        const provLabel = area?.province || '';

                                        return (
                                            <tr key={outlet.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-4 py-3.5 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedIds.includes(outlet.id)}
                                                        onChange={() => handleSelectOne(outlet.id)}
                                                        aria-label={`Pilih ${outlet.name}`}
                                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                                                    />
                                                </td>
                                                <td className="px-4 py-3.5 max-w-[280px]">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-bold text-slate-900 uppercase break-words">
                                                            {outlet.name}
                                                        </span>
                                                        {outlet.is_pareto ? (
                                                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                                                                Pareto
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    {outlet.mappings && outlet.mappings.length > 0 && (
                                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                                            {outlet.mappings.length} nama pemetaan
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    {outlet.type ? (
                                                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-xs font-bold">
                                                            {outlet.type}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">-</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-start gap-1.5">
                                                        <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                                        <div className="min-w-0">
                                                            <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                                                                {cityLabel}
                                                            </p>
                                                            {provLabel && (
                                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                                    {provLabel}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    {outlet.pic_name ? (
                                                        <div className="space-y-0.5">
                                                            <p className="font-semibold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                                                                <UserIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                                                <span>{outlet.pic_name}</span>
                                                            </p>
                                                            {outlet.pic_position && (
                                                                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                                                                    <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                                                                    <span>{outlet.pic_position}</span>
                                                                </p>
                                                            )}
                                                            {outlet.phone && (
                                                                <p className="text-xs text-blue-700 font-medium flex items-center gap-1.5 tabular-nums">
                                                                    <Phone className="w-3 h-3 shrink-0" />
                                                                    <span>{outlet.phone}</span>
                                                                </p>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-500">-</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(outlet)}
                                                            aria-label={`Edit ${outlet.name}`}
                                                            title="Edit Outlet"
                                                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-blue-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors cursor-pointer"
                                                        >
                                                            <Edit className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(outlet)}
                                                            aria-label={`Hapus ${outlet.name}`}
                                                            title="Hapus Outlet"
                                                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-red-700 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors cursor-pointer"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="p-0">
                                            <EmptyOutletState
                                                hasActiveFilters={hasActiveFilters}
                                                onReset={resetFilters}
                                                onAdd={openCreateModal}
                                            />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {filteredOutlets.length > 0 && (
                        <div className="border-t border-slate-200">
                            <ClientPagination
                                total={filteredOutlets.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* POPUP MODAL: TAMBAH OUTLET BARU / EDIT OUTLET */}
            <Modal show={isModalOpen} onClose={closeModal} maxWidth="2xl">
                <form onSubmit={submitForm} className="overflow-hidden">
                    <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-900 text-white">
                        <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 h-9 rounded-xl bg-blue-600 text-white inline-flex items-center justify-center shrink-0">
                                {isEditMode ? <Edit className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
                            </span>
                            <div className="min-w-0">
                                <h3 className="text-base sm:text-lg font-bold truncate">
                                    {isEditMode ? 'Edit Data Outlet' : 'Tambah Outlet Baru'}
                                </h3>
                                <p className="text-xs text-slate-300 truncate mt-0.5">
                                    Lengkapi identitas outlet, wilayah provinsi &amp; kota, serta data PIC.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={closeModal}
                            aria-label="Tutup modal outlet"
                            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer shrink-0"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="p-5 sm:p-6 space-y-5 max-h-[72vh] overflow-y-auto custom-scrollbar">
                        {/* Section 1: Informasi Utama & Wilayah */}
                        <div className="space-y-4">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-2 flex items-center gap-2">
                                <Store className="w-4 h-4 text-blue-700" aria-hidden="true" />
                                <span>Informasi Utama &amp; Wilayah</span>
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <InputLabel htmlFor="outlet_name" value="Nama Outlet *" />
                                    <TextInput
                                        id="outlet_name"
                                        className="mt-1 block w-full min-h-[44px]"
                                        placeholder="Contoh: RSUD Labuang Baji"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.name} className="mt-1" />
                                </div>

                                <div className="sm:col-span-2">
                                    <InputLabel value="Jenis Outlet *" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={data.type}
                                            onChange={(val) => setData('type', val)}
                                            options={[
                                                { value: '', label: 'Pilih Jenis Outlet...' },
                                                ...OUTLET_TYPE_OPTIONS,
                                            ]}
                                            icon={Tag}
                                            searchable={false}
                                            placeholder="Pilih Jenis Outlet..."
                                        />
                                    </div>
                                    <InputError message={errors.type} className="mt-1" />
                                </div>

                                <div>
                                    <InputLabel value="1. Provinsi *" />
                                    <div className="mt-1">
                                        <CustomSelect
                                            value={formProvince}
                                            onChange={handleFormProvinceChange}
                                            options={formProvinceOptions}
                                            icon={MapPin}
                                            placeholder="Pilih Provinsi..."
                                        />
                                    </div>
                                </div>

                                <div>
                                    <InputLabel value="2. Kota / Kabupaten *" />
                                    <div className="mt-1">
                                        <SearchableSelect
                                            value={data.marketing_area_id ? String(data.marketing_area_id) : ''}
                                            onChange={(val) => setData('marketing_area_id', val)}
                                            options={formCityOptions}
                                            disabled={!formProvince}
                                            placeholder={
                                                formProvince
                                                    ? `Pilih kota di ${formProvince}...`
                                                    : 'Pilih provinsi dulu...'
                                            }
                                        />
                                    </div>
                                    <InputError message={errors.marketing_area_id} className="mt-1" />
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Data PIC */}
                        <div className="space-y-4">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-2 flex items-center gap-2">
                                <UserIcon className="w-4 h-4 text-blue-700" aria-hidden="true" />
                                <span>Data PIC &amp; Koordinat (Opsional)</span>
                            </h4>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <InputLabel htmlFor="outlet_pic_name" value="Nama PIC" />
                                    <TextInput
                                        id="outlet_pic_name"
                                        className="mt-1 block w-full min-h-[44px]"
                                        placeholder="Nama kontak penanggung jawab"
                                        value={data.pic_name}
                                        onChange={(e) => setData('pic_name', e.target.value)}
                                    />
                                    <InputError message={errors.pic_name} className="mt-1" />
                                </div>

                                <div>
                                    <InputLabel htmlFor="outlet_pic_position" value="Jabatan PIC" />
                                    <TextInput
                                        id="outlet_pic_position"
                                        className="mt-1 block w-full min-h-[44px]"
                                        placeholder="Contoh: Kepala Pengadaan"
                                        value={data.pic_position}
                                        onChange={(e) => setData('pic_position', e.target.value)}
                                    />
                                    <InputError message={errors.pic_position} className="mt-1" />
                                </div>

                                <div>
                                    <InputLabel htmlFor="outlet_phone" value="No. HP / WhatsApp" />
                                    <TextInput
                                        id="outlet_phone"
                                        className="mt-1 block w-full min-h-[44px] tabular-nums"
                                        placeholder="Contoh: 0812xxxxxxxx"
                                        value={data.phone}
                                        onChange={(e) => setData('phone', e.target.value)}
                                    />
                                    <InputError message={errors.phone} className="mt-1" />
                                </div>

                                <div>
                                    <InputLabel htmlFor="outlet_coordinates" value="Koordinat Lokasi" />
                                    <div className="relative mt-1">
                                        <Navigation className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <TextInput
                                            id="outlet_coordinates"
                                            className="block w-full pl-9 min-h-[44px] tabular-nums"
                                            placeholder="-5.147665, 119.432732"
                                            value={data.coordinates}
                                            onChange={(e) => setData('coordinates', e.target.value)}
                                        />
                                    </div>
                                    <InputError message={errors.coordinates} className="mt-1" />
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Status Pareto Toggle */}
                        <div className="pt-1">
                            <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(data.is_pareto)}
                                onClick={() => setData('is_pareto', !data.is_pareto)}
                                className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                                    data.is_pareto
                                        ? 'bg-slate-900 border-slate-900 text-white'
                                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <span
                                        className={`w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 ${
                                            data.is_pareto
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-white border border-slate-200 text-slate-600'
                                        }`}
                                    >
                                        <Star className="w-4 h-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold">Outlet Pareto (Prioritas)</p>
                                        <p
                                            className={`text-xs mt-0.5 ${
                                                data.is_pareto ? 'text-slate-300' : 'text-slate-600'
                                            }`}
                                        >
                                            Tandai outlet ini sebagai akun prioritas utama.
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                        data.is_pareto ? 'bg-blue-600' : 'bg-slate-300'
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                            data.is_pareto ? 'translate-x-5' : 'translate-x-0'
                                        }`}
                                    />
                                </span>
                            </button>
                        </div>

                        {/* Section 4: Data Pemetaan Nama (Edit Mode) */}
                        {isEditMode && (
                            <div className="pt-4 border-t border-slate-200 space-y-2.5">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
                                    <GitBranch className="w-4 h-4 text-blue-700" aria-hidden="true" />
                                    <span>Pemetaan Nama / Typo</span>
                                </h4>
                                {editingOutlet?.mappings?.length > 0 ? (
                                    <div className="flex flex-wrap gap-1.5">
                                        {editingOutlet.mappings.map((m) => (
                                            <span
                                                key={m.id}
                                                className="inline-flex items-center gap-1.5 bg-slate-900 text-white pl-3 pr-1.5 py-1 rounded-lg text-xs font-semibold"
                                            >
                                                <span>{m.raw_name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteMapping(m.id, m.raw_name)}
                                                    aria-label={`Hapus pemetaan ${m.raw_name}`}
                                                    className="p-0.5 rounded hover:bg-red-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-500">
                                        Belum ada nama pemetaan yang terhubung ke outlet ini.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 px-5 py-4 border-t border-slate-200 bg-slate-50">
                        <SecondaryButton
                            type="button"
                            onClick={closeModal}
                            disabled={processing}
                            className="min-h-[44px] justify-center"
                        >
                            Batal
                        </SecondaryButton>
                        <PrimaryButton disabled={processing} className="min-h-[44px] justify-center">
                            {processing
                                ? 'Menyimpan...'
                                : isEditMode
                                  ? 'Simpan Perubahan'
                                  : 'Simpan Outlet'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

function EmptyOutletState({ hasActiveFilters, onReset, onAdd }) {
    return (
        <div className="px-4 py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 inline-flex items-center justify-center mx-auto">
                <Store className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
                {hasActiveFilters
                    ? 'Tidak ada data outlet yang cocok dengan filter.'
                    : 'Belum ada data outlet terdaftar.'}
            </p>
            <div className="flex items-center justify-center gap-2">
                {hasActiveFilters ? (
                    <SecondaryButton type="button" onClick={onReset} className="min-h-[44px]">
                        Reset Filter
                    </SecondaryButton>
                ) : (
                    <PrimaryButton type="button" onClick={onAdd} className="min-h-[44px]">
                        <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
                        Tambah Outlet
                    </PrimaryButton>
                )}
            </div>
        </div>
    );
}

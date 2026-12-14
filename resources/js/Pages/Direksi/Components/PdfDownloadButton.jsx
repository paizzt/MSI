import { useState } from 'react';
import { FileDown, X } from 'lucide-react';
import Modal from '@/Components/Modal';

export default function PdfDownloadButton({ requestId, label = 'Unduh PDF', compact = false, className = '' }) {
    const [open, setOpen] = useState(false);
    const [paper, setPaper] = useState('a4');
    const [orientation, setOrientation] = useState('landscape');

    const handleDownload = (preview = false) => {
        const base = route('direksi.pdf', requestId);
        const params = new URLSearchParams({ paper, orientation });
        if (preview) params.set('preview', '1');
        const url = `${base}?${params.toString()}`;
        if (preview) {
            window.open(url, '_blank', 'noopener,noreferrer');
        } else {
            window.location.href = url;
        }
        setOpen(false);
    };

    return (
        <>
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    setOpen(true);
                }}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] ${
                    compact ? 'px-3 text-xs' : 'px-4 text-sm'
                } font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-[#1d4ed8] hover:text-[#1d4ed8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] transition-colors ${className}`}
            >
                <FileDown className="w-4 h-4 shrink-0" />
                <span>{label}</span>
            </button>

            <Modal show={open} onClose={() => setOpen(false)} maxWidth="md">
                <div className="p-5 sm:p-6 bg-white">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                        <h3 className="text-base font-bold text-slate-900">Ekspor PDF</h3>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Tutup dialog PDF"
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="py-5 space-y-4">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                                Ukuran Kertas
                            </label>
                            <div className="grid grid-cols-2 gap-2.5">
                                {[
                                    { value: 'a4', label: 'A4' },
                                    { value: 'f4', label: 'F4 (Folio)' },
                                ].map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setPaper(opt.value)}
                                        className={`min-h-[44px] px-3 rounded-lg border text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                                            paper === opt.value
                                                ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                                : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                                Orientasi
                            </label>
                            <div className="grid grid-cols-2 gap-2.5">
                                {[
                                    { value: 'landscape', label: 'Landscape' },
                                    { value: 'portrait', label: 'Portrait' },
                                ].map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setOrientation(opt.value)}
                                        className={`min-h-[44px] px-3 rounded-lg border text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] ${
                                            orientation === opt.value
                                                ? 'bg-[#1d4ed8] border-[#1d4ed8] text-white'
                                                : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={() => handleDownload(true)}
                            className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                        >
                            Pratinjau
                        </button>
                        <button
                            type="button"
                            onClick={() => handleDownload(false)}
                            className="min-h-[44px] px-5 rounded-lg bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
                        >
                            Unduh PDF
                        </button>
                    </div>
                </div>
            </Modal>
        </>
    );
}

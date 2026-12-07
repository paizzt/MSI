import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import CustomSelect from '@/Components/CustomSelect';

export default function ClientPagination({ total, itemsPerPage, currentPage, onPageChange, onItemsPerPageChange, perPageOptions = [20, 50, 100], alwaysShow = false }) {
    if (total === 0) return null;
    if (!alwaysShow && total <= itemsPerPage && !onItemsPerPageChange) return null;

    const totalPages = Math.ceil(total / itemsPerPage);
    const start = (currentPage - 1) * itemsPerPage + 1;
    const end = Math.min(currentPage * itemsPerPage, total);

    // Build page numbers
    const getPages = () => {
        const pages = [];
        const maxVisible = 5;
        
        if (totalPages <= maxVisible + 2) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            pages.push(1);
            if (currentPage > 3) pages.push('...');
            
            const startPage = Math.max(2, currentPage - 1);
            const endPage = Math.min(totalPages - 1, currentPage + 1);
            
            for (let i = startPage; i <= endPage; i++) {
                pages.push(i);
            }
            
            if (currentPage < totalPages - 2) pages.push('...');
            pages.push(totalPages);
        }
        return pages;
    };

    return (
        <div className="flex flex-col md:flex-row justify-between items-center px-3.5 sm:px-6 py-4 bg-white border-t border-gray-200 gap-3.5">
            <div className="flex flex-wrap items-center justify-center gap-3">
                <div className="text-xs sm:text-sm text-gray-600 text-center tabular-nums">
                    Menampilkan <span className="font-semibold text-gray-900">{start}</span> - <span className="font-semibold text-gray-900">{end}</span> dari <span className="font-semibold text-gray-900">{total}</span> data
                </div>
                {onItemsPerPageChange && (
                    <CustomSelect
                        value={itemsPerPage}
                        onChange={(val) => {
                            onItemsPerPageChange(Number(val));
                            onPageChange(1);
                        }}
                        options={perPageOptions.map((opt) => ({
                            value: opt,
                            label: `${opt} / baris`,
                        }))}
                        size="sm"
                        searchable={false}
                        className="w-[122px]"
                    />
                )}
            </div>
            
            <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                    type="button"
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Halaman sebelumnya"
                    title="Halaman sebelumnya"
                    className="inline-flex items-center justify-center px-2.5 py-1.5 min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] text-sm text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    <ChevronLeft className="w-4 h-4" />
                </button>
                
                {getPages().map((page, idx) => (
                    <button
                        type="button"
                        key={idx}
                        onClick={() => typeof page === 'number' ? onPageChange(page) : null}
                        disabled={typeof page !== 'number'}
                        className={`inline-flex items-center justify-center px-3 py-1.5 min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] text-sm border rounded-lg tabular-nums transition-colors ${
                            currentPage === page 
                                ? 'bg-blue-600 text-white border-blue-600 font-semibold' 
                                : 'text-gray-700 bg-white border-gray-200 hover:bg-gray-100'
                        } ${typeof page !== 'number' ? 'border-transparent bg-transparent hover:bg-transparent cursor-default text-gray-400' : ''}`}
                    >
                        {page}
                    </button>
                ))}

                <button
                    type="button"
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || totalPages === 0}
                    aria-label="Halaman selanjutnya"
                    title="Halaman selanjutnya"
                    className="inline-flex items-center justify-center px-2.5 py-1.5 min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] text-sm text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    <ChevronRight className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}

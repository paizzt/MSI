import React from 'react';

export default function CurrencyInput({ value, onChange, className = '', ...props }) {
    // Format the number to have . for thousands
    const formatValue = (val) => {
        if (val === null || val === undefined || val === '') return '';
        
        let strVal = val.toString().trim();
        // If it's SQL/float decimal format like 150000.00 or 150000.125 (single dot with digits)
        if (/^\d+\.\d+$/.test(strVal)) {
            strVal = strVal.split('.')[0];
        } else if (strVal.includes(',')) {
            strVal = strVal.split(',')[0];
        }

        // Get only digits
        let number_string = strVal.replace(/[^0-9]/g, '');
        if (number_string === '') return '';

        let sisa = number_string.length % 3;
        let rupiah = number_string.slice(0, sisa);
        let ribuan = number_string.slice(sisa).match(/\d{3}/g);

        if (ribuan) {
            let separator = sisa ? '.' : '';
            rupiah += separator + ribuan.join('.');
        }

        return rupiah;
    };

    const handleChange = (e) => {
        let val = e.target.value;
        // If user typed a comma for decimals, ignore the decimal part
        val = val.split(',')[0];
        // Remove everything except numbers
        val = val.replace(/[^0-9]/g, '');

        if (val === '') {
            onChange('');
            return;
        }

        // Pass the raw number back to the parent
        onChange(val);
    };

    return (
        <div className="relative w-full">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">Rp</span>
            <input
                {...props}
                type="text"
                className={
                    'block w-full pl-9 pr-10 border-gray-300 focus:border-blue-600 focus:ring-blue-600 rounded-md shadow-sm ' +
                    className
                }
                value={formatValue(value)}
                onChange={handleChange}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium pointer-events-none">,00</span>
        </div>
    );
}

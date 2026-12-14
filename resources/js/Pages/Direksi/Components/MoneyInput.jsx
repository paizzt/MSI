import React from 'react';

export default function MoneyInput({
    value,
    onChange,
    placeholder = '0',
    className = '',
    allowNegative = false,
    disabled = false,
    id,
    name,
    ariaLabel,
}) {
    const formatDisplay = (val) => {
        if (val === null || val === undefined || val === '') return '';
        let str = String(val).trim();
        const isNeg = allowNegative && str.startsWith('-');
        if (/^-?\d+\.\d+$/.test(str)) {
            str = str.split('.')[0];
        }
        const digits = str.replace(/[^0-9]/g, '');
        if (digits === '') return isNeg ? '-' : '';
        const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return `${isNeg ? '-' : ''}${formatted}`;
    };

    const handleChange = (e) => {
        const raw = e.target.value;
        const isNeg = allowNegative && raw.trim().startsWith('-');
        const digits = raw.replace(/[^0-9]/g, '');
        if (digits === '') {
            onChange(isNeg ? '-' : '');
            return;
        }
        onChange(`${isNeg ? '-' : ''}${digits}`);
    };

    return (
        <div className="relative w-full">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 select-none">
                Rp
            </span>
            <input
                id={id}
                name={name}
                type="text"
                inputMode={allowNegative ? 'text' : 'numeric'}
                aria-label={ariaLabel}
                disabled={disabled}
                placeholder={placeholder}
                value={formatDisplay(value)}
                onChange={handleChange}
                className={`block w-full min-h-[44px] pl-9 pr-3 text-right tabular-nums text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1d4ed8] focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:bg-slate-100 disabled:text-slate-600 ${className}`}
            />
        </div>
    );
}

import React, { useState, useEffect } from 'react';
import { resolveUcCompanyInfo } from '@/Utils/ucCompany';

const CompanyLogo = ({ logo, fallbackLogo, alt }) => {
    const [src, setSrc] = useState(logo || null);
    const [triedFallback, setTriedFallback] = useState(false);

    useEffect(() => {
        setSrc(logo || null);
        setTriedFallback(false);
    }, [logo, fallbackLogo]);

    if (!src) return null;

    return (
        <img
            src={src}
            alt={alt}
            className="max-h-12 max-w-[140px] object-contain"
            onError={() => {
                if (!triedFallback && fallbackLogo && fallbackLogo !== src) {
                    setTriedFallback(true);
                    setSrc(fallbackLogo);
                } else {
                    setSrc(null);
                }
            }}
        />
    );
};

const PageContainer = ({ children }) => (
    <div
        className="bg-white mx-auto shadow-md border border-slate-300 text-slate-900 mb-6 relative font-sans leading-relaxed"
        style={{ width: '100%', minHeight: '620px', padding: '7.5% 8.5% 11% 8.5%' }}
    >
        {/* Footer Watermark */}
        <div className="absolute bottom-0 left-0 right-0 bg-[#185835] text-white italic font-bold py-2 px-8 text-[9px] sm:text-[10px] lg:text-xs text-left w-full flex items-center justify-between">
            <span>Make a Different</span>
            <span className="not-italic text-[8px] sm:text-[9px] opacity-90">Sanzaya Group</span>
        </div>

        <div className="flex flex-col text-[8px] sm:text-[10px] lg:text-[11px] xl:text-xs">
            {children}
        </div>
    </div>
);

const SignatureBlock = ({ employeeName, creatorName, approverName, creatorDivision }) => (
    <table className="w-full text-center border-collapse border border-black mt-4">
        <thead>
            <tr>
                <th className="border border-black p-1">Dibuat Oleh</th>
                <th className="border border-black p-1">Diperiksa Oleh</th>
                <th className="border border-black p-1">Disetujui Oleh</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td className="border border-black p-2 h-12 lg:h-16 align-bottom">
                    <div className="font-bold underline">{employeeName}</div>
                </td>
                <td className="border border-black p-2 h-12 lg:h-16 align-bottom">
                    <div className="font-bold underline">{creatorName}</div>
                </td>
                <td className="border border-black p-2 h-12 lg:h-16 align-bottom">
                    <div className="font-bold underline">{approverName}</div>
                </td>
            </tr>
            <tr>
                <td className="border border-black text-[6px] sm:text-[8px] lg:text-[10px]">Staff</td>
                <td className="border border-black text-[6px] sm:text-[8px] lg:text-[10px]">{creatorDivision}</td>
                <td className="border border-black text-[6px] sm:text-[8px] lg:text-[10px]">Finance</td>
            </tr>
        </tbody>
    </table>
);

const HeaderBlock = ({ title, showSignature = false, className = "mb-4", currentCompany, addressText, signatureProps }) => {
    const hasLogo = Boolean(currentCompany?.logo);
    return (
        <div className={`flex flex-col ${className}`}>
            <div className="flex flex-col md:flex-row items-center justify-between border-b-2 border-slate-900 pb-2 mb-4">
                {hasLogo && (
                    <div className="mb-2 md:mb-0 w-1/3 flex items-center justify-start">
                        <CompanyLogo
                            logo={currentCompany.logo}
                            fallbackLogo={currentCompany.fallbackLogo}
                            alt={currentCompany.name}
                        />
                    </div>
                )}
                <div className={`text-center ${hasLogo ? 'w-2/3' : 'w-full'}`}>
                    <h2 className="text-sm lg:text-base font-bold text-slate-900 font-serif tracking-wide mb-1 uppercase">
                        {currentCompany.name}
                    </h2>
                    {addressText && (
                        <p className="text-[8px] lg:text-[10px] text-gray-700 leading-tight whitespace-pre-line">
                            {addressText}
                        </p>
                    )}
                </div>
            </div>

            <div className="flex justify-between items-start mt-2">
                <div className={showSignature ? "w-1/2" : "w-full"}>
                    <p className="font-bold text-xs lg:text-sm leading-tight mt-0">{title}</p>
                    <p className="font-bold text-sm lg:text-base leading-tight mt-0.5">UPCOUNTRY (UC)</p>
                </div>
                {showSignature && (
                    <div className="w-1/2 pl-4 flex justify-end">
                        <div className="w-full max-w-[220px] lg:max-w-[280px]">
                            <SignatureBlock {...signatureProps} />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default function UcPreview({ data = {}, user, creator, users = [], companies = [] }) {
    const employee = (users && users.length > 0)
        ? (users.find(u => String(u.id) === String(data?.user_id)) || user)
        : user;

    const employeeName = employee?.name || data?.user?.name || 'Staff Pegawai';
    const employeeRole = employee?.role || employee?.position?.name || 'Staff';
    const employeeBankRek = employee?.bank_account_number || '.......';
    const employeeBankName = employee?.bank_name ? `(${employee.bank_name})` : '(.........................)';

    // Pembuat form (Diperiksa Oleh)
    const creatorUser = (users && users.length > 0 && data?.created_by)
        ? users.find(u => String(u.id) === String(data?.created_by))
        : null;
    const creatorName = data?.creator?.name || creatorUser?.name || creator?.name || user?.name || 'Manager';
    const creatorDivision = data?.creator_division
        || data?.creator?.division?.name
        || creatorUser?.division?.name
        || creator?.division?.name
        || user?.division?.name
        || 'Manager';

    // Penyetuju finance (Disetujui Oleh)
    const approverUser = (users && users.length > 0 && data?.approved_by)
        ? users.find(u => String(u.id) === String(data?.approved_by))
        : null;
    const isApproved = ['disetujui', 'acc', 'selesai', 'dicairkan'].includes(String(data?.status || '').toLowerCase());
    const approverName = data?.approver?.name || approverUser?.name || (isApproved ? 'Finance' : '-');

    const formatRupiah = (val) => new Intl.NumberFormat('id-ID').format(val || 0);
    
    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        const m = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateStr);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    };

    const currentCompany = resolveUcCompanyInfo(data?.entity, companies);

    const formatAddress = (addr) => {
        if (!addr || !addr.trim()) {
            return '';
        }
        const text = addr.trim();
        return text.toLowerCase().startsWith('alamat') ? text : `Alamat: ${text}`;
    };

    const addressText = formatAddress(currentCompany.address);

    const items = data.items || [];
    const totalCost = items.reduce((sum, item) => {
        const qty = parseFloat(item.quantity) || 0;
        const cost = parseFloat(item.estimated_cost) || 0;
        return sum + (qty * cost);
    }, 0);
    const panjarCost = totalCost / 2;

    let itemCounter = 1;

    const signatureProps = { employeeName, creatorName, approverName, creatorDivision };

    return (
        <div className="w-full h-full max-h-[85vh] overflow-y-auto custom-scrollbar pr-2">
            
            {/* PAGE 1: FORM PENGAJUAN */}
            <PageContainer>
                <HeaderBlock
                    title="FORM PENGAJUAN BIAYA"
                    showSignature={false}
                    className="mb-1"
                    currentCompany={currentCompany}
                    addressText={addressText}
                    signatureProps={signatureProps}
                />

                <div className="text-right font-bold mt-1 mb-3">
                    Makassar, {formatDate(new Date())}
                </div>

                <div className="mb-4 leading-normal text-justify">
                    Sehubungan dengan kebutuhan operasional guna memaksimalkan upaya pengembangan performa penjualan perusahaan, dengan ini kami mengajukan untuk melakukan perjalanan sebagai berikut:
                </div>

                <table className="w-full border-none">
                    <tbody>
                        <tr className="align-top">
                            <td className="py-1.5 w-[5%]">1.</td>
                            <td className="py-1.5 w-[30%]">Nama</td>
                            <td className="py-1.5 w-[2%]">:</td>
                            <td className="py-1.5 w-[63%]">{employeeName}</td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">2.</td>
                            <td className="py-1.5">Jabatan</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5">{employeeRole} - {data.department || 'Sales'}</td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">3.</td>
                            <td className="py-1.5">Tujuan</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5">{data.destination_city || '-'}</td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">4.</td>
                            <td className="py-1.5">Keterangan</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5 whitespace-pre-wrap">{data.description || data.keterangan || '-'}</td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">5.</td>
                            <td className="py-1.5">Waktu (hari)</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5">
                                <div className="border border-slate-400 bg-slate-50 rounded px-2.5 py-1 w-full">{data.estimated_days || 0} Hari</div>
                            </td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">6.</td>
                            <td className="py-1.5">Tanggal Berangkat</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5">
                                <div className="border border-slate-400 bg-slate-50 rounded px-2.5 py-1 w-full">{formatDate(data.departure_date)}</div>
                            </td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">7.</td>
                            <td className="py-1.5">Tanggal Pulang</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5">
                                <div className="border border-slate-400 bg-slate-50 rounded px-2.5 py-1 w-full">{formatDate(data.return_date)}</div>
                            </td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">8.</td>
                            <td className="py-1.5">Nama & Jabatan<br/>Pendamping</td>
                            <td className="py-1.5">:<br/>&nbsp;</td>
                            <td className="py-1.5">
                                <div className="mb-1 flex items-center gap-1.5">
                                    <span>1.</span>
                                    <div className="border border-slate-400 bg-slate-50 rounded px-2.5 py-1 flex-1">
                                        {data.companions && data.companions[0] 
                                            ? (typeof data.companions[0] === 'string' ? data.companions[0] : (data.companions[0].name || '-')) 
                                             : '-'}
                                        {data.companions && data.companions[0]?.position ? ` (${data.companions[0].position})` : ''}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span>2.</span>
                                    <div className="border border-slate-400 bg-slate-50 rounded px-2.5 py-1 flex-1">
                                        {data.companions && data.companions[1] 
                                            ? (typeof data.companions[1] === 'string' ? data.companions[1] : (data.companions[1].name || '-')) 
                                             : '-'}
                                        {data.companions && data.companions[1]?.position ? ` (${data.companions[1].position})` : ''}
                                    </div>
                                </div>
                            </td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">9.</td>
                            <td className="py-1.5">Jenis Transportasi</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5 flex flex-col gap-1">
                                <div>
                                    <span className="inline-block w-3 h-3 border border-slate-700 text-center leading-[10px] mr-1">{data.transportation_type?.toLowerCase() === 'darat' ? 'x' : '\u00A0'}</span> Darat
                                </div>
                                <div>
                                    <span className="inline-block w-3 h-3 border border-slate-700 text-center leading-[10px] mr-1">{data.transportation_type?.toLowerCase() === 'laut' ? 'x' : '\u00A0'}</span> Laut
                                </div>
                                <div>
                                    <span className="inline-block w-3 h-3 border border-slate-700 text-center leading-[10px] mr-1">{data.transportation_type?.toLowerCase() === 'udara' ? 'x' : '\u00A0'}</span> Udara
                                </div>
                            </td>
                        </tr>
                        <tr className="align-top">
                            <td className="py-1.5">10.</td>
                            <td className="py-1.5">No. Polisi</td>
                            <td className="py-1.5">:</td>
                            <td className="py-1.5">
                                <div className="border border-slate-400 bg-slate-50 rounded px-2.5 py-1 w-full">{data.vehicle_number || 'Sesuai Lampiran'}</div>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <div className="mt-3 mb-10">
                    Demikian surat tugas ini kami buat. Atas perhatiannya kami ucapkan terima kasih.
                </div>
            </PageContainer>

            {/* PAGE 2: LAMPIRAN */}
            <PageContainer>
                <HeaderBlock
                    title="LAMPIRAN PENGAJUAN"
                    showSignature={true}
                    currentCompany={currentCompany}
                    addressText={addressText}
                    signatureProps={signatureProps}
                />

                <table className="w-full border-collapse border border-slate-300 mt-5">
                    <thead>
                        <tr className="bg-[#1e40af] text-white">
                            <th className="border border-[#185835] p-2 text-center font-bold w-[6%]">NO</th>
                            <th className="border border-[#185835] p-2 text-center font-bold w-[40%]">ITEM</th>
                            <th className="border border-[#185835] p-2 text-center font-bold w-[30%]">KETERANGAN</th>
                            <th className="border border-[#185835] p-2 text-center font-bold w-[24%]">BIAYA (Rp)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((item, idx) => {
                            const qty = parseFloat(item.quantity) || 0;
                            const cost = parseFloat(item.estimated_cost) || 0;
                            const subtotal = qty * cost;
                            return (
                                <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                                    <td className="border border-slate-300 p-2 text-center">{itemCounter++}</td>
                                    <td className="border border-slate-300 p-2">
                                        {item.item_name 
                                            ? (item.item_name.toUpperCase().startsWith('BIAYA ') ? item.item_name.toUpperCase() : `BIAYA ${item.item_name.toUpperCase()}`) 
                                            : '-'}
                                    </td>
                                    <td className="border border-slate-300 p-2 text-center">{qty} x Rp {formatRupiah(cost)}</td>
                                    <td className="border border-slate-300 p-2 text-right">Rp {formatRupiah(subtotal)}</td>
                                </tr>
                            );
                        })}
                        <tr className="bg-slate-100">
                            <td colSpan="3" className="border border-slate-300 p-2 font-bold text-slate-900">TOTAL ESTIMASI BIAYA PERJALANAN</td>
                            <td className="border border-slate-300 p-2 text-right font-bold text-slate-900">Rp {formatRupiah(totalCost)}</td>
                        </tr>
                        {(!data.payment_option || data.payment_option === 'PANJAR BIAYA 50%') ? (
                            <>
                                <tr className="bg-white">
                                    <td colSpan="3" className="border border-slate-300 p-2 font-bold">PANJAR BIAYA 50%</td>
                                    <td className="border border-slate-300 p-2 text-right font-bold">Rp {formatRupiah(panjarCost)}</td>
                                </tr>
                                <tr className="bg-white">
                                    <td colSpan="3" className="border border-slate-300 p-2 font-bold">SISA BIAYA KLAIM PERJALANAN</td>
                                    <td className="border border-slate-300 p-2 text-right font-bold">Rp {formatRupiah(panjarCost)}</td>
                                </tr>
                            </>
                        ) : (
                            <tr className="bg-white">
                                <td colSpan="3" className="border border-slate-300 p-2 font-bold">BAYAR FULL</td>
                                <td className="border border-slate-300 p-2 text-right font-bold">Rp {formatRupiah(totalCost)}</td>
                            </tr>
                        )}
                    </tbody>
                </table>

                <div className="mt-5 px-3 py-2 bg-white border border-slate-700 text-slate-900">
                    <span className="text-slate-600 font-semibold mr-1.5">Rekening Tujuan:</span>
                    <span className="font-bold">Rek {employeeBankRek} A/N {employeeName} {employeeBankName}</span>
                </div>
            </PageContainer>
        </div>
    );
}

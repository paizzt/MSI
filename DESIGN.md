# DESIGN.md - Sanzaya ERP Visual Direction

> Dokumen arah desain resmi untuk aplikasi operasional & keuangan internal multi-PT (`sanzaya2`: PT Sanzaya Medika Pratama, CV Meraki, dkk.). Digunakan bersama skill `antislop` sebagai acuan konsistensi seluruh halaman.

## Identity & Purpose
- **Produk**: Aplikasi ERP & operasional internal (absensi, pengajuan UC/BHP, manajemen gaji, laporan penjualan, hutang/piutang, armada, stok gudang, SOP, dan manajemen pengguna).
- **Audiens**: Staf operasional, sales lapangan, admin keuangan, HR, dan pimpinan (akses desktop kantor & mobile lapangan).
- **Karakter visual**: Korporat medis-operasional yang tegas, padat informasi namun mudah dipindai, bersih tanpa hiasan generik.

## Liveliness Dials
Dial: ENERGY 1 / RHYTHM 2 / MOTION 2

- **ENERGY 1 (Calm)**: Permukaan solid dan tenang; angka, tabel, dan status transaksi menjadi pusat perhatian.
- **RHYTHM 2 (Balanced)**: Kombinasi header/banner ringkas, kartu KPI terstruktur, panel filter solid, dan tabel data lebar penuh.
- **MOTION 2 (Balanced & Purposeful)**: Transisi halus berbasis `cubic-bezier(0.22, 1, 0.36, 1)` (160-220ms, GPU `transform` & `opacity`) untuk umpan balik taktil tombol (`active:scale-[0.98]`), buka-tutup dropdown (`.animate-dropdown-enter`), modal/drawer (`.animate-backdrop-enter` + `.animate-modal-enter`), akordeon sidebar (`grid-rows`), perpindahan tab/halaman (`.animate-panel-enter` / `.animate-page-enter`), dan batang progres. Selalu mematuhi `prefers-reduced-motion: reduce`, dan tetap melarang animasi loop tanpa pemicu (`animate-bounce`, `animate-pulse` dekoratif).

## Color Palette (Derived Directly from Logo.png, WCAG AA Verified, R-29)
- **Canvas**: `#F8FAFC` (`bg-slate-50`) / `#F3F4F6` (`bg-gray-100`).
- **Surface / Card**: `#FFFFFF` (`bg-white`) dengan border solid `#E2E8F0` (`border-slate-200`). Header tabel memakai permukaan terang bersih (`bg-slate-100 text-slate-600 border-b border-slate-200`) agar tidak menumpuk blok gelap ganda di bawah banner.
- **Header / Banner Gelap (maksimal 1 per halaman)**: `#0D281D` (hijau hutan gelap MSI, kontras `15.69:1` dengan putih `#FFFFFF` dan `12.58:1` dengan `#D4ECDC`) atau `#0F172A` (`bg-slate-900`).
- **Primary Text (di latar terang)**: `#0F172A` (`text-slate-900`) / `#111827` (`text-gray-900`).
- **Secondary Text (di latar terang)**: `#475569` (`text-slate-600`) atau minimal `#64748B` (`text-slate-500`, kontras >= 4.6:1). Hindari `text-gray-400`/`text-slate-400` untuk teks informatif di latar terang.
- **Primary Brand Color (MSI Emerald Green dari wordmark `Logo.png`, rata-rata `#449558` / `#207860`)**: `#1F6E43` (`blue-600`, kontras `6.23:1` pada putih) dan hover `#185835` (`blue-700`, kontras `8.45:1`) untuk sidebar aktif, tab aktif, filter aktif, fokus input, dan CTA utama di seluruh halaman.
- **Secondary Info Accent (MSI Cerulean Blue dari cincin & tongkat medis `Logo.png`, rata-rata `#308CC5`)**: `#19699B` (`msi-blue-600`, kontras `5.94:1` pada putih) dan hover `#13537C` (`8.22:1`) khusus untuk status `Lembur`, lencana `Hari Ini`, dialog `info`, dan seri grafik sekunder agar tetap kontras dari status hijau `Hadir`.
- **Semantic Status ONLY (Selaras `Logo.png`)**:
  - Sukses / Disetujui / Hadir: `#165C4A` / `#1B735C` (`emerald-700` / `emerald-600`, selaras dasar teal-zamrud `#207860` pada logo).
  - Peringatan / Menunggu / Revisi: `#B45309` / `#D97706` (`amber-700` / `amber-600`).
  - Bahaya / Ditolak / Alpha / Hapus / Progress Loader: `#9C1A1C` / `#821416` (`red-600` kontras `8.15:1` / `red-700` `10.19:1`, diambil langsung dari pita & bilah merah `PT. MEDICAL SOLUTION INDONESIA` di `Logo.png`).
  - **Aturan Disiplin Warna (R-29)**: Dilarang mewarnai kartu KPI dengan warna pelangi (kotak ikon biru/oranye/hijau atau garis atas `border-t-4` berwarna), dilarang memakai warna tab aktif berbeda-beda antar tab, dan dilarang memakai avatar berwarna acak (gunakan monokrom `bg-slate-800 text-white` / `bg-slate-700 text-white`). Kartu KPI selalu duduk bersih di latar putih dengan ikon netral `bg-slate-100 text-slate-700` (berubah ke `bg-blue-600 text-white` hanya jika sedang aktif dipilih).
- **Aturan Transparansi & Pastel**: Tidak ada warna transparan (`/50`, `/80`, glassmorphism, ikon watermark `opacity-[0.08]`/`opacity-20`) dan tidak ada kotak berwarna pastel pudar (`bg-red-50`, `bg-blue-50`, `bg-amber-50`, `bg-emerald-50`, dll.) pada kartu, banner, badge, header tabel, atau tombol. Transparansi hanya diizinkan pada backdrop modal/drawer, overlay loader penuh, dan scrim hover foto.
- **Tanpa Hiasan Generik AI**: Dilarang memakai ikon generik AI (`Sparkles`, `Wand`, `Zap`), garis warna dekoratif (`border-l-4`, `border-t-4` berwarna), kartu terlalu membulat (`rounded-3xl`), dan animasi hover melayang (`hover:-translate-y-*`, `hover:scale-*`, `animate-bounce`, `animate-pulse` statis).

## Typography
- **Font**: `Figtree` / system sans-serif.
- **Angka & Keuangan**: Selalu gunakan `tabular-nums` untuk nominal rupiah, jumlah stok, dan persentase.
- **Kapitalisasi & Tracking**: Gunakan huruf normal (`tracking-normal`) untuk tombol aksi utama dan judul; `uppercase tracking-wider` hanya untuk header kolom tabel dan label mikro `text-[11px]`/`text-xs`. Hindari `tracking-widest`.

## Radii & Elevation
- **Radius**: `rounded-xl` / `rounded-2xl` untuk kartu & modal; `rounded-lg` untuk input, dropdown, dan tombol. Hindari menjadikan semua elemen berbentuk pil (`rounded-full`) kecuali avatar/indikator hitungan kecil.
- **Elevation**: Kartu reguler duduk datar dengan `border border-gray-200 shadow-sm`. `shadow-xl` hanya untuk modal, dialog, dan menu dropdown mengambang. Hindari bayangan kustom berpendar warna (`shadow-blue-500/20`, `shadow-[0_8px_30px_...]`).
- **SweetAlert2 Global Theme**: Semua dialog konfirmasi dan toast (`Swal.fire`) diotomatiskan lewat `resources/js/lib/swalTheme.js` + `resources/css/app.css` memakai medallion ikon solid (`#047857`, `#DC2626`, `#B45309`, `#2563EB`, `#0F172A`), tombol aksi berkontras WCAG AA (`min-h-[44px]`, Batal netral di kiri + aksi utama di kanan), backdrop blur seragam modal, dan animasi `MOTION 2` tanpa pantulan generik.

## Accessibility & Mobile Rules
- Semua dialog/modal wajib bisa ditutup dengan tombol `Escape` dan memiliki backdrop klik-tutup.
- Semua kontrol interaktif dapat dijangkau dan diaktifkan via keyboard (`Tab`, `Enter`, `Space`) dengan focus ring jelas (`focus:ring-2`).
- Grid multi-kolom wajib kolaps di layar kecil (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`).
- Target sentuh tombol interaktif di mobile minimal `44x44px` dengan jarak antar tombol.

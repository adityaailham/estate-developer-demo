# Estate Developer Management System — Live Demo 🏗️

Versi demo portfolio dari **Estate Developer / CCMS (Cost Control & Monitoring System)** — sistem manajemen proyek perumahan dan kontrol biaya konstruksi — yang bisa dicoba langsung di browser, **tanpa database, tanpa server, tanpa login**.

Repo ini adalah versi demo dari `adityaailham/estate-developer`. Kode aplikasi aslinya tidak diubah; repo ini berdiri sendiri dengan data mock di frontend.

---

## ✨ Yang Bisa Dicoba

### 1. 📊 Dashboard & Cost Sheet (Target vs Aktual)
- Dashboard: total target RAB, aktual material, aktual upah, nilai stok gudang, status unit, mutasi terbaru, dan alert stok menipis.
- Cost Sheet per unit: perbandingan RAB target vs pengeluaran aktual (material & upah), indikator kesehatan keuangan unit (*Aman*, *Waspada*, *Overbudget*), dan koefisien material aktual.

### 2. 🎯 Bottom-Up Costing & Export Template RAB
- Unit baru otomatis mendapat RAB dari template tipe-nya.
- Export RAB: seluruh akumulasi biaya aktual sebuah unit bisa disimpan menjadi Template RAB baru sekali klik (maks. 2 per sesi).

### 3. 📐 Pelacakan Progres & Koefisien Material
- Pencatatan pemakaian material harian yang terhubung dengan volume progres lapangan (misal: 12 m fondasi).
- Kalkulasi otomatis Koefisien Material Aktual (sak/m, pcs/m, m3/m2).

### 4. 📦 Mutasi & Stok Lapangan
- Stok material di gudang utama & lokasi unit proyek.
- Transaksi mutasi: Pembelian, Keluar ke Unit, Retur ke Gudang, dan Pindah antar Unit.

### 5. 👷 Upah & Kontrak Borongan
- Kontrak borongan pekerja per tahapan pekerjaan, monitoring pembayaran termin & sisa kewajiban kontrak.

---

## 🧪 Data Mock (Data Contoh)

Semua data adalah data contoh yang dimuat dari `src/lib/demo-data.js` saat sesi baru dimulai:

| Entitas | Jumlah |
|---|---|
| Proyek | 1 (Grand Aditia Residence, Tangerang Selatan) |
| Unit rumah | 4 (Blok A1, A2, A3, B1) |
| Material + stok gudang | 5 |
| Supplier | 2 |
| Kepala tukang | 2 |
| Template RAB (+ item) | 2 (10 item) |
| Pembelian (+ item) | 2 (3 item) |
| Mutasi material | 5 |
| Kontrak borongan (+ pembayaran termin) | 2 (3 pembayaran) |
| Log pemakaian material | 6 |

Contoh angka kunci: RAB target unit A1 Rp66.900.000, aktual material A1 Rp6.600.000, upah terbayar A1 Rp17.500.000.

---

## 🔒 Demo Terbatas (Model A)

Pengunjung bisa mencoba alur utama, dengan batas per sesi (sesi = sampai tab/browser ditutup):

| Aksi | Batas |
|---|---|
| Tambah proyek | maks. 2 |
| Tambah unit | maks. 3 |
| Tambah material | maks. 3 |
| Tambah nota pembelian | maks. 3 |
| Catat mutasi | maks. 5 |
| Tambah supplier / kepala tukang | maks. 2 (masing-masing) |
| Buat kontrak borongan | maks. 2 |
| Tambah template RAB | maks. 2 |
| Export RAB dari aktual | maks. 2 |
| Tambah pembayaran termin | tanpa batas (jumlah harus lebih dari 0) |

- Edit status/progres unit, edit material, dan tambah pembayaran termin boleh untuk semua baris, termasuk data contoh.
- Hapus hanya berlaku untuk data yang ditambahkan pengunjung sendiri. Data contoh yang tombolnya terkunci akan membuka modal penjelasan dengan tautan minta akses penuh ke pemilik demo (`hello.adityailham@gmail.com`).
- Badge "Demo" tampil di sidebar dan di samping judul setiap halaman.

---

## 💾 Cara Data Disimpan

- Data tersimpan di **sessionStorage browser** pengunjung (key `estate_demo_state_v1`).
- Refresh halaman dalam satu sesi akan menyimpan perubahan. Menutup tab/browser mengembalikan semua data ke data contoh awal. **Tidak ada tombol Reset.**
- Data bersifat per-browser: pengunjung 1 tidak memengaruhi pengunjung 2 di perangkat/browser berbeda.
- Tidak ada data yang dikirim ke server — demo ini tidak punya backend.

---

## ⚠️ Penyederhanaan yang Disengaja (vs Aplikasi Asli)

- **Harga mutasi memakai harga katalog material** (`default_price`), bukan harga FIFO per batch pembelian seperti di aplikasi asli.
- **Hapus nota pembelian / mutasi tanpa rollback stok**: menghapus baris hanya menghapusnya dari daftar; stok yang sudah berubah tidak dikembalikan.
- **Auto-return material tidak direplikasi**: saat unit diubah menjadi Selesai, sisa stok unit tidak otomatis dikembalikan ke gudang (di aplikasi asli ada); sebagai gantinya, tombol tambah mutasi dan catat pemakaian disembunyikan pada unit berstatus Selesai.
- **Pembayaran termin tidak dibatasi sisa kontrak**, sama seperti API asli.

---

## 🛠️ Teknologi

- **Framework**: Next.js 16 (App Router, React 19), JavaScript — tanpa TypeScript.
- **Styling**: Tailwind CSS 4 & Lucide Icons, grafik Recharts.
- **Data**: demo store di `src/lib/demo-store.js` (sessionStorage) + seed di `src/lib/demo-data.js`.
- **Backend**: tidak ada. Database SQLite (`better-sqlite3`, `estate.db`) dan seluruh route API aplikasi asli sudah dihapus. Tidak ada file `.env` dan tidak ada secret apa pun.

---

## 🚀 Menjalankan Demo Secara Lokal

Prasyarat: Node.js 18+ (LTS).

```bash
git clone https://github.com/adityaailham/estate-developer-demo.git
cd estate-developer-demo
npm install
npm run dev
```

Lalu buka [http://localhost:3000](http://localhost:3000).

Build produksi:

```bash
npm run build
npm run start
```

---

## ☁️ Deploy Vercel

- Proyek baru di Vercel, framework preset **Next.js**.
- Tanpa environment variable apa pun (tidak ada database, tidak ada secret).
- Build command default: `npm run build`.
- URL demo (nama proyek saat deploy): https://estate-developer-demo.vercel.app/

---

## 📝 Lisensi

Demo portfolio — Internal Proprietary. Aplikasi asli (CCMS Estate Developer) adalah sistem internal; repo demo ini hanya untuk menunjukkan UI/UX.

# Arsitektur dan desain — Saputra Grup Production

## Arsitektur
Aplikasi SPA statis berbahasa Indonesia: Vite, JavaScript ES modules, IndexedDB melalui pembungkus lokal kecil, dengan fallback localStorage? Untuk menjaga kompatibilitas pengembangan, data produksi memakai localStorage ber-version (`sgp-production-v1`); semua perubahan terstruktur dan tidak menggunakan layanan server/basis data terkelola. UUID v4 dibuat dengan `crypto.randomUUID()`, waktu dicatat dalam ISO 8601. Uang adalah integer Rupiah di seluruh jalur hitung dan penyimpanan. Excel memakai SheetJS, PDF jsPDF, OCR Tesseract.js. Service worker meng-cache kerangka aplikasi. API Gemini opsional hanya menerima endpoint Apps Script yang diisi pengguna; tidak ada API key di bundle.

## Desain
**Gaya yang dipilih:** dashboard operasional industri dengan tipografi tegas dan aksen merah yang hemat.

- **Prinsip:** angka dan status mudah diaudit; tindakan utama jelas; navigasi ringkas; semua label menggunakan Bahasa Indonesia.
- **Warna:** charcoal `#141414` memberi kesan alat kerja profesional; merah `#D91E18` menandai aksi/pengecualian; putih dan latar `#F4F4F5` menjaga kontras.
- **Tata letak:** sidebar gelap untuk navigasi, header kontekstual, kanvas terang dengan panel ringkasan dan tabel berfokus pada alur kerja.
- **Elemen khas:** monogram SG merah, label status seperti chip, dan garis merah penanda aksi aktif.
- **Interaksi:** formulir bertahap sesuai jenis transaksi, konfirmasi sebelum menyimpan data dari OCR/chat, konfirmasi VOID, umpan balik tersimpan lokal.
- **Gerak:** transisi singkat 150–200 ms untuk panel dan hover; tanpa animasi mengganggu pada tabel.
- **Tipografi:** system sans-serif, angka tabular untuk nilai uang; hierarki judul tegas dan label ringkas.
- **Esensi merek:** alat pencatatan produksi bagi tim Saputra Grup yang memprioritaskan ketertelusuran; tegas, praktis, dapat diaudit.
- **Suara merek:** langsung dan operasional. Contoh: “Catat transaksi” dan “Data tersimpan di perangkat ini.”
- **Wordmark:** monogram persegi “SG” merah di samping “Saputra Grup Production”; atribusi “by DooyAppWork” di footer.
- **Warna khas:** merah `#D91E18`.

## Prinsip akuntansi dan penyimpanan
- Pembelian bahan menambah persediaan bahan; bukan beban.
- Pemakaian bahan dan upah borongan memindahkan biaya ke WIP.
- Lulus QC memindahkan biaya dari WIP ke persediaan barang jadi.
- Penjualan menulis omzet dan HPP terjual dalam satu transaksi/jurnal.
- Hanya transaksi LUNAS memberi dampak ke saldo kas aktual. Pembatalan transaksi posted adalah VOID, dengan audit log dan pembalikan dampak.
- Migrasi November 2026 selalu dilewati. Kandidat Desember 2026 ditinjau dan divalidasi UUID/duplikasi sebelum impor.

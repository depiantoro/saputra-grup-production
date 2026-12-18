# Persyaratan Produk — Saputra Grup Production

Aplikasi pencatatan produksi dan akuntansi offline-first, Rp0, untuk Saputra Grup Production. Nama merek harus tampil konsisten sebagai “Saputra Grup Production”, dengan atribusi “by DooyAppWork”. Semua antarmuka berbahasa Indonesia dan semua nilai uang disajikan dalam format Rupiah (IDR). Palet warna produk adalah charcoal `#141414`, merah `#D91E18`, putih `#FFFFFF`, dan latar `#F4F4F5`.

## Integritas data dan akuntansi
Semua primary key berupa UUID v4, waktu berupa ISO 8601, dan uang berupa integer Rupiah (tidak ada floating point untuk nominal uang). Pembelian bahan menambah Persediaan Bahan, bukan beban. Pemakaian bahan serta upah borongan membentuk WIP Produksi. Selesai QC memindahkan biaya WIP ke Persediaan Barang Jadi. Penjualan harus mencatat Omzet dan HPP Terjual secara bersamaan. Saldo Kas Aktual hanya berubah oleh transaksi berstatus LUNAS. Transaksi yang telah diposting tidak bisa dihapus permanen: pembatalan dilakukan dengan status VOID serta Audit Log.

## Migrasi
Periode November 2026 adalah data dummy dan wajib selalu dilewati. Data Desember 2026 merupakan kandidat aktual: sebelum impor, tunjukkan pratinjau, validasi format/keberadaan ID, dan periksa duplikasi terhadap data lokal. Impor aktual baru terjadi setelah tindakan eksplisit pengguna.

## OCR, chat, dan AI
Hasil OCR foto nota menggunakan Tesseract.js. Baik angka/hasil OCR maupun input chat harus masuk kartu konfirmasi pengguna sebelum disimpan. AI tidak boleh menghitung atau mengarang angka keuangan; angka keuangan hanya dapat diambil dari basis data lokal. Mode Gemini Free Tier bersifat opsional melalui Google Apps Script Proxy yang ditentukan pengguna, dan API key disimpan di Script Properties Google Apps Script, bukan kode frontend. Tidak menggunakan Ollama.

## Ekspor, backup, dan operasi
Aplikasi wajib mendukung ekspor PDF, Excel `.xlsx`, ekspor backup JSON, dan impor backup JSON. Fitur pencatatan inti harus dapat beroperasi offline dengan data di perangkat. Implementasi tidak boleh mengaktifkan layanan berbayar/managed atau meminta API key secara default.

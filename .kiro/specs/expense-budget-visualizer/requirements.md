# Requirements Document

## Introduction

Expense & Budget Visualizer adalah aplikasi web berbasis Vanilla JavaScript yang memungkinkan pengguna mencatat, mengelola, dan memvisualisasikan pengeluaran pribadi. Aplikasi ini berjalan sepenuhnya di sisi klien menggunakan tiga file utama (`index.html`, `css/style.css`, `js/app.js`) tanpa framework apapun. Data disimpan secara persisten menggunakan Local Storage API sehingga tetap tersedia setelah halaman di-refresh. Visualisasi data ditampilkan melalui Pie Chart interaktif menggunakan Chart.js.

## Glossary

- **App**: Aplikasi Expense & Budget Visualizer secara keseluruhan
- **Transaction**: Satu entri pengeluaran yang terdiri dari nama item, jumlah (amount), kategori, dan tanggal pencatatan
- **Category**: Label pengelompokan transaksi (contoh: Makanan, Transportasi, Hiburan)
- **Custom_Category**: Kategori yang ditambahkan sendiri oleh pengguna dan disimpan secara permanen
- **Balance**: Total akumulasi seluruh jumlah transaksi yang tersimpan
- **Monthly_Summary**: Ringkasan pengeluaran yang difilter berdasarkan bulan dan tahun tertentu
- **Chart**: Pie Chart interaktif yang dirender menggunakan library Chart.js
- **Transaction_List**: Daftar scrollable yang menampilkan semua transaksi yang tersimpan
- **Form**: Formulir input untuk menambahkan transaksi baru
- **Local_Storage**: Web API browser untuk menyimpan data secara persisten di sisi klien
- **Month_Picker**: Elemen input bertipe `month` untuk memilih periode bulan dan tahun
- **Validator**: Komponen logika yang memverifikasi kelengkapan input sebelum data disimpan

---

## Requirements

### Requirement 1: Input Transaksi Baru

**User Story:** Sebagai pengguna, saya ingin mengisi formulir dengan nama item, jumlah, dan kategori, sehingga saya dapat mencatat pengeluaran baru dengan cepat.

#### Acceptance Criteria

1. THE App SHALL menyediakan Form dengan tiga kolom input: nama item (teks, maksimal 100 karakter), jumlah/amount (angka desimal positif dalam rentang 0.01–999,999,999.99), dan kategori (dropdown).
2. WHEN pengguna mengklik tombol submit dan salah satu kolom pada Form kosong, THE Validator SHALL menampilkan pesan kesalahan yang menjelaskan kolom mana yang belum terisi dan mencegah data disimpan.
3. WHEN pengguna mengklik tombol submit dan kolom jumlah diisi dengan nilai nol, negatif, bukan angka, atau melebihi batas maksimum, THE Validator SHALL menampilkan pesan kesalahan dan mencegah data disimpan.
4. WHEN Form berhasil disubmit dan data valid, THE App SHALL menyimpan Transaction baru ke Local_Storage beserta datetime pencatatan.
5. WHEN Transaction baru berhasil disimpan, THE App SHALL mengosongkan seluruh kolom Form agar siap untuk input berikutnya.
6. IF Local_Storage tidak tersedia saat Form disubmit, THEN THE App SHALL menampilkan pesan kesalahan yang menginformasikan bahwa data tidak dapat disimpan.

---

### Requirement 2: Manajemen Kategori Kustom

**User Story:** Sebagai pengguna, saya ingin menambahkan kategori baru sesuai kebutuhan saya, sehingga saya dapat mengorganisir pengeluaran dengan lebih fleksibel.

#### Acceptance Criteria

1. THE App SHALL menyediakan input field yang terlihat untuk menambahkan Custom_Category baru dengan nama maksimal 50 karakter ke dalam daftar pilihan kategori.
2. WHEN pengguna menambahkan Custom_Category baru dengan nama yang valid, THE App SHALL menyimpan Custom_Category tersebut ke Local_Storage secara permanen dan menampilkan pesan konfirmasi sukses secara inline kepada pengguna.
3. WHEN App pertama kali dijalankan, THE App SHALL memuat semua Custom_Category yang tersimpan di Local_Storage dan menampilkannya pada dropdown kategori di Form tanpa memerlukan reload halaman.
4. WHEN Custom_Category baru berhasil ditambahkan, THE App SHALL menampilkan Custom_Category tersebut sebagai pilihan pada dropdown kategori dalam interaksi yang sama tanpa perlu reload halaman.
5. WHEN pengguna mencoba menambahkan Custom_Category dengan nama yang sudah ada (case-insensitive), THE App SHALL mencegah duplikasi dan menampilkan pesan informasi duplikasi secara inline kepada pengguna.
6. IF pengguna mencoba menambahkan Custom_Category dengan nama kosong atau hanya berisi spasi, THEN THE App SHALL mencegah penambahan dan menampilkan pesan kesalahan secara inline.

---

### Requirement 3: Penyimpanan dan Pemuatan Data Persisten

**User Story:** Sebagai pengguna, saya ingin data transaksi dan kategori saya tetap tersimpan setelah menutup atau me-refresh browser, sehingga saya tidak kehilangan riwayat pengeluaran.

#### Acceptance Criteria

1. WHEN Transaction baru ditambahkan, THE App SHALL menyimpan seluruh data Transaction yang diperbarui ke Local_Storage sebelum memperbarui tampilan.
2. WHEN Transaction dihapus, THE App SHALL menyimpan seluruh data Transaction yang diperbarui ke Local_Storage sebelum memperbarui tampilan.
3. WHEN Custom_Category baru ditambahkan, THE App SHALL menyimpan seluruh data Custom_Category yang diperbarui ke Local_Storage sebelum memperbarui tampilan.
4. WHEN App pertama kali dijalankan, THE App SHALL membaca data Transaction dan Custom_Category dari Local_Storage dan merender tampilan dalam waktu kurang dari 500ms setelah data tersedia.
5. IF Local_Storage tidak mengandung data Transaction saat App dijalankan, THEN THE App SHALL menampilkan Transaction_List dengan nol item dan tanpa pesan kesalahan.
6. IF Local_Storage tidak mengandung data Custom_Category saat App dijalankan, THEN THE App SHALL menampilkan hanya kategori default bawaan pada dropdown.
7. IF data di Local_Storage tidak dapat di-parse (corrupt/invalid JSON), THEN THE App SHALL mengabaikan data tersebut, menginisialisasi dengan data kosong, dan menampilkan pesan peringatan kepada pengguna.

---

### Requirement 4: Tampilan Total Balance

**User Story:** Sebagai pengguna, saya ingin melihat total keseluruhan pengeluaran saya di bagian atas halaman, sehingga saya dapat memantau total pengeluaran secara sekilas.

#### Acceptance Criteria

1. THE App SHALL menampilkan nilai Balance di bagian atas halaman sebagai penjumlahan seluruh jumlah dari semua Transaction yang tersimpan; IF tidak ada Transaction, THEN Balance SHALL ditampilkan sebagai "Rp 0".
2. WHEN Transaction baru ditambahkan, THE App SHALL memperbarui tampilan Balance secara otomatis dalam waktu kurang dari 1 detik tanpa perlu reload halaman.
3. WHEN sebuah Transaction dihapus, THE App SHALL memperbarui tampilan Balance secara otomatis dalam waktu kurang dari 1 detik untuk mencerminkan pengurangan jumlah yang dihapus.
4. THE App SHALL memformat tampilan Balance dengan awalan "Rp", tanpa desimal, menggunakan titik sebagai pemisah ribuan (contoh: "Rp 0" untuk nol, "Rp 150.000" untuk 150000).

---

### Requirement 5: Monthly Summary dengan Month Picker

**User Story:** Sebagai pengguna, saya ingin memfilter dan melihat ringkasan pengeluaran berdasarkan bulan tertentu, sehingga saya dapat menganalisis pola pengeluaran per periode.

#### Acceptance Criteria

1. THE App SHALL menyediakan Month_Picker bertipe `input[type="month"]` yang memungkinkan pengguna memilih bulan dan tahun tertentu.
2. WHEN pengguna memilih bulan pada Month_Picker, THE App SHALL menghitung dan menampilkan total pengeluaran hanya dari Transaction yang dicatat pada bulan dan tahun yang dipilih.
3. WHEN pengguna memilih bulan pada Month_Picker, THE Chart SHALL diperbarui secara otomatis untuk menampilkan distribusi kategori hanya dari Transaction pada periode yang dipilih.
4. WHEN pengguna memilih bulan pada Month_Picker, THE Transaction_List SHALL difilter untuk menampilkan hanya Transaction pada periode yang dipilih.
5. WHEN App pertama kali dijalankan, THE App SHALL menampilkan bulan berjalan sebagai nilai default pada Month_Picker dan langsung menampilkan ringkasan pengeluaran untuk bulan tersebut.

---

### Requirement 6: Visualisasi Pie Chart Interaktif

**User Story:** Sebagai pengguna, saya ingin melihat distribusi pengeluaran per kategori dalam bentuk grafik, sehingga saya dapat memahami pola pengeluaran secara visual.

#### Acceptance Criteria

1. THE App SHALL merender Chart berupa Pie Chart menggunakan library Chart.js yang menampilkan proporsi pengeluaran per Category berdasarkan total jumlah Transaction pada periode yang dipilih.
2. WHEN Transaction baru ditambahkan, THE Chart SHALL diperbarui secara otomatis untuk mencerminkan data terbaru tanpa perlu reload halaman.
3. WHEN sebuah Transaction dihapus, THE Chart SHALL diperbarui secara otomatis untuk mencerminkan data setelah penghapusan.
4. WHEN pengguna mengarahkan kursor ke segmen Chart, THE Chart SHALL menampilkan tooltip yang memuat nama Category dan total jumlah pengeluaran dalam format mata uang (contoh: "Makanan: Rp 150.000").
5. WHILE tidak ada Transaction pada periode yang dipilih atau seluruh nilai total Category adalah nol, THE App SHALL menampilkan Chart dalam kondisi kosong dengan pesan "Tidak ada data untuk periode ini" tanpa menampilkan error.

---

### Requirement 7: Daftar Transaksi yang Dapat Di-scroll

**User Story:** Sebagai pengguna, saya ingin melihat semua transaksi dalam daftar yang dapat di-scroll, sehingga saya dapat menelusuri riwayat pengeluaran dengan mudah.

#### Acceptance Criteria

1. THE App SHALL menampilkan Transaction_List sebagai daftar scrollable yang memuat semua Transaction yang tersimpan ketika tidak ada filter Month_Picker aktif.
2. WHEN pengguna memilih bulan pada Month_Picker, THE Transaction_List SHALL menampilkan hanya Transaction yang dicatat pada bulan dan tahun yang dipilih.
3. THE App SHALL menampilkan nama item, jumlah/amount, dan Category pada setiap baris Transaction dalam Transaction_List.
4. WHEN jumlah Transaction melebihi 5 baris dalam area tampilan Transaction_List, THE App SHALL mengaktifkan scroll vertikal pada Transaction_List.
5. THE App SHALL menampilkan tanggal pencatatan dalam format DD/MM/YYYY pada setiap baris Transaction dalam Transaction_List.
6. IF tidak ada Transaction yang tersimpan atau tidak ada Transaction yang cocok dengan filter aktif, THEN THE App SHALL menampilkan pesan "Tidak ada transaksi" pada Transaction_List.
7. THE App SHALL menampilkan Transaction_List dengan urutan default terbaru ke terlama berdasarkan datetime pencatatan sebelum pengguna menerapkan pengurutan dari Requirement 8.

---

### Requirement 8: Sistem Pengurutan Transaksi

**User Story:** Sebagai pengguna, saya ingin mengurutkan daftar transaksi berdasarkan jumlah atau kategori, sehingga saya dapat menemukan dan menganalisis transaksi dengan lebih mudah.

#### Acceptance Criteria

1. THE App SHALL menyediakan kontrol pengurutan dengan pilihan: Jumlah Tertinggi ke Terendah (default saat App pertama dijalankan), Jumlah Terendah ke Tertinggi, dan Kategori A-Z.
2. WHEN pengguna memilih opsi pengurutan "Jumlah Tertinggi ke Terendah", THE Transaction_List SHALL diurutkan berdasarkan nilai jumlah dari yang terbesar ke terkecil.
3. WHEN pengguna memilih opsi pengurutan "Jumlah Terendah ke Tertinggi", THE Transaction_List SHALL diurutkan berdasarkan nilai jumlah dari yang terkecil ke terbesar.
4. WHEN pengguna memilih opsi pengurutan "Kategori A-Z", THE Transaction_List SHALL diurutkan berdasarkan nama Category secara alfabetis dari A ke Z; Transaction dengan Category kosong atau null SHALL ditempatkan di akhir daftar.
5. WHEN opsi pengurutan diubah, THE Transaction_List SHALL diperbarui dalam waktu kurang dari 300ms tanpa perlu reload halaman.
6. WHEN terdapat Transaction dengan nilai jumlah yang sama, THE App SHALL mengurutkan Transaction tersebut berdasarkan datetime pencatatan dari yang terbaru ke terlama sebagai aturan tie-breaking.
7. WHEN Transaction baru ditambahkan, THE App SHALL menerapkan kembali opsi pengurutan yang sedang aktif pada Transaction_List yang diperbarui.

---

### Requirement 9: Penghapusan Transaksi

**User Story:** Sebagai pengguna, saya ingin menghapus transaksi tertentu dari daftar, sehingga saya dapat mengoreksi kesalahan pencatatan.

#### Acceptance Criteria

1. THE App SHALL menampilkan tombol hapus pada setiap baris Transaction dalam Transaction_List.
2. WHEN pengguna mengklik tombol hapus pada sebuah Transaction, THE App SHALL menampilkan dialog konfirmasi sebelum melanjutkan penghapusan permanen.
3. WHEN pengguna mengkonfirmasi penghapusan, THE App SHALL menghapus Transaction tersebut dari Local_Storage secara permanen.
4. WHEN sebuah Transaction dihapus, THE Transaction_List SHALL diperbarui secara otomatis untuk menghilangkan Transaction yang dihapus tanpa perlu reload halaman.
5. WHEN sebuah Transaction dihapus, THE App SHALL memperbarui Balance, Monthly_Summary, dan Chart secara otomatis; IF pembaruan salah satu komponen UI gagal setelah Local_Storage berhasil diperbarui, THEN THE App SHALL menampilkan pesan kesalahan untuk komponen tersebut tanpa membatalkan penghapusan Transaction.
6. WHEN sebuah Transaction dihapus, THE App SHALL mempertahankan opsi pengurutan yang sedang aktif pada Transaction_List yang diperbarui.

---

### Requirement 10: Antarmuka Minimalis dan Performa Tinggi

**User Story:** Sebagai pengguna, saya ingin antarmuka yang bersih dan responsif, sehingga pengalaman menggunakan aplikasi terasa nyaman dan tidak lambat.

#### Acceptance Criteria

1. THE App SHALL menampilkan antarmuka dengan rasio kontras warna minimal 4.5:1 antara teks dan latar belakang (sesuai WCAG AA), dengan spasi dan tipografi yang seragam di seluruh halaman.
2. THE App SHALL memuat seluruh aset dan merender tampilan awal dalam waktu kurang dari 3 detik pada koneksi dengan kecepatan unduh minimal 10 Mbps.
3. THE App SHALL berjalan tanpa error pada versi stable major terbaru dari browser Chrome, Firefox, Edge, dan Safari pada saat pengujian.
4. WHEN pengguna berinteraksi dengan elemen UI (tombol, dropdown, input), THE App SHALL menampilkan perubahan state visual (hover/active/focus style) dalam waktu kurang dari 100ms.
5. THE App SHALL menggunakan hanya tiga file (`index.html`, `css/style.css`, `js/app.js`) tanpa framework JavaScript apapun, dengan Chart.js dimuat melalui CDN.

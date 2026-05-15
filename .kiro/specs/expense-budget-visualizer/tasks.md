# Rencana Implementasi: Expense & Budget Visualizer

## Ikhtisar

Implementasi aplikasi web Vanilla JavaScript tiga-file (`index.html`, `css/style.css`, `js/app.js`) untuk mencatat, mengelola, dan memvisualisasikan pengeluaran pribadi. Pendekatan implementasi bersifat inkremental: mulai dari struktur HTML dan CSS, lalu membangun komponen `app.js` satu per satu (StorageAPI → Validator → AppState → Renderer → ChartManager → Event Handlers), dan mengintegrasikan semuanya di akhir.

---

## Tasks

- [x] 1. Buat struktur HTML dan CSS dasar
  - Buat file `index.html` dengan semua elemen yang diperlukan: `#balance-display`, `#transaction-form` (input nama, amount, kategori, tombol submit), `#form-error`, `#new-category` + `#add-category-btn` + `#category-message`, `#month-picker`, `#monthly-total`, `canvas#expense-chart` + `#chart-empty-msg`, `#sort-select`, dan `#transaction-list`
  - Muat Chart.js dari CDN (`https://cdn.jsdelivr.net/npm/chart.js`) di `index.html`
  - Buat file `css/style.css` dengan layout responsif, rasio kontras warna minimal 4.5:1 (WCAG AA), tipografi seragam, dan style hover/active/focus untuk semua elemen interaktif
  - Pastikan `#transaction-list` memiliki `overflow-y: auto` agar dapat di-scroll saat konten melebihi 5 baris
  - Buat file `js/app.js` kosong yang di-load di akhir `<body>`
  - _Requirements: 1.1, 2.1, 4.1, 5.1, 6.1, 7.1, 7.4, 8.1, 9.1, 10.1, 10.5_

- [x] 2. Implementasi StorageAPI dan model data
  - [x] 2.1 Implementasi `StorageAPI` di `app.js`
    - Definisikan konstanta `KEYS` (`ebv_transactions`, `ebv_categories`)
    - Implementasikan `getTransactions()`, `saveTransactions()`, `getCategories()`, `saveCategories()`, dan `isAvailable()`
    - Bungkus semua `JSON.parse` dalam `try/catch`; kembalikan `[]` dan catat peringatan ke konsol jika data corrupt
    - Definisikan typedef `Transaction`, `SortOption`, dan `ValidationResult` sebagai JSDoc
    - Definisikan konstanta `DEFAULT_CATEGORIES`
    - _Requirements: 1.4, 1.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  
- [x] 3. Implementasi Validator
  - [x] 3.1 Implementasi `Validator` di `app.js`
    - Implementasikan `validateTransaction(name, amount, category)`: validasi nama (wajib, maks 100 karakter, bukan hanya spasi), amount (wajib, angka, rentang 0.01–999,999,999.99), dan kategori (wajib dipilih)
    - Implementasikan `validateCategory(name, existingCategories)`: validasi nama (wajib, bukan hanya spasi, maks 50 karakter, tidak duplikat case-insensitive)
    - Kembalikan `ValidationResult` yang sesuai untuk setiap kasus
    - _Requirements: 1.2, 1.3, 2.5, 2.6_

  

- [x] 4. Checkpoint — Verifikasi StorageAPI dan Validator
  - Pastikan semua unit test dan property test untuk StorageAPI dan Validator lulus. Tanyakan kepada pengguna jika ada pertanyaan sebelum melanjutkan.

- [x] 5. Implementasi AppState
  - [x] 5.1 Implementasi `AppState` di `app.js`
    - Definisikan properti state: `transactions`, `categories`, `activeMonth` (default bulan berjalan format "YYYY-MM"), `activeSortOption` (default `'amount-desc'`), `chartInstance`
    - Implementasikan `init()`: baca data dari StorageAPI, tangani data corrupt dengan menampilkan peringatan
    - Implementasikan `getFilteredTransactions()`: filter berdasarkan `activeMonth` menggunakan `transaction.datetime.startsWith(activeMonth)`
    - Implementasikan `getSortedFilteredTransactions()`: panggil `getFilteredTransactions()` lalu terapkan `sortTransactions()`
    - Implementasikan `getTotalBalance()`: jumlahkan semua `amount` dari semua transaksi (tidak difilter)
    - Implementasikan `getMonthlyTotal()`: jumlahkan `amount` dari transaksi terfilter
    - Implementasikan `getCategoryTotals()`: kelompokkan transaksi terfilter per kategori
    - Implementasikan fungsi helper `formatRupiah(amount)` dan `formatDate(isoString)`
    - Implementasikan fungsi `sortTransactions(transactions, sortOption)` dengan tie-breaking berdasarkan datetime
    - _Requirements: 3.4, 4.1, 4.2, 4.3, 4.4, 5.2, 5.5, 7.5, 8.2, 8.3, 8.4, 8.6_

 
- [x] 6. Checkpoint — Verifikasi AppState
  - Pastikan semua unit test dan property test untuk AppState lulus. Tanyakan kepada pengguna jika ada pertanyaan sebelum melanjutkan.

- [x] 7. Implementasi Renderer
  - [x] 7.1 Implementasi `Renderer` di `app.js`
    - Implementasikan `renderBalance(total)`: perbarui `#balance-display` dengan `formatRupiah(total)`
    - Implementasikan `renderMonthlySummary(total, month)`: perbarui `#monthly-total` dengan total bulan aktif
    - Implementasikan `renderTransactionRow(transaction)`: buat elemen HTML satu baris dengan nama item, amount (format Rupiah), kategori, tanggal (format DD/MM/YYYY), dan tombol hapus dengan `data-id`
    - Implementasikan `renderTransactionList(transactions)`: kosongkan `#transaction-list`, render setiap baris menggunakan `renderTransactionRow()`, atau tampilkan "Tidak ada transaksi" jika array kosong
    - Implementasikan `renderCategoryDropdown(defaultCategories, customCategories)`: perbarui `<select#item-category>` dengan semua pilihan
    - Implementasikan `showMessage(targetElement, message, type)`: tampilkan pesan inline dengan class CSS sesuai tipe (`error`, `success`, `info`)
    - Implementasikan `clearMessage(targetElement)` dan `clearForm()`
    - _Requirements: 1.5, 2.2, 2.3, 2.4, 3.5, 3.6, 4.1, 4.4, 7.1, 7.3, 7.5, 7.6, 9.1_

  

- [x] 8. Implementasi ChartManager
  - [x] 8.1 Implementasi `ChartManager` di `app.js`
    - Implementasikan `generateColors(count)`: hasilkan array warna HSL unik untuk setiap kategori
    - Implementasikan `destroy()`: hancurkan instance Chart.js yang ada jika ada
    - Implementasikan `update(categoryTotals)`: jika `categoryTotals` kosong atau semua nilai nol, tampilkan `#chart-empty-msg` dan sembunyikan canvas; jika ada data, sembunyikan `#chart-empty-msg`, buat/perbarui Pie Chart dengan konfigurasi (tipe `'pie'`, tooltip format Rupiah, `responsive: true`, `maintainAspectRatio: true`, animasi `duration: 300`)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

 
- [x] 9. Implementasi Event Handlers dan inisialisasi aplikasi
  - [x] 9.1 Implementasi semua Event Handlers di `app.js`
    - Implementasikan `handleFormSubmit(event)`: cegah default, validasi input via `Validator`, cek ketersediaan storage, buat objek `Transaction` baru dengan `crypto.randomUUID()` dan `new Date().toISOString()`, simpan ke `AppState` dan `StorageAPI`, perbarui semua komponen UI (balance, monthly summary, transaction list, chart), kosongkan form
    - Implementasikan `handleAddCategory(event)`: validasi nama kategori, cek duplikat, simpan ke `AppState` dan `StorageAPI`, perbarui dropdown, tampilkan pesan konfirmasi/error inline
    - Implementasikan `handleDeleteTransaction(id)`: tampilkan `confirm()` dialog, jika dikonfirmasi hapus dari `AppState` dan `StorageAPI`, perbarui semua komponen UI sambil mempertahankan opsi sort aktif; tangani kegagalan pembaruan komponen UI secara individual
    - Implementasikan `handleMonthChange(event)`: perbarui `AppState.activeMonth`, perbarui monthly summary, transaction list, dan chart
    - Implementasikan `handleSortChange(event)`: perbarui `AppState.activeSortOption`, re-render transaction list dalam waktu < 300ms
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 4.2, 4.3, 5.2, 5.3, 5.4, 6.2, 6.3, 7.2, 8.5, 8.7, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 9.2 Implementasi `initApp()` dan pasang semua event listener
    - Implementasikan `initApp()`: panggil `AppState.init()`, render dropdown kategori (default + kustom), set nilai `#month-picker` ke bulan berjalan, render balance, monthly summary, transaction list, dan chart
    - Pasang event listener: `#transaction-form` → `handleFormSubmit`, `#add-category-btn` → `handleAddCategory`, `#month-picker` → `handleMonthChange`, `#sort-select` → `handleSortChange`, `#transaction-list` → event delegation untuk tombol hapus → `handleDeleteTransaction`
    - Panggil `initApp()` pada event `DOMContentLoaded`
    - _Requirements: 2.3, 3.4, 5.5, 7.7, 8.1_

  

- [ ] 10. Checkpoint Final — Verifikasi Integrasi Penuh
  - Pastikan semua unit test dan property test lulus. Verifikasi bahwa semua komponen terintegrasi dengan benar: form submit → storage → state → render. Tanyakan kepada pengguna jika ada pertanyaan sebelum menyelesaikan implementasi.

---

## Catatan

- Task yang ditandai `*` bersifat opsional dan dapat dilewati untuk MVP yang lebih cepat
- Setiap task mereferensikan requirements spesifik untuk keterlacakan
- Checkpoint memastikan validasi inkremental di setiap fase
- Property test memvalidasi properti kebenaran universal menggunakan fast-check (minimum 100 iterasi per properti)
- Unit test memvalidasi contoh spesifik dan kasus tepi
- Seluruh implementasi berada dalam tiga file: `index.html`, `css/style.css`, `js/app.js`
- Tidak ada framework JavaScript — gunakan ES6+ Vanilla JavaScript yang didukung langsung oleh browser modern
- Chart.js dimuat dari CDN, bukan diinstal sebagai dependensi

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["2.2", "2.3", "2.4", "3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "5.1"] },
    { "id": 3, "tasks": ["5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "7.1"] },
    { "id": 4, "tasks": ["7.2", "8.1"] },
    { "id": 5, "tasks": ["8.2", "9.1"] },
    { "id": 6, "tasks": ["9.2"] },
    { "id": 7, "tasks": ["9.3", "9.4", "9.5"] }
  ]
}
```

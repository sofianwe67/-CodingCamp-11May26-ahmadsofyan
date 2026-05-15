# Dokumen Desain: Expense & Budget Visualizer

## Ikhtisar

Expense & Budget Visualizer adalah aplikasi web sisi-klien (*client-side*) berbasis Vanilla JavaScript yang memungkinkan pengguna mencatat, mengelola, dan memvisualisasikan pengeluaran pribadi. Aplikasi ini dirancang dengan prinsip kesederhanaan: hanya tiga file (`index.html`, `css/style.css`, `js/app.js`), tanpa framework JavaScript, dan seluruh data disimpan di browser menggunakan Local Storage API.

### Tujuan Desain

- **Kesederhanaan**: Satu file JavaScript tunggal (`app.js`) mengelola seluruh logika aplikasi.
- **Persistensi**: Data transaksi dan kategori kustom bertahan setelah halaman di-refresh menggunakan Local Storage.
- **Visualisasi**: Pie Chart interaktif via Chart.js CDN menampilkan distribusi pengeluaran per kategori.
- **Performa**: Semua operasi UI (tambah, hapus, filter, sort) selesai dalam waktu < 300ms.

### Batasan Teknis

- Tidak ada server-side, tidak ada database eksternal.
- Tidak ada framework (React, Vue, Angular, dsb.).
- Chart.js dimuat dari CDN (`https://cdn.jsdelivr.net/npm/chart.js`).
- Kompatibel dengan Chrome, Firefox, Edge, dan Safari versi stable terbaru.

---

## Arsitektur

Aplikasi menggunakan arsitektur **MVC sederhana berbasis modul** yang seluruhnya berada dalam satu file `app.js`. Tidak ada bundler atau transpiler — kode ditulis dalam ES6+ yang didukung langsung oleh browser modern.

```
┌─────────────────────────────────────────────────────────────┐
│                        index.html                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  Form Input  │  │  Summary &   │  │  Transaction     │  │
│  │  Transaksi   │  │  Pie Chart   │  │  List + Sort     │  │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘  │
│         │                 │                    │            │
│  ┌──────▼─────────────────▼────────────────────▼─────────┐  │
│  │                      app.js                           │  │
│  │  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐  │  │
│  │  │  StorageAPI │  │  AppState    │  │  Renderer   │  │  │
│  │  │  (CRUD LS)  │  │  (data +     │  │  (DOM ops)  │  │  │
│  │  │             │  │   filter +   │  │             │  │  │
│  │  │             │  │   sort)      │  │             │  │  │
│  │  └─────────────┘  └──────────────┘  └─────────────┘  │  │
│  │  ┌─────────────┐  ┌──────────────┐                    │  │
│  │  │  Validator  │  │  ChartManager│                    │  │
│  │  │             │  │  (Chart.js)  │                    │  │
│  │  └─────────────┘  └──────────────┘                    │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Local Storage (Browser)                │    │
│  │   "ebv_transactions" | "ebv_categories"             │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### Alur Data Utama

```
Pengguna Input
     │
     ▼
Validator.validate()
     │ valid
     ▼
StorageAPI.save()  ──► Local Storage
     │
     ▼
AppState.update()
     │
     ├──► Renderer.renderBalance()
     ├──► Renderer.renderMonthlySummary()
     ├──► Renderer.renderTransactionList()
     └──► ChartManager.update()
```

---

## Komponen dan Antarmuka

### 1. `StorageAPI` — Abstraksi Local Storage

Bertanggung jawab atas semua operasi baca/tulis ke Local Storage. Mengisolasi logika persistensi dari logika bisnis.

```javascript
const StorageAPI = {
  KEYS: {
    TRANSACTIONS: 'ebv_transactions',
    CATEGORIES:   'ebv_categories',
  },

  // Membaca semua transaksi; mengembalikan [] jika tidak ada atau corrupt
  getTransactions()  → Transaction[],

  // Menyimpan seluruh array transaksi
  saveTransactions(transactions: Transaction[]) → void,

  // Membaca semua kategori kustom; mengembalikan [] jika tidak ada atau corrupt
  getCategories()    → string[],

  // Menyimpan seluruh array kategori kustom
  saveCategories(categories: string[]) → void,

  // Mendeteksi ketersediaan Local Storage
  isAvailable()      → boolean,
}
```

**Penanganan Error**: Setiap operasi `JSON.parse` dibungkus dalam `try/catch`. Jika data corrupt, fungsi mengembalikan nilai default (`[]`) dan mencatat peringatan ke konsol.

---

### 2. `Validator` — Validasi Input

Memvalidasi data form sebelum disimpan. Mengembalikan objek hasil validasi.

```javascript
const Validator = {
  // Memvalidasi input transaksi baru
  // Mengembalikan { valid: boolean, errors: { field: string, message: string }[] }
  validateTransaction(name: string, amount: string, category: string) → ValidationResult,

  // Memvalidasi nama kategori kustom baru
  // Mengembalikan { valid: boolean, message: string }
  validateCategory(name: string, existingCategories: string[]) → ValidationResult,
}
```

**Aturan Validasi Transaksi**:
- `name`: wajib diisi, maksimal 100 karakter, tidak boleh hanya spasi.
- `amount`: wajib diisi, harus angka, rentang 0.01–999,999,999.99.
- `category`: wajib dipilih (bukan nilai placeholder).

**Aturan Validasi Kategori**:
- `name`: wajib diisi, tidak boleh hanya spasi, maksimal 50 karakter.
- Tidak boleh duplikat (case-insensitive).

---

### 3. `AppState` — State Terpusat

Menyimpan state runtime aplikasi. Semua komponen membaca dari sini.

```javascript
const AppState = {
  transactions: Transaction[],      // semua transaksi dari Local Storage
  categories: string[],             // kategori kustom dari Local Storage
  activeMonth: string,              // format "YYYY-MM", default bulan berjalan
  activeSortOption: SortOption,     // opsi sort aktif
  chartInstance: Chart | null,      // referensi instance Chart.js

  // Menginisialisasi state dari Local Storage saat app dimuat
  init() → void,

  // Mengembalikan transaksi yang difilter berdasarkan activeMonth
  getFilteredTransactions() → Transaction[],

  // Mengembalikan transaksi terfilter yang sudah diurutkan
  getSortedFilteredTransactions() → Transaction[],

  // Menghitung total balance dari SEMUA transaksi (tidak difilter)
  getTotalBalance() → number,

  // Menghitung total pengeluaran bulan aktif
  getMonthlyTotal() → number,

  // Mengelompokkan transaksi terfilter per kategori untuk chart
  getCategoryTotals() → { [category: string]: number },
}
```

---

### 4. `Renderer` — Pembaruan DOM

Bertanggung jawab atas semua manipulasi DOM. Tidak menyimpan state sendiri.

```javascript
const Renderer = {
  // Memperbarui tampilan total balance
  renderBalance(total: number) → void,

  // Memperbarui tampilan monthly summary (total bulan aktif)
  renderMonthlySummary(total: number, month: string) → void,

  // Merender ulang seluruh daftar transaksi
  renderTransactionList(transactions: Transaction[]) → void,

  // Merender satu baris transaksi (digunakan oleh renderTransactionList)
  renderTransactionRow(transaction: Transaction) → HTMLElement,

  // Memperbarui dropdown kategori (form + kategori kustom)
  renderCategoryDropdown(defaultCategories: string[], customCategories: string[]) → void,

  // Menampilkan pesan error/sukses/info inline pada elemen target
  showMessage(targetElement: HTMLElement, message: string, type: 'error'|'success'|'info') → void,

  // Menghapus pesan inline
  clearMessage(targetElement: HTMLElement) → void,

  // Mengosongkan form input
  clearForm() → void,
}
```

---

### 5. `ChartManager` — Manajemen Chart.js

Mengelola siklus hidup instance Chart.js (buat, perbarui, hancurkan).

```javascript
const ChartManager = {
  // Membuat atau memperbarui pie chart dengan data terbaru
  // Jika tidak ada data, menampilkan pesan "Tidak ada data untuk periode ini"
  update(categoryTotals: { [category: string]: number }) → void,

  // Menghancurkan instance chart (diperlukan sebelum membuat ulang)
  destroy() → void,

  // Menghasilkan warna unik untuk setiap kategori
  generateColors(count: number) → string[],
}
```

**Konfigurasi Chart.js**:
- Tipe: `'pie'`
- Plugin tooltip: format nilai sebagai mata uang Rupiah (`"Rp X.XXX"`)
- `responsive: true`, `maintainAspectRatio: true`
- Animasi: `duration: 300`

---

### 6. Event Handlers — Penghubung Komponen

Fungsi-fungsi yang menghubungkan event DOM ke logika bisnis:

```javascript
function handleFormSubmit(event) → void        // submit transaksi baru
function handleAddCategory(event) → void       // tambah kategori kustom
function handleDeleteTransaction(id) → void    // hapus transaksi (dengan konfirmasi)
function handleMonthChange(event) → void       // ganti filter bulan
function handleSortChange(event) → void        // ganti opsi pengurutan
function initApp() → void                      // inisialisasi saat DOMContentLoaded
```

---

## Model Data

### `Transaction`

```javascript
/**
 * @typedef {Object} Transaction
 * @property {string} id          - UUID unik (crypto.randomUUID() atau fallback)
 * @property {string} name        - Nama item pengeluaran (maks. 100 karakter)
 * @property {number} amount      - Jumlah pengeluaran (0.01 – 999,999,999.99)
 * @property {string} category    - Nama kategori
 * @property {string} datetime    - ISO 8601 string (new Date().toISOString())
 */
```

**Contoh**:
```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "name": "Makan siang",
  "amount": 35000,
  "category": "Makanan",
  "datetime": "2025-05-26T12:30:00.000Z"
}
```

### `CustomCategory`

Disimpan sebagai array string di Local Storage:

```json
["Olahraga", "Kesehatan", "Pendidikan"]
```

### `SortOption`

```javascript
/**
 * @typedef {'amount-desc' | 'amount-asc' | 'category-az'} SortOption
 */
```

### `ValidationResult`

```javascript
/**
 * @typedef {Object} ValidationResult
 * @property {boolean} valid
 * @property {string} [message]                                    - pesan tunggal (untuk kategori)
 * @property {{ field: string, message: string }[]} [errors]       - daftar error (untuk transaksi)
 */
```

### Skema Local Storage

| Key | Tipe | Deskripsi |
|-----|------|-----------|
| `ebv_transactions` | `JSON string` (array `Transaction`) | Semua transaksi tersimpan |
| `ebv_categories` | `JSON string` (array `string`) | Semua kategori kustom |

### Kategori Default (Bawaan)

```javascript
const DEFAULT_CATEGORIES = [
  'Makanan',
  'Transportasi',
  'Hiburan',
  'Kesehatan',
  'Belanja',
  'Tagihan',
  'Lainnya',
];
```

---

## Format Tampilan

### Format Mata Uang (Rupiah)

```javascript
// Contoh: 150000 → "Rp 150.000"
// Contoh: 0 → "Rp 0"
function formatRupiah(amount) {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}
```

### Format Tanggal

```javascript
// Contoh: "2025-05-26T12:30:00.000Z" → "26/05/2025"
function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });
}
```

### Logika Filter Bulan

```javascript
// activeMonth format: "YYYY-MM"
// Transaction.datetime format: ISO 8601
function matchesMonth(transaction, activeMonth) {
  return transaction.datetime.startsWith(activeMonth);
}
```

### Logika Pengurutan

```javascript
function sortTransactions(transactions, sortOption) {
  return [...transactions].sort((a, b) => {
    if (sortOption === 'amount-desc') {
      return b.amount - a.amount || new Date(b.datetime) - new Date(a.datetime);
    }
    if (sortOption === 'amount-asc') {
      return a.amount - b.amount || new Date(b.datetime) - new Date(a.datetime);
    }
    if (sortOption === 'category-az') {
      const catA = a.category || '\uFFFF';
      const catB = b.category || '\uFFFF';
      return catA.localeCompare(catB, 'id') || new Date(b.datetime) - new Date(a.datetime);
    }
  });
}
```

---

## Struktur HTML (Ringkasan)

```html
<!-- index.html -->
<body>
  <header>
    <h1>Expense & Budget Visualizer</h1>
    <div id="balance-display">Rp 0</div>          <!-- Req 4 -->
  </header>

  <main>
    <!-- Req 1: Form Input Transaksi -->
    <section id="form-section">
      <form id="transaction-form">
        <input id="item-name" type="text" maxlength="100" />
        <input id="item-amount" type="number" min="0.01" max="999999999.99" step="0.01" />
        <select id="item-category">...</select>
        <button type="submit">Tambah Transaksi</button>
      </form>
      <div id="form-error" role="alert"></div>
    </section>

    <!-- Req 2: Manajemen Kategori Kustom -->
    <section id="category-section">
      <input id="new-category" type="text" maxlength="50" />
      <button id="add-category-btn">Tambah Kategori</button>
      <div id="category-message" role="status"></div>
    </section>

    <!-- Req 5: Monthly Summary + Month Picker -->
    <section id="summary-section">
      <input id="month-picker" type="month" />
      <div id="monthly-total">Rp 0</div>
    </section>

    <!-- Req 6: Pie Chart -->
    <section id="chart-section">
      <canvas id="expense-chart"></canvas>
      <p id="chart-empty-msg" hidden>Tidak ada data untuk periode ini</p>
    </section>

    <!-- Req 7 & 8: Transaction List + Sort Controls -->
    <section id="list-section">
      <div id="sort-controls">
        <select id="sort-select">
          <option value="amount-desc">Jumlah Tertinggi ke Terendah</option>
          <option value="amount-asc">Jumlah Terendah ke Tertinggi</option>
          <option value="category-az">Kategori A-Z</option>
        </select>
      </div>
      <div id="transaction-list" role="list"></div>  <!-- scrollable -->
    </section>
  </main>
</body>
```

---

## Penanganan Error

### Matriks Error

| Skenario | Komponen | Respons |
|----------|----------|---------|
| Form disubmit dengan field kosong | Validator | Tampilkan pesan error inline di `#form-error` per field |
| Amount nol, negatif, atau bukan angka | Validator | Tampilkan pesan error inline di `#form-error` |
| Local Storage tidak tersedia saat submit | StorageAPI | Tampilkan pesan error di `#form-error` |
| Data Local Storage corrupt (JSON invalid) | StorageAPI | Inisialisasi dengan data kosong, tampilkan peringatan di header |
| Tidak ada transaksi pada bulan dipilih | Renderer + ChartManager | Tampilkan "Tidak ada transaksi" di list, tampilkan pesan kosong di chart |
| Kategori duplikat | Validator | Tampilkan pesan info inline di `#category-message` |
| Kategori kosong/hanya spasi | Validator | Tampilkan pesan error inline di `#category-message` |
| Pembaruan komponen UI gagal setelah delete | Renderer | Tampilkan pesan error untuk komponen yang gagal, tidak batalkan penghapusan |

### Strategi Penanganan Error

1. **Validasi di sisi klien**: Semua input divalidasi sebelum menyentuh Local Storage.
2. **Defensive parsing**: Semua `JSON.parse` dibungkus `try/catch`.
3. **Graceful degradation**: Kegagalan satu komponen UI tidak memblokir komponen lain.
4. **Pesan yang informatif**: Setiap error menjelaskan apa yang salah dan cara memperbaikinya.
5. **Tidak ada `alert()` browser**: Semua pesan ditampilkan secara inline dalam DOM.

---

## Strategi Pengujian

### Pendekatan Pengujian Ganda

Aplikasi ini menggunakan dua lapisan pengujian yang saling melengkapi:

1. **Unit Test (berbasis contoh)**: Memverifikasi perilaku spesifik dengan input konkret — kasus tepi, kondisi error, dan integrasi antar komponen.
2. **Property-Based Test (PBT)**: Memverifikasi properti universal yang harus berlaku untuk semua input valid — menggunakan library seperti [fast-check](https://github.com/dubzzz/fast-check) untuk JavaScript.

### Konfigurasi Property-Based Test

- Minimum **100 iterasi** per property test (karena randomisasi).
- Setiap property test harus mereferensikan properti desain terkait dalam komentar.
- Format tag: `Feature: expense-budget-visualizer, Property {N}: {teks properti}`

### Cakupan Unit Test

| Komponen | Skenario yang Diuji |
|----------|---------------------|
| `Validator.validateTransaction` | Field kosong, amount nol/negatif/NaN/melebihi batas, semua valid |
| `Validator.validateCategory` | Nama kosong, duplikat case-insensitive, nama valid |
| `StorageAPI` | Baca saat kosong, baca data corrupt, tulis dan baca kembali |
| `AppState.getFilteredTransactions` | Filter bulan cocok, tidak cocok, bulan kosong |
| `AppState.getSortedFilteredTransactions` | Semua opsi sort, tie-breaking datetime |
| `AppState.getTotalBalance` | Nol transaksi, satu transaksi, banyak transaksi |
| `formatRupiah` | Nol, bilangan bulat, desimal, angka besar |
| `formatDate` | Format ISO 8601 ke DD/MM/YYYY |
| `ChartManager.update` | Data kosong (tampilkan pesan), data valid (render chart) |

### Cakupan Property-Based Test

Setiap properti kebenaran (lihat bagian berikutnya) diimplementasikan sebagai satu property-based test menggunakan fast-check.

---

## Properti Kebenaran

*Properti adalah karakteristik atau perilaku yang harus berlaku pada semua eksekusi valid suatu sistem — pada dasarnya, pernyataan formal tentang apa yang seharusnya dilakukan sistem. Properti berfungsi sebagai jembatan antara spesifikasi yang dapat dibaca manusia dan jaminan kebenaran yang dapat diverifikasi oleh mesin.*

> **Catatan**: Properti-properti di bawah ini dihasilkan dari analisis prework terhadap semua acceptance criteria. Setelah refleksi untuk menghilangkan redundansi, kriteria yang secara logis setara atau saling menyiratkan telah digabungkan menjadi satu properti yang lebih komprehensif.

---

### Properti 1: Penambahan Transaksi Memperbesar Daftar

*Untuk setiap* daftar transaksi yang ada dan input transaksi valid (nama non-kosong, amount dalam rentang 0.01–999,999,999.99, kategori dipilih), menambahkan transaksi baru harus menghasilkan panjang daftar bertambah tepat satu, dan transaksi baru tersebut harus dapat ditemukan dalam daftar.

**Memvalidasi: Requirements 1.1, 1.4**

---

### Properti 2: Input Tidak Valid Selalu Ditolak

*Untuk setiap* kombinasi input di mana setidaknya satu field tidak valid — nama kosong/hanya spasi, amount nol/negatif/bukan angka/melebihi 999,999,999.99, atau kategori tidak dipilih — Validator harus menolak input tersebut (mengembalikan `{ valid: false }`) dan daftar transaksi harus tetap tidak berubah.

**Memvalidasi: Requirements 1.2, 1.3, 2.6**

---

### Properti 3: Round-Trip Persistensi Transaksi

*Untuk setiap* transaksi valid, menyimpannya ke Local Storage lalu membacanya kembali harus menghasilkan objek yang ekuivalen — semua field (`id`, `name`, `amount`, `category`, `datetime`) terjaga persis tanpa perubahan nilai atau tipe data.

**Memvalidasi: Requirements 1.4, 3.1**

---

### Properti 4: Round-Trip Persistensi Kategori Kustom

*Untuk setiap* array kategori kustom valid (array string non-kosong), menyimpannya ke Local Storage lalu membacanya kembali harus menghasilkan array yang identik — urutan dan isi semua elemen terjaga.

**Memvalidasi: Requirements 2.2, 3.3**

---

### Properti 5: Kategori Kustom Tidak Duplikat

*Untuk setiap* daftar kategori yang ada dan nama kategori baru, jika nama tersebut sudah ada dalam daftar (perbandingan case-insensitive), maka penambahan harus ditolak dan panjang daftar kategori harus tetap tidak berubah.

**Memvalidasi: Requirements 2.5**

---

### Properti 6: Pemulihan dari Data Corrupt

*Untuk setiap* string yang bukan JSON valid (corrupt, terpotong, tipe salah) yang disimpan di Local Storage, inisialisasi aplikasi harus selalu berhasil tanpa melempar exception, mengembalikan array kosong sebagai nilai default, dan menampilkan peringatan kepada pengguna.

**Memvalidasi: Requirements 3.7**

---

### Properti 7: Balance Selalu Sama dengan Jumlah Semua Transaksi

*Untuk setiap* kumpulan transaksi (termasuk kumpulan kosong), nilai yang dikembalikan oleh `getTotalBalance()` harus selalu sama persis dengan penjumlahan aritmetika dari semua nilai `amount` pada semua transaksi yang tersimpan. Properti ini harus berlaku setelah setiap operasi penambahan maupun penghapusan transaksi.

**Memvalidasi: Requirements 4.1, 4.2, 4.3**

---

### Properti 8: Format Rupiah Selalu Benar

*Untuk setiap* angka non-negatif, fungsi `formatRupiah()` harus selalu menghasilkan string yang: (a) dimulai dengan "Rp ", (b) tidak mengandung karakter desimal (koma atau titik di posisi desimal), dan (c) menggunakan titik sebagai pemisah ribuan untuk nilai ≥ 1.000.

**Memvalidasi: Requirements 4.4**

---

### Properti 9: Format Tanggal Selalu DD/MM/YYYY

*Untuk setiap* string datetime ISO 8601 yang valid, fungsi `formatDate()` harus selalu menghasilkan string dalam format `DD/MM/YYYY` yang benar — dua digit hari, dua digit bulan, empat digit tahun, dipisahkan oleh karakter `/`.

**Memvalidasi: Requirements 7.5**

---

### Properti 10: Filter Bulan Hanya Menampilkan Transaksi Relevan

*Untuk setiap* nilai bulan aktif (format "YYYY-MM") dan kumpulan transaksi dengan datetime di berbagai bulan, semua transaksi yang dikembalikan oleh `getFilteredTransactions()` harus memiliki `datetime` yang dimulai dengan string "YYYY-MM" yang dipilih — tidak ada transaksi dari bulan lain yang muncul, dan tidak ada transaksi dari bulan yang dipilih yang hilang.

**Memvalidasi: Requirements 5.2, 5.4, 7.2**

---

### Properti 11: Pengurutan Mempertahankan Semua Elemen dan Menghasilkan Urutan Benar

*Untuk setiap* array transaksi dan opsi pengurutan yang valid (`'amount-desc'`, `'amount-asc'`, `'category-az'`), fungsi `sortTransactions()` harus: (a) menghasilkan array yang mengandung tepat elemen yang sama dengan input (tidak ada yang hilang atau ditambahkan), dan (b) menghasilkan urutan yang benar sesuai opsi — descending/ascending berdasarkan amount, atau alfabetis berdasarkan nama kategori dengan null/kosong di akhir.

**Memvalidasi: Requirements 8.2, 8.3, 8.4, 8.7**

---

### Properti 12: Tie-Breaking Pengurutan Berdasarkan Datetime

*Untuk setiap* array transaksi yang mengandung dua atau lebih transaksi dengan nilai `amount` yang sama, setelah pengurutan berdasarkan amount (baik `'amount-desc'` maupun `'amount-asc'`), transaksi dengan `datetime` lebih baru harus selalu muncul sebelum transaksi dengan `datetime` lebih lama di antara kelompok yang memiliki amount sama.

**Memvalidasi: Requirements 8.6**

---

### Properti 13: Setiap Baris Transaksi Menampilkan Data Lengkap dan Tombol Hapus

*Untuk setiap* transaksi dalam daftar, elemen HTML yang dihasilkan oleh `renderTransactionRow()` harus mengandung: nama item, amount yang diformat sebagai Rupiah, nama kategori, tanggal dalam format DD/MM/YYYY, dan tombol hapus yang dapat diklik.

**Memvalidasi: Requirements 7.3, 9.1**

---

### Properti 14: Penghapusan Menghilangkan Transaksi dari Storage dan Daftar

*Untuk setiap* daftar transaksi yang berisi setidaknya satu transaksi, setelah penghapusan dikonfirmasi: (a) transaksi yang dihapus tidak boleh ada di Local Storage, (b) panjang daftar di storage berkurang tepat satu, dan (c) daftar yang dirender tidak mengandung transaksi yang dihapus.

**Memvalidasi: Requirements 9.3, 9.4**

---

### Properti 15: Penghapusan Memperbarui Semua Komponen UI Secara Konsisten

*Untuk setiap* penghapusan transaksi yang dikonfirmasi, nilai balance yang ditampilkan, total monthly summary, dan data chart harus semuanya mencerminkan keadaan setelah penghapusan — balance berkurang sebesar amount yang dihapus, monthly summary diperbarui jika transaksi berada di bulan aktif, dan distribusi kategori chart diperbarui. Selain itu, opsi pengurutan yang sedang aktif harus tetap dipertahankan pada daftar yang tersisa.

**Memvalidasi: Requirements 9.5, 9.6**

---

### Properti 16: Chart Mencerminkan Distribusi Kategori yang Benar

*Untuk setiap* kumpulan transaksi dan bulan aktif, data yang dikirimkan ke Chart.js melalui `ChartManager.update()` harus mencerminkan penjumlahan amount per kategori yang benar — hanya dari transaksi pada bulan aktif, dan total per kategori harus sama dengan sum dari semua amount transaksi dalam kategori tersebut pada bulan tersebut.

**Memvalidasi: Requirements 6.1, 6.2, 6.3**

---

## Diagram Alur Interaksi Utama

### Alur Tambah Transaksi

```mermaid
sequenceDiagram
    actor User
    participant Form
    participant Validator
    participant StorageAPI
    participant AppState
    participant Renderer
    participant ChartManager

    User->>Form: Isi nama, amount, kategori & klik Submit
    Form->>Validator: validateTransaction(name, amount, category)
    alt Input tidak valid
        Validator-->>Form: { valid: false, errors: [...] }
        Form->>Renderer: showMessage(#form-error, pesan, 'error')
    else Input valid
        Validator-->>Form: { valid: true }
        Form->>StorageAPI: isAvailable()
        alt Local Storage tidak tersedia
            StorageAPI-->>Form: false
            Form->>Renderer: showMessage(#form-error, pesan, 'error')
        else Local Storage tersedia
            Form->>AppState: tambah transaksi baru
            AppState->>StorageAPI: saveTransactions(transactions)
            AppState-->>Form: state diperbarui
            Form->>Renderer: renderBalance()
            Form->>Renderer: renderMonthlySummary()
            Form->>Renderer: renderTransactionList()
            Form->>ChartManager: update()
            Form->>Renderer: clearForm()
        end
    end
```

### Alur Hapus Transaksi

```mermaid
sequenceDiagram
    actor User
    participant TransactionList
    participant ConfirmDialog
    participant StorageAPI
    participant AppState
    participant Renderer
    participant ChartManager

    User->>TransactionList: Klik tombol hapus
    TransactionList->>ConfirmDialog: confirm("Hapus transaksi ini?")
    alt User membatalkan
        ConfirmDialog-->>TransactionList: false
    else User mengkonfirmasi
        ConfirmDialog-->>TransactionList: true
        TransactionList->>AppState: hapus transaksi by id
        AppState->>StorageAPI: saveTransactions(transactions)
        AppState-->>TransactionList: state diperbarui
        TransactionList->>Renderer: renderBalance()
        TransactionList->>Renderer: renderMonthlySummary()
        TransactionList->>Renderer: renderTransactionList()
        TransactionList->>ChartManager: update()
    end
```

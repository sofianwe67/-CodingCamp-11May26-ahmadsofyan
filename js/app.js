/**
 * Expense & Budget Visualizer
 * Aplikasi web sisi-klien berbasis Vanilla JavaScript untuk mencatat,
 * mengelola, dan memvisualisasikan pengeluaran pribadi.
 *
 * File tunggal: js/app.js
 * Tidak ada framework — ES6+ Vanilla JavaScript.
 */

'use strict';

// =============================================================================
// TYPEDEFS (JSDoc)
// =============================================================================

/**
 * @typedef {Object} Transaction
 * @property {string} id          - UUID unik (crypto.randomUUID() atau fallback)
 * @property {string} name        - Nama item pengeluaran (maks. 100 karakter)
 * @property {number} amount      - Jumlah pengeluaran (0.01 – 999,999,999.99)
 * @property {string} category    - Nama kategori
 * @property {string} datetime    - ISO 8601 string (new Date().toISOString())
 */

/**
 * @typedef {'amount-desc' | 'amount-asc' | 'category-az'} SortOption
 */

/**
 * @typedef {Object} ValidationResult
 * @property {boolean} valid
 * @property {string} [message]                                    - pesan tunggal (untuk kategori)
 * @property {{ field: string, message: string }[]} [errors]       - daftar error (untuk transaksi)
 */

// =============================================================================
// KONSTANTA
// =============================================================================

/**
 * Kategori default bawaan aplikasi.
 * @type {string[]}
 */
const DEFAULT_CATEGORIES = [
  'Makanan',
  'Transportasi',
  'Hiburan',
  'Kesehatan',
  'Belanja',
  'Tagihan',
  'Lainnya',
];

// =============================================================================
// StorageAPI — Abstraksi Local Storage
// =============================================================================

/**
 * StorageAPI mengelola semua operasi baca/tulis ke Local Storage.
 * Mengisolasi logika persistensi dari logika bisnis.
 */
const StorageAPI = {
  /**
   * Kunci-kunci Local Storage yang digunakan aplikasi.
   */
  KEYS: {
    TRANSACTIONS: 'ebv_transactions',
    CATEGORIES:   'ebv_categories',
  },

  /**
   * Mendeteksi apakah Local Storage tersedia di browser saat ini.
   * @returns {boolean} `true` jika Local Storage dapat digunakan, `false` jika tidak.
   */
  isAvailable() {
    try {
      const testKey = '__ebv_test__';
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Membaca semua transaksi dari Local Storage.
   * Mengembalikan array kosong jika tidak ada data atau data corrupt.
   * @returns {Transaction[]}
   */
  getTransactions() {
    try {
      const raw = localStorage.getItem(this.KEYS.TRANSACTIONS);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        console.warn(
          '[StorageAPI] Data transaksi di Local Storage bukan array. Mengembalikan [].'
        );
        return [];
      }
      return parsed;
    } catch (e) {
      console.warn(
        '[StorageAPI] Gagal mem-parse data transaksi dari Local Storage (data corrupt). Mengembalikan [].',
        e
      );
      return [];
    }
  },

  /**
   * Menyimpan seluruh array transaksi ke Local Storage.
   * @param {Transaction[]} transactions - Array transaksi yang akan disimpan.
   * @returns {void}
   */
  saveTransactions(transactions) {
    try {
      localStorage.setItem(this.KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch (e) {
      console.error('[StorageAPI] Gagal menyimpan transaksi ke Local Storage.', e);
    }
  },

  /**
   * Membaca semua kategori kustom dari Local Storage.
   * Mengembalikan array kosong jika tidak ada data atau data corrupt.
   * @returns {string[]}
   */
  getCategories() {
    try {
      const raw = localStorage.getItem(this.KEYS.CATEGORIES);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        console.warn(
          '[StorageAPI] Data kategori di Local Storage bukan array. Mengembalikan [].'
        );
        return [];
      }
      return parsed;
    } catch (e) {
      console.warn(
        '[StorageAPI] Gagal mem-parse data kategori dari Local Storage (data corrupt). Mengembalikan [].',
        e
      );
      return [];
    }
  },

  /**
   * Menyimpan seluruh array kategori kustom ke Local Storage.
   * @param {string[]} categories - Array kategori yang akan disimpan.
   * @returns {void}
   */
  saveCategories(categories) {
    try {
      localStorage.setItem(this.KEYS.CATEGORIES, JSON.stringify(categories));
    } catch (e) {
      console.error('[StorageAPI] Gagal menyimpan kategori ke Local Storage.', e);
    }
  },
};

// =============================================================================
// Validator — Validasi Input
// =============================================================================

/**
 * Validator memvalidasi data form sebelum disimpan ke Local Storage.
 * Mengembalikan objek ValidationResult untuk setiap operasi validasi.
 */
const Validator = {
  /**
   * Memvalidasi input transaksi baru.
   *
   * Aturan:
   * - `name`: wajib diisi, tidak boleh hanya spasi, maksimal 100 karakter.
   * - `amount`: wajib diisi, harus angka, rentang 0.01–999,999,999.99.
   * - `category`: wajib dipilih (bukan nilai placeholder/kosong).
   *
   * @param {string} name     - Nama item pengeluaran dari input form.
   * @param {string} amount   - Nilai jumlah dari input form (sebagai string).
   * @param {string} category - Nilai kategori yang dipilih dari dropdown.
   * @returns {ValidationResult} Objek hasil validasi dengan `valid` dan `errors`.
   */
  validateTransaction(name, amount, category) {
    /** @type {{ field: string, message: string }[]} */
    const errors = [];

    // --- Validasi nama ---
    if (name === undefined || name === null || String(name).trim() === '') {
      errors.push({ field: 'name', message: 'Nama item wajib diisi.' });
    } else if (String(name).trim().length > 100) {
      errors.push({ field: 'name', message: 'Nama item tidak boleh melebihi 100 karakter.' });
    }

    // --- Validasi amount ---
    if (amount === undefined || amount === null || String(amount).trim() === '') {
      errors.push({ field: 'amount', message: 'Jumlah wajib diisi.' });
    } else {
      const numericAmount = Number(amount);
      if (isNaN(numericAmount)) {
        errors.push({ field: 'amount', message: 'Jumlah harus berupa angka.' });
      } else if (numericAmount < 0.01) {
        errors.push({ field: 'amount', message: 'Jumlah harus minimal 0.01.' });
      } else if (numericAmount > 999999999.99) {
        errors.push({ field: 'amount', message: 'Jumlah tidak boleh melebihi 999.999.999,99.' });
      }
    }

    // --- Validasi kategori ---
    if (category === undefined || category === null || String(category).trim() === '') {
      errors.push({ field: 'category', message: 'Kategori wajib dipilih.' });
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return { valid: true, errors: [] };
  },

  /**
   * Memvalidasi nama kategori kustom baru.
   *
   * Aturan:
   * - `name`: wajib diisi, tidak boleh hanya spasi, maksimal 50 karakter.
   * - Tidak boleh duplikat dengan kategori yang sudah ada (case-insensitive).
   *
   * @param {string}   name               - Nama kategori baru yang akan ditambahkan.
   * @param {string[]} existingCategories - Daftar kategori yang sudah ada.
   * @returns {ValidationResult} Objek hasil validasi dengan `valid` dan `message`.
   */
  validateCategory(name, existingCategories) {
    // --- Validasi nama kosong / hanya spasi ---
    if (name === undefined || name === null || String(name).trim() === '') {
      return { valid: false, message: 'Nama kategori wajib diisi.' };
    }

    const trimmedName = String(name).trim();

    // --- Validasi panjang maksimal ---
    if (trimmedName.length > 50) {
      return { valid: false, message: 'Nama kategori tidak boleh melebihi 50 karakter.' };
    }

    // --- Validasi duplikat (case-insensitive) ---
    const lowerName = trimmedName.toLowerCase();
    const isDuplicate = Array.isArray(existingCategories) &&
      existingCategories.some(
        (cat) => typeof cat === 'string' && cat.trim().toLowerCase() === lowerName
      );

    if (isDuplicate) {
      return { valid: false, message: `Kategori "${trimmedName}" sudah ada.` };
    }

    return { valid: true, message: '' };
  },
};

// =============================================================================
// Helper Functions — Format & Sort
// =============================================================================

/**
 * Memformat angka sebagai mata uang Rupiah.
 * Contoh: 150000 → "Rp 150.000", 0 → "Rp 0"
 *
 * @param {number} amount - Nilai angka yang akan diformat.
 * @returns {string} String mata uang dalam format "Rp X.XXX".
 */
function formatRupiah(amount) {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

/**
 * Memformat string ISO 8601 menjadi format tanggal DD/MM/YYYY.
 * Contoh: "2025-05-26T12:30:00.000Z" → "26/05/2025"
 *
 * @param {string} isoString - String datetime dalam format ISO 8601.
 * @returns {string} Tanggal dalam format DD/MM/YYYY.
 */
function formatDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Mengurutkan array transaksi berdasarkan opsi pengurutan yang dipilih.
 * Tie-breaking selalu menggunakan datetime descending (terbaru ke terlama).
 * Untuk 'category-az', kategori null/kosong ditempatkan di akhir ('\uFFFF').
 *
 * @param {Transaction[]} transactions - Array transaksi yang akan diurutkan.
 * @param {SortOption} sortOption      - Opsi pengurutan: 'amount-desc', 'amount-asc', atau 'category-az'.
 * @returns {Transaction[]} Array transaksi baru yang sudah diurutkan (tidak mengubah array asli).
 */
function sortTransactions(transactions, sortOption) {
  return [...transactions].sort((a, b) => {
    if (sortOption === 'amount-desc') {
      return (b.amount - a.amount) || (new Date(b.datetime) - new Date(a.datetime));
    }
    if (sortOption === 'amount-asc') {
      return (a.amount - b.amount) || (new Date(b.datetime) - new Date(a.datetime));
    }
    if (sortOption === 'category-az') {
      const catA = a.category || '\uFFFF';
      const catB = b.category || '\uFFFF';
      return catA.localeCompare(catB, 'id') || (new Date(b.datetime) - new Date(a.datetime));
    }
    // Fallback: tidak ada perubahan urutan
    return 0;
  });
}

// =============================================================================
// AppState — State Terpusat
// =============================================================================

/**
 * AppState menyimpan state runtime aplikasi.
 * Semua komponen membaca data dari sini.
 */
const AppState = {
  /**
   * Semua transaksi yang dimuat dari Local Storage.
   * @type {Transaction[]}
   */
  transactions: [],

  /**
   * Kategori kustom yang dimuat dari Local Storage.
   * @type {string[]}
   */
  categories: [],

  /**
   * Bulan aktif yang sedang difilter, format "YYYY-MM".
   * Default: bulan berjalan.
   * @type {string}
   */
  activeMonth: (() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  })(),

  /**
   * Opsi pengurutan yang sedang aktif.
   * @type {SortOption}
   */
  activeSortOption: 'amount-desc',

  /**
   * Referensi ke instance Chart.js yang sedang aktif, atau null jika belum dibuat.
   * @type {import('chart.js').Chart | null}
   */
  chartInstance: null,

  /**
   * Menginisialisasi state dari Local Storage saat aplikasi dimuat.
   * Jika data corrupt, menampilkan peringatan kepada pengguna.
   * @returns {void}
   */
  init() {
    // Baca transaksi dari Local Storage
    const rawTransactions = localStorage.getItem(StorageAPI.KEYS.TRANSACTIONS);
    if (rawTransactions !== null) {
      try {
        const parsed = JSON.parse(rawTransactions);
        if (Array.isArray(parsed)) {
          this.transactions = parsed;
        } else {
          console.warn('[AppState] Data transaksi corrupt (bukan array). Menggunakan data kosong.');
          this.transactions = [];
          this._showCorruptWarning();
        }
      } catch (e) {
        console.warn('[AppState] Gagal mem-parse data transaksi (JSON invalid). Menggunakan data kosong.', e);
        this.transactions = [];
        this._showCorruptWarning();
      }
    } else {
      this.transactions = [];
    }

    // Baca kategori kustom dari Local Storage
    const rawCategories = localStorage.getItem(StorageAPI.KEYS.CATEGORIES);
    if (rawCategories !== null) {
      try {
        const parsed = JSON.parse(rawCategories);
        if (Array.isArray(parsed)) {
          this.categories = parsed;
        } else {
          console.warn('[AppState] Data kategori corrupt (bukan array). Menggunakan data kosong.');
          this.categories = [];
          this._showCorruptWarning();
        }
      } catch (e) {
        console.warn('[AppState] Gagal mem-parse data kategori (JSON invalid). Menggunakan data kosong.', e);
        this.categories = [];
        this._showCorruptWarning();
      }
    } else {
      this.categories = [];
    }
  },

  /**
   * Menampilkan peringatan kepada pengguna bahwa data Local Storage corrupt.
   * Peringatan ditampilkan secara inline di DOM (bukan alert()).
   * @private
   * @returns {void}
   */
  _showCorruptWarning() {
    // Coba tampilkan peringatan di elemen header atau body
    // Peringatan ini akan ditampilkan saat DOM sudah siap
    const showWarning = () => {
      const warningId = 'ebv-corrupt-warning';
      if (document.getElementById(warningId)) return; // Sudah ditampilkan

      const warning = document.createElement('div');
      warning.id = warningId;
      warning.setAttribute('role', 'alert');
      warning.style.cssText = [
        'background: #fff3cd',
        'border: 1px solid #ffc107',
        'color: #856404',
        'padding: 8px 16px',
        'margin: 8px',
        'border-radius: 4px',
        'font-size: 0.9em',
      ].join(';');
      warning.textContent =
        'Peringatan: Sebagian data di penyimpanan lokal tidak dapat dibaca (corrupt). ' +
        'Aplikasi dimulai dengan data kosong.';

      const header = document.querySelector('header');
      if (header) {
        header.insertAdjacentElement('afterend', warning);
      } else if (document.body) {
        document.body.insertAdjacentElement('afterbegin', warning);
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', showWarning);
    } else {
      showWarning();
    }
  },

  /**
   * Mengembalikan transaksi yang difilter berdasarkan `activeMonth`.
   * Menggunakan `transaction.datetime.startsWith(activeMonth)` untuk pencocokan.
   *
   * @returns {Transaction[]} Array transaksi yang cocok dengan bulan aktif.
   */
  getFilteredTransactions() {
    return this.transactions.filter(
      (t) => typeof t.datetime === 'string' && t.datetime.startsWith(this.activeMonth)
    );
  },

  /**
   * Mengembalikan transaksi terfilter yang sudah diurutkan berdasarkan `activeSortOption`.
   *
   * @returns {Transaction[]} Array transaksi terfilter dan terurut.
   */
  getSortedFilteredTransactions() {
    const filtered = this.getFilteredTransactions();
    return sortTransactions(filtered, this.activeSortOption);
  },

  /**
   * Menghitung total balance dari SEMUA transaksi (tidak difilter berdasarkan bulan).
   *
   * @returns {number} Total penjumlahan semua `amount` dari semua transaksi.
   */
  getTotalBalance() {
    return this.transactions.reduce((sum, t) => sum + (t.amount || 0), 0);
  },

  /**
   * Menghitung total pengeluaran untuk bulan aktif (transaksi terfilter).
   *
   * @returns {number} Total penjumlahan `amount` dari transaksi pada bulan aktif.
   */
  getMonthlyTotal() {
    return this.getFilteredTransactions().reduce((sum, t) => sum + (t.amount || 0), 0);
  },

  /**
   * Mengelompokkan transaksi terfilter per kategori untuk keperluan chart.
   *
   * @returns {{ [category: string]: number }} Objek dengan nama kategori sebagai key
   *   dan total amount sebagai value.
   */
  getCategoryTotals() {
    const filtered = this.getFilteredTransactions();
    /** @type {{ [category: string]: number }} */
    const totals = {};
    for (const t of filtered) {
      const cat = t.category || 'Lainnya';
      totals[cat] = (totals[cat] || 0) + (t.amount || 0);
    }
    return totals;
  },
};

// =============================================================================
// Renderer — Pembaruan DOM
// =============================================================================

/**
 * Renderer bertanggung jawab atas semua manipulasi DOM.
 * Tidak menyimpan state sendiri — hanya membaca data yang diberikan dan memperbarui tampilan.
 */
const Renderer = {
  /**
   * Memperbarui tampilan total balance di `#balance-display`.
   *
   * @param {number} total - Total balance dari semua transaksi.
   * @returns {void}
   */
  renderBalance(total) {
    const el = document.getElementById('balance-display');
    if (el) {
      el.textContent = formatRupiah(total);
    }
  },

  /**
   * Memperbarui tampilan ringkasan bulanan di `#monthly-total`.
   * Menampilkan label bulan beserta total pengeluaran bulan aktif.
   *
   * @param {number} total  - Total pengeluaran bulan aktif.
   * @param {string} month  - Bulan aktif dalam format "YYYY-MM".
   * @returns {void}
   */
  renderMonthlySummary(total, month) {
    const el = document.getElementById('monthly-total');
    if (el) {
      // Format bulan menjadi label yang lebih mudah dibaca, misal "Mei 2025"
      let monthLabel = month;
      if (month && month.length === 7) {
        const [year, mon] = month.split('-');
        const date = new Date(Number(year), Number(mon) - 1, 1);
        monthLabel = date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
      }
      el.textContent = `${monthLabel}: ${formatRupiah(total)}`;
    }
  },

  /**
   * Membuat elemen HTML satu baris untuk satu transaksi.
   * Baris berisi: nama item, amount (format Rupiah), kategori, tanggal (DD/MM/YYYY),
   * dan tombol hapus dengan atribut `data-id`.
   *
   * @param {Transaction} transaction - Objek transaksi yang akan dirender.
   * @returns {HTMLElement} Elemen `<div>` yang merepresentasikan satu baris transaksi.
   */
  renderTransactionRow(transaction) {
    const row = document.createElement('div');
    row.setAttribute('role', 'listitem');
    row.setAttribute('data-id', transaction.id);
    row.className = 'transaction-row';

    // Nama item
    const nameEl = document.createElement('span');
    nameEl.className = 'transaction-name';
    nameEl.textContent = transaction.name;

    // Amount (format Rupiah)
    const amountEl = document.createElement('span');
    amountEl.className = 'transaction-amount';
    amountEl.textContent = formatRupiah(transaction.amount);

    // Kategori
    const categoryEl = document.createElement('span');
    categoryEl.className = 'transaction-category';
    categoryEl.textContent = transaction.category;

    // Tanggal (format DD/MM/YYYY)
    const dateEl = document.createElement('span');
    dateEl.className = 'transaction-date';
    dateEl.textContent = formatDate(transaction.datetime);

    // Tombol hapus
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'delete-btn';
    deleteBtn.setAttribute('data-id', transaction.id);
    deleteBtn.setAttribute('aria-label', `Hapus transaksi ${transaction.name}`);
    deleteBtn.textContent = 'Hapus';

    row.appendChild(nameEl);
    row.appendChild(amountEl);
    row.appendChild(categoryEl);
    row.appendChild(dateEl);
    row.appendChild(deleteBtn);

    return row;
  },

  /**
   * Merender ulang seluruh daftar transaksi di `#transaction-list`.
   * Mengosongkan kontainer terlebih dahulu, lalu merender setiap baris menggunakan
   * `renderTransactionRow()`. Jika array kosong, menampilkan pesan "Tidak ada transaksi".
   *
   * @param {Transaction[]} transactions - Array transaksi yang akan ditampilkan.
   * @returns {void}
   */
  renderTransactionList(transactions) {
    const listEl = document.getElementById('transaction-list');
    if (!listEl) return;

    // Kosongkan kontainer
    listEl.innerHTML = '';

    if (!Array.isArray(transactions) || transactions.length === 0) {
      // Tampilkan pesan kosong (Requirement 7.6)
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'empty-message';
      emptyMsg.textContent = 'Tidak ada transaksi';
      listEl.appendChild(emptyMsg);
      return;
    }

    // Render setiap baris transaksi
    for (const transaction of transactions) {
      const row = this.renderTransactionRow(transaction);
      listEl.appendChild(row);
    }
  },

  /**
   * Memperbarui dropdown `<select#item-category>` dengan semua pilihan kategori.
   * Selalu menyertakan opsi placeholder sebagai pilihan pertama dengan nilai kosong.
   *
   * @param {string[]} defaultCategories - Kategori bawaan aplikasi.
   * @param {string[]} customCategories  - Kategori kustom yang ditambahkan pengguna.
   * @returns {void}
   */
  renderCategoryDropdown(defaultCategories, customCategories) {
    const selectEl = document.getElementById('item-category');
    if (!selectEl) return;

    // Kosongkan semua opsi yang ada
    selectEl.innerHTML = '';

    // Tambahkan opsi placeholder
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- Pilih Kategori --';
    placeholder.disabled = true;
    placeholder.selected = true;
    selectEl.appendChild(placeholder);

    // Tambahkan kategori default
    if (Array.isArray(defaultCategories)) {
      for (const cat of defaultCategories) {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        selectEl.appendChild(option);
      }
    }

    // Tambahkan kategori kustom
    if (Array.isArray(customCategories)) {
      for (const cat of customCategories) {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        selectEl.appendChild(option);
      }
    }
  },

  /**
   * Menampilkan pesan inline pada elemen target dengan class CSS sesuai tipe.
   * Class yang ditambahkan: `message-error`, `message-success`, atau `message-info`.
   *
   * @param {HTMLElement} targetElement - Elemen DOM tempat pesan ditampilkan.
   * @param {string}      message       - Teks pesan yang akan ditampilkan.
   * @param {'error'|'success'|'info'} type - Tipe pesan untuk menentukan class CSS.
   * @returns {void}
   */
  showMessage(targetElement, message, type) {
    if (!targetElement) return;

    // Hapus class pesan sebelumnya
    targetElement.classList.remove('message-error', 'message-success', 'message-info');

    // Set teks pesan
    targetElement.textContent = message;

    // Tambahkan class sesuai tipe
    targetElement.classList.add(`message-${type}`);
  },

  /**
   * Menghapus pesan inline dari elemen target.
   * Mengosongkan teks dan menghapus semua class pesan.
   *
   * @param {HTMLElement} targetElement - Elemen DOM yang pesannya akan dihapus.
   * @returns {void}
   */
  clearMessage(targetElement) {
    if (!targetElement) return;
    targetElement.textContent = '';
    targetElement.classList.remove('message-error', 'message-success', 'message-info');
  },

  /**
   * Mengosongkan seluruh kolom form input transaksi.
   * Mengosongkan `#item-name`, `#item-amount`, mereset `#item-category` ke placeholder,
   * dan menghapus pesan error di `#form-error`.
   *
   * @returns {void}
   */
  clearForm() {
    const nameInput = document.getElementById('item-name');
    const amountInput = document.getElementById('item-amount');
    const categorySelect = document.getElementById('item-category');
    const formError = document.getElementById('form-error');

    if (nameInput) nameInput.value = '';
    if (amountInput) amountInput.value = '';

    // Reset dropdown ke opsi placeholder (value kosong)
    if (categorySelect) {
      categorySelect.value = '';
    }

    // Hapus pesan error form
    if (formError) {
      this.clearMessage(formError);
    }
  },
};

// =============================================================================
// ChartManager — Manajemen Chart.js
// =============================================================================

/**
 * ChartManager mengelola siklus hidup instance Chart.js:
 * membuat, memperbarui, dan menghancurkan Pie Chart pengeluaran per kategori.
 *
 * Bergantung pada:
 * - Global `Chart` (dimuat dari CDN Chart.js)
 * - `AppState.chartInstance` untuk menyimpan referensi instance aktif
 * - `formatRupiah()` untuk format tooltip
 * - Elemen DOM: `canvas#expense-chart` dan `#chart-empty-msg`
 */
const ChartManager = {
  /**
   * Menghasilkan array warna HSL unik untuk setiap kategori.
   * Hue didistribusikan secara merata di seluruh 360 derajat.
   *
   * @param {number} count - Jumlah warna yang dibutuhkan.
   * @returns {string[]} Array string warna dalam format HSL, misal `"hsl(120, 70%, 60%)"`.
   */
  generateColors(count) {
    const colors = [];
    for (let i = 0; i < count; i++) {
      const hue = Math.round((i / count) * 360);
      colors.push(`hsl(${hue}, 70%, 60%)`);
    }
    return colors;
  },

  /**
   * Menghancurkan instance Chart.js yang sedang aktif (jika ada).
   * Setelah dihancurkan, `AppState.chartInstance` diset ke `null`.
   *
   * Wajib dipanggil sebelum membuat instance Chart.js baru untuk menghindari
   * error "Canvas is already in use".
   *
   * @returns {void}
   */
  destroy() {
    if (AppState.chartInstance) {
      AppState.chartInstance.destroy();
      AppState.chartInstance = null;
    }
  },

  /**
   * Membuat atau memperbarui Pie Chart berdasarkan data kategori yang diberikan.
   *
   * - Jika `categoryTotals` kosong atau semua nilainya nol:
   *   menampilkan `#chart-empty-msg` dan menyembunyikan canvas.
   * - Jika ada data valid:
   *   menyembunyikan `#chart-empty-msg`, menampilkan canvas, dan merender Pie Chart
   *   dengan konfigurasi: tipe `'pie'`, tooltip format Rupiah, `responsive: true`,
   *   `maintainAspectRatio: true`, animasi `duration: 300`.
   *
   * Selalu memanggil `destroy()` terlebih dahulu sebelum membuat instance baru.
   *
   * @param {{ [category: string]: number }} categoryTotals - Objek dengan nama kategori
   *   sebagai key dan total amount sebagai value.
   * @returns {void}
   */
  update(categoryTotals) {
    const canvas = document.getElementById('expense-chart');
    const emptyMsg = document.getElementById('chart-empty-msg');

    // Tentukan apakah ada data yang berarti (setidaknya satu nilai > 0)
    const entries = categoryTotals ? Object.entries(categoryTotals) : [];
    const hasData = entries.length > 0 && entries.some(([, value]) => value > 0);

    if (!hasData) {
      // Tidak ada data — tampilkan pesan kosong, sembunyikan canvas
      this.destroy();
      if (canvas) canvas.hidden = true;
      if (emptyMsg) emptyMsg.hidden = false;
      return;
    }

    // Ada data — sembunyikan pesan kosong, tampilkan canvas
    if (emptyMsg) emptyMsg.hidden = true;
    if (canvas) canvas.hidden = false;

    // Hancurkan instance lama sebelum membuat yang baru
    this.destroy();

    if (!canvas) return;

    const labels = entries.map(([cat]) => cat);
    const data = entries.map(([, val]) => val);
    const colors = this.generateColors(labels.length);

    const ctx = canvas.getContext('2d');

    AppState.chartInstance = new Chart(ctx, {
      type: 'pie',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colors,
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        animation: {
          duration: 300,
        },
        plugins: {
          tooltip: {
            callbacks: {
              /**
               * Format nilai tooltip sebagai mata uang Rupiah.
               * Contoh: "Makanan: Rp 150.000"
               *
               * @param {import('chart.js').TooltipItem} context
               * @returns {string}
               */
              label(context) {
                const label = context.label || '';
                const value = context.parsed;
                return `${label}: ${formatRupiah(value)}`;
              },
            },
          },
        },
      },
    });
  },
};

// =============================================================================
// Event Handlers — Penghubung Komponen
// =============================================================================

/**
 * Menghasilkan UUID unik untuk transaksi baru.
 * Menggunakan `crypto.randomUUID()` jika tersedia; jika tidak, menggunakan fallback
 * berbasis `Math.random()` yang menghasilkan string berformat UUID v4.
 *
 * @returns {string} String UUID unik.
 */
function generateUUID() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  // Fallback untuk browser yang tidak mendukung crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Menangani submit form transaksi baru.
 *
 * Alur:
 * 1. Cegah perilaku default form (reload halaman).
 * 2. Baca nilai dari `#item-name`, `#item-amount`, `#item-category`.
 * 3. Validasi input via `Validator.validateTransaction()`.
 *    - Jika tidak valid: tampilkan pesan error di `#form-error` dan hentikan.
 * 4. Cek ketersediaan Local Storage via `StorageAPI.isAvailable()`.
 *    - Jika tidak tersedia: tampilkan pesan error di `#form-error` dan hentikan.
 * 5. Buat objek `Transaction` baru dengan UUID dan datetime saat ini.
 * 6. Tambahkan ke `AppState.transactions` dan simpan ke `StorageAPI`.
 * 7. Perbarui semua komponen UI: balance, monthly summary, transaction list, chart.
 * 8. Kosongkan form.
 *
 * @param {Event} event - Event submit dari form.
 * @returns {void}
 */
function handleFormSubmit(event) {
  event.preventDefault();

  const nameInput    = document.getElementById('item-name');
  const amountInput  = document.getElementById('item-amount');
  const categorySelect = document.getElementById('item-category');
  const formError    = document.getElementById('form-error');

  const name     = nameInput     ? nameInput.value     : '';
  const amount   = amountInput   ? amountInput.value   : '';
  const category = categorySelect ? categorySelect.value : '';

  // Validasi input
  const validation = Validator.validateTransaction(name, amount, category);
  if (!validation.valid) {
    const errorMessages = validation.errors.map((e) => e.message).join(' ');
    Renderer.showMessage(formError, errorMessages, 'error');
    return;
  }

  // Cek ketersediaan Local Storage
  if (!StorageAPI.isAvailable()) {
    Renderer.showMessage(
      formError,
      'Penyimpanan lokal tidak tersedia. Data tidak dapat disimpan.',
      'error'
    );
    return;
  }

  // Buat objek Transaction baru
  /** @type {Transaction} */
  const newTransaction = {
    id:       generateUUID(),
    name:     name.trim(),
    amount:   Number(amount),
    category: category,
    datetime: new Date().toISOString(),
  };

  // Simpan ke AppState dan Local Storage
  AppState.transactions.push(newTransaction);
  StorageAPI.saveTransactions(AppState.transactions);

  // Perbarui semua komponen UI
  Renderer.renderBalance(AppState.getTotalBalance());
  Renderer.renderMonthlySummary(AppState.getMonthlyTotal(), AppState.activeMonth);
  Renderer.renderTransactionList(AppState.getSortedFilteredTransactions());
  ChartManager.update(AppState.getCategoryTotals());

  // Kosongkan form
  Renderer.clearForm();
}

/**
 * Menangani penambahan kategori kustom baru.
 *
 * Alur:
 * 1. Baca nilai dari `#new-category`.
 * 2. Gabungkan DEFAULT_CATEGORIES dan AppState.categories sebagai daftar yang ada.
 * 3. Validasi nama via `Validator.validateCategory()`.
 *    - Jika tidak valid: tampilkan pesan error/info di `#category-message` dan hentikan.
 * 4. Tambahkan ke `AppState.categories` dan simpan ke `StorageAPI`.
 * 5. Perbarui dropdown kategori.
 * 6. Tampilkan pesan konfirmasi sukses di `#category-message`.
 * 7. Kosongkan input `#new-category`.
 *
 * @param {Event} event - Event click dari tombol tambah kategori.
 * @returns {void}
 */
function handleAddCategory(event) {
  event.preventDefault();

  const newCategoryInput = document.getElementById('new-category');
  const categoryMessage  = document.getElementById('category-message');

  const name = newCategoryInput ? newCategoryInput.value : '';

  // Gabungkan semua kategori yang sudah ada (default + kustom) untuk cek duplikat
  const allExistingCategories = [...DEFAULT_CATEGORIES, ...AppState.categories];

  // Validasi nama kategori
  const validation = Validator.validateCategory(name, allExistingCategories);
  if (!validation.valid) {
    // Tentukan tipe pesan: jika duplikat gunakan 'info', jika error lain gunakan 'error'
    const messageType = validation.message && validation.message.includes('sudah ada')
      ? 'info'
      : 'error';
    Renderer.showMessage(categoryMessage, validation.message, messageType);
    return;
  }

  const trimmedName = name.trim();

  // Simpan ke AppState dan Local Storage
  AppState.categories.push(trimmedName);
  StorageAPI.saveCategories(AppState.categories);

  // Perbarui dropdown kategori
  Renderer.renderCategoryDropdown(DEFAULT_CATEGORIES, AppState.categories);

  // Tampilkan pesan sukses
  Renderer.showMessage(
    categoryMessage,
    `Kategori "${trimmedName}" berhasil ditambahkan.`,
    'success'
  );

  // Kosongkan input
  if (newCategoryInput) {
    newCategoryInput.value = '';
  }
}

/**
 * Menangani penghapusan transaksi berdasarkan ID.
 *
 * Alur:
 * 1. Tampilkan dialog konfirmasi `confirm('Hapus transaksi ini?')`.
 *    - Jika pengguna membatalkan: hentikan tanpa melakukan apa pun.
 * 2. Filter `AppState.transactions` untuk menghapus transaksi dengan ID yang cocok.
 * 3. Simpan array yang diperbarui ke `StorageAPI`.
 * 4. Perbarui setiap komponen UI secara individual, masing-masing dibungkus try/catch:
 *    - Balance
 *    - Monthly summary
 *    - Transaction list (dengan opsi sort aktif dipertahankan)
 *    - Chart
 *    Jika salah satu gagal, tampilkan pesan error tanpa membatalkan penghapusan.
 *
 * @param {string} id - ID unik transaksi yang akan dihapus.
 * @returns {void}
 */
function handleDeleteTransaction(id) {
  // Tampilkan dialog konfirmasi
  const confirmed = confirm('Hapus transaksi ini?');
  if (!confirmed) return;

  // Hapus transaksi dari AppState
  AppState.transactions = AppState.transactions.filter((t) => t.id !== id);

  // Simpan ke Local Storage
  StorageAPI.saveTransactions(AppState.transactions);

  // Perbarui setiap komponen UI secara individual (graceful degradation)
  const formError = document.getElementById('form-error');

  try {
    Renderer.renderBalance(AppState.getTotalBalance());
  } catch (e) {
    console.error('[handleDeleteTransaction] Gagal memperbarui balance.', e);
    if (formError) {
      Renderer.showMessage(formError, 'Gagal memperbarui tampilan balance.', 'error');
    }
  }

  try {
    Renderer.renderMonthlySummary(AppState.getMonthlyTotal(), AppState.activeMonth);
  } catch (e) {
    console.error('[handleDeleteTransaction] Gagal memperbarui monthly summary.', e);
    if (formError) {
      Renderer.showMessage(formError, 'Gagal memperbarui ringkasan bulanan.', 'error');
    }
  }

  try {
    Renderer.renderTransactionList(AppState.getSortedFilteredTransactions());
  } catch (e) {
    console.error('[handleDeleteTransaction] Gagal memperbarui daftar transaksi.', e);
    if (formError) {
      Renderer.showMessage(formError, 'Gagal memperbarui daftar transaksi.', 'error');
    }
  }

  try {
    ChartManager.update(AppState.getCategoryTotals());
  } catch (e) {
    console.error('[handleDeleteTransaction] Gagal memperbarui chart.', e);
    if (formError) {
      Renderer.showMessage(formError, 'Gagal memperbarui grafik.', 'error');
    }
  }
}

/**
 * Menangani perubahan bulan pada Month Picker.
 *
 * Alur:
 * 1. Perbarui `AppState.activeMonth` dengan nilai baru dari event.
 * 2. Perbarui monthly summary, transaction list (dengan sort aktif), dan chart.
 *
 * @param {Event} event - Event change dari `#month-picker`.
 * @returns {void}
 */
function handleMonthChange(event) {
  AppState.activeMonth = event.target.value;

  Renderer.renderMonthlySummary(AppState.getMonthlyTotal(), AppState.activeMonth);
  Renderer.renderTransactionList(AppState.getSortedFilteredTransactions());
  ChartManager.update(AppState.getCategoryTotals());
}

/**
 * Menangani perubahan opsi pengurutan pada sort select.
 *
 * Alur:
 * 1. Perbarui `AppState.activeSortOption` dengan nilai baru dari event.
 * 2. Re-render transaction list dengan urutan baru (< 300ms).
 *
 * @param {Event} event - Event change dari `#sort-select`.
 * @returns {void}
 */
function handleSortChange(event) {
  AppState.activeSortOption = /** @type {SortOption} */ (event.target.value);

  Renderer.renderTransactionList(AppState.getSortedFilteredTransactions());
}

// =============================================================================
// initApp — Inisialisasi Aplikasi
// =============================================================================

/**
 * Menginisialisasi seluruh aplikasi saat DOM siap.
 *
 * Alur:
 * 1. Panggil `AppState.init()` untuk memuat data dari Local Storage.
 * 2. Render dropdown kategori (default + kustom).
 * 3. Set nilai `#month-picker` ke bulan berjalan (`AppState.activeMonth`).
 * 4. Set nilai `#sort-select` ke opsi sort default (`AppState.activeSortOption`).
 * 5. Render balance, monthly summary, transaction list, dan chart.
 * 6. Pasang semua event listener.
 *
 * Requirements: 2.3, 3.4, 5.5, 7.7, 8.1
 *
 * @returns {void}
 */
function initApp() {
  // 1. Inisialisasi state dari Local Storage
  AppState.init();

  // 2. Render dropdown kategori (default + kustom)
  Renderer.renderCategoryDropdown(DEFAULT_CATEGORIES, AppState.categories);

  // 3. Set nilai month picker ke bulan berjalan
  const monthPicker = document.getElementById('month-picker');
  if (monthPicker) {
    monthPicker.value = AppState.activeMonth;
  }

  // 4. Set nilai sort select ke opsi default
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.value = AppState.activeSortOption;
  }

  // 5. Render semua komponen UI
  Renderer.renderBalance(AppState.getTotalBalance());
  Renderer.renderMonthlySummary(AppState.getMonthlyTotal(), AppState.activeMonth);
  Renderer.renderTransactionList(AppState.getSortedFilteredTransactions());
  ChartManager.update(AppState.getCategoryTotals());

  // 6. Pasang event listener

  // Form submit → handleFormSubmit
  const transactionForm = document.getElementById('transaction-form');
  if (transactionForm) {
    transactionForm.addEventListener('submit', handleFormSubmit);
  }

  // Tombol tambah kategori → handleAddCategory
  const addCategoryBtn = document.getElementById('add-category-btn');
  if (addCategoryBtn) {
    addCategoryBtn.addEventListener('click', handleAddCategory);
  }

  // Month picker → handleMonthChange
  if (monthPicker) {
    monthPicker.addEventListener('change', handleMonthChange);
  }

  // Sort select → handleSortChange
  if (sortSelect) {
    sortSelect.addEventListener('change', handleSortChange);
  }

  // Event delegation pada #transaction-list untuk tombol hapus
  const transactionList = document.getElementById('transaction-list');
  if (transactionList) {
    transactionList.addEventListener('click', function (event) {
      const deleteBtn = event.target.closest('.delete-btn');
      if (deleteBtn) {
        const id = deleteBtn.getAttribute('data-id');
        if (id) {
          handleDeleteTransaction(id);
        }
      }
    });
  }
}

// =============================================================================
// Entry Point — DOMContentLoaded
// =============================================================================

/**
 * Panggil `initApp()` setelah seluruh DOM selesai dimuat.
 * Memastikan semua elemen HTML tersedia sebelum event listener dipasang.
 */
document.addEventListener('DOMContentLoaded', initApp);

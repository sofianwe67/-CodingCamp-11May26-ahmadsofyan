/**
 * app-core.js
 * Modul yang mengekspor fungsi-fungsi murni (pure functions) dari app.js
 * untuk keperluan pengujian (unit test dan property-based test).
 *
 * Tidak bergantung pada browser globals (localStorage, document, Chart).
 */

'use strict';

// =============================================================================
// TYPEDEFS (JSDoc)
// =============================================================================

/**
 * @typedef {Object} Transaction
 * @property {string} id
 * @property {string} name
 * @property {number} amount
 * @property {string} category
 * @property {string} datetime
 */

/**
 * @typedef {'amount-desc' | 'amount-asc' | 'category-az'} SortOption
 */

// =============================================================================
// KONSTANTA
// =============================================================================

export const DEFAULT_CATEGORIES = [
  'Makanan',
  'Transportasi',
  'Hiburan',
  'Kesehatan',
  'Belanja',
  'Tagihan',
  'Lainnya',
];

// =============================================================================
// Helper Functions — Format & Sort
// =============================================================================

/**
 * Memformat angka sebagai mata uang Rupiah.
 * Contoh: 150000 → "Rp 150.000", 0 → "Rp 0"
 *
 * @param {number} amount
 * @returns {string}
 */
export function formatRupiah(amount) {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

/**
 * Memformat string ISO 8601 menjadi format tanggal DD/MM/YYYY.
 * Contoh: "2025-05-26T12:30:00.000Z" → "26/05/2025"
 *
 * @param {string} isoString
 * @returns {string}
 */
export function formatDate(isoString) {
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
 * @param {Transaction[]} transactions
 * @param {SortOption} sortOption
 * @returns {Transaction[]}
 */
export function sortTransactions(transactions, sortOption) {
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
    return 0;
  });
}

// =============================================================================
// AppState — Pure Logic (tanpa browser globals)
// =============================================================================

/**
 * Membuat AppState baru dengan data yang diberikan.
 * Digunakan untuk pengujian tanpa bergantung pada localStorage.
 *
 * @param {Object} options
 * @param {Transaction[]} [options.transactions]
 * @param {string[]} [options.categories]
 * @param {string} [options.activeMonth]
 * @param {SortOption} [options.activeSortOption]
 * @returns {Object} AppState-like object
 */
export function createAppState({
  transactions = [],
  categories = [],
  activeMonth = (() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  })(),
  activeSortOption = 'amount-desc',
} = {}) {
  return {
    transactions: [...transactions],
    categories: [...categories],
    activeMonth,
    activeSortOption,
    chartInstance: null,

    getFilteredTransactions() {
      return this.transactions.filter(
        (t) => typeof t.datetime === 'string' && t.datetime.startsWith(this.activeMonth)
      );
    },

    getSortedFilteredTransactions() {
      const filtered = this.getFilteredTransactions();
      return sortTransactions(filtered, this.activeSortOption);
    },

    getTotalBalance() {
      return this.transactions.reduce((sum, t) => sum + (t.amount || 0), 0);
    },

    getMonthlyTotal() {
      return this.getFilteredTransactions().reduce((sum, t) => sum + (t.amount || 0), 0);
    },

    getCategoryTotals() {
      const filtered = this.getFilteredTransactions();
      const totals = {};
      for (const t of filtered) {
        const cat = t.category || 'Lainnya';
        totals[cat] = (totals[cat] || 0) + (t.amount || 0);
      }
      return totals;
    },
  };
}

// =============================================================================
// Validator — Pure Logic
// =============================================================================

export const Validator = {
  /**
   * @param {string} name
   * @param {string} amount
   * @param {string} category
   * @returns {{ valid: boolean, errors: { field: string, message: string }[] }}
   */
  validateTransaction(name, amount, category) {
    const errors = [];

    if (name === undefined || name === null || String(name).trim() === '') {
      errors.push({ field: 'name', message: 'Nama item wajib diisi.' });
    } else if (String(name).trim().length > 100) {
      errors.push({ field: 'name', message: 'Nama item tidak boleh melebihi 100 karakter.' });
    }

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

    if (category === undefined || category === null || String(category).trim() === '') {
      errors.push({ field: 'category', message: 'Kategori wajib dipilih.' });
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }
    return { valid: true, errors: [] };
  },

  /**
   * @param {string} name
   * @param {string[]} existingCategories
   * @returns {{ valid: boolean, message: string }}
   */
  validateCategory(name, existingCategories) {
    if (name === undefined || name === null || String(name).trim() === '') {
      return { valid: false, message: 'Nama kategori wajib diisi.' };
    }

    const trimmedName = String(name).trim();

    if (trimmedName.length > 50) {
      return { valid: false, message: 'Nama kategori tidak boleh melebihi 50 karakter.' };
    }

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
// StorageAPI — Pure Logic (untuk pengujian dengan mock storage)
// =============================================================================

/**
 * Membuat StorageAPI yang menggunakan storage object yang diberikan (bukan localStorage).
 * Digunakan untuk pengujian.
 *
 * @param {Object} storage - Object yang memiliki getItem, setItem, removeItem
 * @returns {Object} StorageAPI-like object
 */
export function createStorageAPI(storage) {
  const KEYS = {
    TRANSACTIONS: 'ebv_transactions',
    CATEGORIES: 'ebv_categories',
  };

  return {
    KEYS,

    isAvailable() {
      try {
        const testKey = '__ebv_test__';
        storage.setItem(testKey, '1');
        storage.removeItem(testKey);
        return true;
      } catch (e) {
        return false;
      }
    },

    getTransactions() {
      try {
        const raw = storage.getItem(KEYS.TRANSACTIONS);
        if (raw === null) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed;
      } catch (e) {
        return [];
      }
    },

    saveTransactions(transactions) {
      try {
        storage.setItem(KEYS.TRANSACTIONS, JSON.stringify(transactions));
      } catch (e) {
        // ignore
      }
    },

    getCategories() {
      try {
        const raw = storage.getItem(KEYS.CATEGORIES);
        if (raw === null) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed;
      } catch (e) {
        return [];
      }
    },

    saveCategories(categories) {
      try {
        storage.setItem(KEYS.CATEGORIES, JSON.stringify(categories));
      } catch (e) {
        // ignore
      }
    },
  };
}

/**
 * Membuat in-memory storage untuk pengujian (pengganti localStorage).
 * @returns {Object}
 */
export function createMemoryStorage() {
  const store = {};
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key, value) {
      store[key] = String(value);
    },
    removeItem(key) {
      delete store[key];
    },
    clear() {
      for (const key of Object.keys(store)) {
        delete store[key];
      }
    },
  };
}

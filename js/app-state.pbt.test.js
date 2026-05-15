/**
 * Property-Based Tests — AppState, formatRupiah, formatDate, sortTransactions
 *
 * Menggunakan fast-check untuk memverifikasi properti universal.
 * Minimum 100 iterasi per properti.
 *
 * Feature: expense-budget-visualizer
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  formatRupiah,
  formatDate,
  sortTransactions,
  createAppState,
  createStorageAPI,
  createMemoryStorage,
  Validator,
} from './app-core.js';

// =============================================================================
// Arbitraries (Generator)
// =============================================================================

/** Generator untuk amount valid (0.01 – 999,999,999.99) */
const validAmount = fc.float({ min: 0.01, max: 999999999.99, noNaN: true, noDefaultInfinity: true });

/** Generator untuk nama item valid (1–100 karakter, bukan hanya spasi) */
const validName = fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0);

/** Generator untuk kategori valid */
const validCategory = fc.constantFrom('Makanan', 'Transportasi', 'Hiburan', 'Kesehatan', 'Belanja', 'Tagihan', 'Lainnya');

/** Generator untuk SortOption */
const sortOption = fc.constantFrom('amount-desc', 'amount-asc', 'category-az');

/** Generator untuk datetime ISO 8601 dalam rentang tahun 2020–2030 */
const validDatetime = fc.date({
  min: new Date('2020-01-01T00:00:00.000Z'),
  max: new Date('2030-12-31T23:59:59.999Z'),
}).map((d) => d.toISOString());

/** Generator untuk bulan aktif format "YYYY-MM" */
const validActiveMonth = fc.tuple(
  fc.integer({ min: 2020, max: 2030 }),
  fc.integer({ min: 1, max: 12 })
).map(([year, month]) => `${year}-${String(month).padStart(2, '0')}`);

/** Generator untuk satu transaksi valid */
const validTransaction = fc.record({
  id: fc.uuid(),
  name: validName,
  amount: validAmount,
  category: validCategory,
  datetime: validDatetime,
});

/** Generator untuk array transaksi valid (0–20 elemen) */
const validTransactions = fc.array(validTransaction, { minLength: 0, maxLength: 20 });

// =============================================================================
// Properti 8: Format Rupiah Selalu Benar
// Validates: Requirements 4.4
// =============================================================================

describe('PBT — Properti 8: Format Rupiah Selalu Benar', () => {
  /**
   * Feature: expense-budget-visualizer, Property 8: Format Rupiah Selalu Benar
   * Validates: Requirements 4.4
   */
  it('selalu dimulai dengan "Rp " untuk semua angka non-negatif', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 999999999.99, noNaN: true, noDefaultInfinity: true }),
        (amount) => {
          const result = formatRupiah(amount);
          return result.startsWith('Rp ');
        }
      ),
      { numRuns: 100 }
    );
  });

  it('tidak mengandung karakter desimal (koma di posisi desimal) untuk semua input', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 999999999.99, noNaN: true, noDefaultInfinity: true }),
        (amount) => {
          const result = formatRupiah(amount);
          // Setelah "Rp ", tidak boleh ada koma yang diikuti tepat 2 digit di akhir
          // (format desimal id-ID adalah koma, misal "1.000,50")
          // Karena kita Math.round, tidak ada desimal
          const numericPart = result.slice(3); // hapus "Rp "
          return !numericPart.match(/,\d+$/);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('menggunakan titik sebagai pemisah ribuan untuk nilai >= 1000', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1000, max: 999999999 }),
        (amount) => {
          const result = formatRupiah(amount);
          // Harus mengandung titik sebagai pemisah ribuan
          return result.includes('.');
        }
      ),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 9: Format Tanggal Selalu DD/MM/YYYY
// Validates: Requirements 7.5
// =============================================================================

describe('PBT — Properti 9: Format Tanggal Selalu DD/MM/YYYY', () => {
  /**
   * Feature: expense-budget-visualizer, Property 9: Format Tanggal Selalu DD/MM/YYYY
   * Validates: Requirements 7.5
   */
  it('selalu menghasilkan format DD/MM/YYYY untuk semua datetime ISO 8601 valid', () => {
    fc.assert(
      fc.property(validDatetime, (isoString) => {
        const result = formatDate(isoString);
        return /^\d{2}\/\d{2}\/\d{4}$/.test(result);
      }),
      { numRuns: 100 }
    );
  });

  it('bagian hari selalu 2 digit', () => {
    fc.assert(
      fc.property(validDatetime, (isoString) => {
        const result = formatDate(isoString);
        const parts = result.split('/');
        return parts[0].length === 2;
      }),
      { numRuns: 100 }
    );
  });

  it('bagian bulan selalu 2 digit', () => {
    fc.assert(
      fc.property(validDatetime, (isoString) => {
        const result = formatDate(isoString);
        const parts = result.split('/');
        return parts[1].length === 2;
      }),
      { numRuns: 100 }
    );
  });

  it('bagian tahun selalu 4 digit', () => {
    fc.assert(
      fc.property(validDatetime, (isoString) => {
        const result = formatDate(isoString);
        const parts = result.split('/');
        return parts[2].length === 4;
      }),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 10: Filter Bulan Hanya Menampilkan Transaksi Relevan
// Validates: Requirements 5.2, 5.4, 7.2
// =============================================================================

describe('PBT — Properti 10: Filter Bulan Hanya Menampilkan Transaksi Relevan', () => {
  /**
   * Feature: expense-budget-visualizer, Property 10: Filter Bulan Hanya Menampilkan Transaksi Relevan
   * Validates: Requirements 5.2, 5.4, 7.2
   */
  it('semua transaksi yang dikembalikan memiliki datetime yang dimulai dengan activeMonth', () => {
    fc.assert(
      fc.property(validTransactions, validActiveMonth, (transactions, activeMonth) => {
        const state = createAppState({ transactions, activeMonth });
        const filtered = state.getFilteredTransactions();
        return filtered.every((t) => t.datetime.startsWith(activeMonth));
      }),
      { numRuns: 100 }
    );
  });

  it('tidak ada transaksi dari bulan lain yang muncul dalam hasil filter', () => {
    fc.assert(
      fc.property(validTransactions, validActiveMonth, (transactions, activeMonth) => {
        const state = createAppState({ transactions, activeMonth });
        const filtered = state.getFilteredTransactions();
        const otherMonthTransactions = transactions.filter(
          (t) => !t.datetime.startsWith(activeMonth)
        );
        // Tidak ada transaksi dari bulan lain yang ada di filtered
        return otherMonthTransactions.every(
          (t) => !filtered.some((f) => f.id === t.id)
        );
      }),
      { numRuns: 100 }
    );
  });

  it('tidak ada transaksi dari bulan yang dipilih yang hilang dari hasil filter', () => {
    fc.assert(
      fc.property(validTransactions, validActiveMonth, (transactions, activeMonth) => {
        const state = createAppState({ transactions, activeMonth });
        const filtered = state.getFilteredTransactions();
        const expectedTransactions = transactions.filter(
          (t) => typeof t.datetime === 'string' && t.datetime.startsWith(activeMonth)
        );
        return expectedTransactions.length === filtered.length;
      }),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 11: Pengurutan Mempertahankan Semua Elemen dan Menghasilkan Urutan Benar
// Validates: Requirements 8.2, 8.3, 8.4, 8.7
// =============================================================================

describe('PBT — Properti 11: Pengurutan Mempertahankan Semua Elemen dan Menghasilkan Urutan Benar', () => {
  /**
   * Feature: expense-budget-visualizer, Property 11: Pengurutan Mempertahankan Semua Elemen
   * Validates: Requirements 8.2, 8.3, 8.4, 8.7
   */
  it('menghasilkan array dengan jumlah elemen yang sama untuk semua opsi sort', () => {
    fc.assert(
      fc.property(validTransactions, sortOption, (transactions, option) => {
        const sorted = sortTransactions(transactions, option);
        return sorted.length === transactions.length;
      }),
      { numRuns: 100 }
    );
  });

  it('mengandung tepat elemen yang sama dengan input (tidak ada yang hilang atau ditambahkan)', () => {
    fc.assert(
      fc.property(validTransactions, sortOption, (transactions, option) => {
        const sorted = sortTransactions(transactions, option);
        const inputIds = transactions.map((t) => t.id).sort();
        const sortedIds = sorted.map((t) => t.id).sort();
        return JSON.stringify(inputIds) === JSON.stringify(sortedIds);
      }),
      { numRuns: 100 }
    );
  });

  it('amount-desc: setiap elemen memiliki amount >= elemen berikutnya', () => {
    fc.assert(
      fc.property(validTransactions, (transactions) => {
        const sorted = sortTransactions(transactions, 'amount-desc');
        for (let i = 0; i < sorted.length - 1; i++) {
          if (sorted[i].amount < sorted[i + 1].amount) return false;
        }
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('amount-asc: setiap elemen memiliki amount <= elemen berikutnya', () => {
    fc.assert(
      fc.property(validTransactions, (transactions) => {
        const sorted = sortTransactions(transactions, 'amount-asc');
        for (let i = 0; i < sorted.length - 1; i++) {
          if (sorted[i].amount > sorted[i + 1].amount) return false;
        }
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('category-az: setiap elemen memiliki kategori <= kategori elemen berikutnya (A-Z)', () => {
    fc.assert(
      fc.property(validTransactions, (transactions) => {
        const sorted = sortTransactions(transactions, 'category-az');
        for (let i = 0; i < sorted.length - 1; i++) {
          const catA = sorted[i].category || '\uFFFF';
          const catB = sorted[i + 1].category || '\uFFFF';
          if (catA.localeCompare(catB, 'id') > 0) return false;
        }
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('tidak mengubah array asli (immutable)', () => {
    fc.assert(
      fc.property(validTransactions, sortOption, (transactions, option) => {
        const originalIds = transactions.map((t) => t.id);
        sortTransactions(transactions, option);
        const afterIds = transactions.map((t) => t.id);
        return JSON.stringify(originalIds) === JSON.stringify(afterIds);
      }),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 12: Tie-Breaking Pengurutan Berdasarkan Datetime
// Validates: Requirements 8.6
// =============================================================================

describe('PBT — Properti 12: Tie-Breaking Pengurutan Berdasarkan Datetime', () => {
  /**
   * Feature: expense-budget-visualizer, Property 12: Tie-Breaking Pengurutan Berdasarkan Datetime
   * Validates: Requirements 8.6
   */
  it('amount-desc: transaksi dengan amount sama diurutkan berdasarkan datetime descending', () => {
    fc.assert(
      fc.property(
        validAmount,
        fc.array(validDatetime, { minLength: 2, maxLength: 10 }),
        validCategory,
        (amount, datetimes, category) => {
          const transactions = datetimes.map((dt, i) => ({
            id: `t${i}`,
            name: `Item ${i}`,
            amount,
            category,
            datetime: dt,
          }));
          const sorted = sortTransactions(transactions, 'amount-desc');
          // Semua amount sama, jadi urutan harus berdasarkan datetime descending
          for (let i = 0; i < sorted.length - 1; i++) {
            const dtA = new Date(sorted[i].datetime).getTime();
            const dtB = new Date(sorted[i + 1].datetime).getTime();
            if (dtA < dtB) return false;
          }
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('amount-asc: transaksi dengan amount sama diurutkan berdasarkan datetime descending', () => {
    fc.assert(
      fc.property(
        validAmount,
        fc.array(validDatetime, { minLength: 2, maxLength: 10 }),
        validCategory,
        (amount, datetimes, category) => {
          const transactions = datetimes.map((dt, i) => ({
            id: `t${i}`,
            name: `Item ${i}`,
            amount,
            category,
            datetime: dt,
          }));
          const sorted = sortTransactions(transactions, 'amount-asc');
          for (let i = 0; i < sorted.length - 1; i++) {
            const dtA = new Date(sorted[i].datetime).getTime();
            const dtB = new Date(sorted[i + 1].datetime).getTime();
            if (dtA < dtB) return false;
          }
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 7: Balance Selalu Sama dengan Jumlah Semua Transaksi
// Validates: Requirements 4.1, 4.2, 4.3
// =============================================================================

describe('PBT — Properti 7: Balance Selalu Sama dengan Jumlah Semua Transaksi', () => {
  /**
   * Feature: expense-budget-visualizer, Property 7: Balance Selalu Sama dengan Jumlah Semua Transaksi
   * Validates: Requirements 4.1, 4.2, 4.3
   */
  it('getTotalBalance() selalu sama dengan penjumlahan semua amount', () => {
    fc.assert(
      fc.property(validTransactions, (transactions) => {
        const state = createAppState({ transactions });
        const balance = state.getTotalBalance();
        const expected = transactions.reduce((sum, t) => sum + (t.amount || 0), 0);
        // Gunakan toleransi floating point
        return Math.abs(balance - expected) < 0.001;
      }),
      { numRuns: 100 }
    );
  });

  it('getTotalBalance() mengembalikan 0 untuk array kosong', () => {
    fc.assert(
      fc.property(fc.constant([]), (transactions) => {
        const state = createAppState({ transactions });
        return state.getTotalBalance() === 0;
      }),
      { numRuns: 10 }
    );
  });
});

// =============================================================================
// Properti 3: Round-Trip Persistensi Transaksi
// Validates: Requirements 1.4, 3.1
// =============================================================================

describe('PBT — Properti 3: Round-Trip Persistensi Transaksi', () => {
  /**
   * Feature: expense-budget-visualizer, Property 3: Round-Trip Persistensi Transaksi
   * Validates: Requirements 1.4, 3.1
   */
  it('menyimpan dan membaca kembali transaksi menghasilkan data yang identik', () => {
    fc.assert(
      fc.property(validTransactions, (transactions) => {
        const storage = createMemoryStorage();
        const api = createStorageAPI(storage);

        api.saveTransactions(transactions);
        const loaded = api.getTransactions();

        // Verifikasi semua field terjaga
        if (loaded.length !== transactions.length) return false;
        for (let i = 0; i < transactions.length; i++) {
          const orig = transactions[i];
          const load = loaded[i];
          if (
            load.id !== orig.id ||
            load.name !== orig.name ||
            load.amount !== orig.amount ||
            load.category !== orig.category ||
            load.datetime !== orig.datetime
          ) {
            return false;
          }
        }
        return true;
      }),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 4: Round-Trip Persistensi Kategori Kustom
// Validates: Requirements 2.2, 3.3
// =============================================================================

describe('PBT — Properti 4: Round-Trip Persistensi Kategori Kustom', () => {
  /**
   * Feature: expense-budget-visualizer, Property 4: Round-Trip Persistensi Kategori Kustom
   * Validates: Requirements 2.2, 3.3
   */
  it('menyimpan dan membaca kembali kategori menghasilkan array yang identik', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0), {
          minLength: 0,
          maxLength: 20,
        }),
        (categories) => {
          const storage = createMemoryStorage();
          const api = createStorageAPI(storage);

          api.saveCategories(categories);
          const loaded = api.getCategories();

          return JSON.stringify(loaded) === JSON.stringify(categories);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// =============================================================================
// Properti 6: Pemulihan dari Data Corrupt
// Validates: Requirements 3.7
// =============================================================================

describe('PBT — Properti 6: Pemulihan dari Data Corrupt', () => {
  /**
   * Feature: expense-budget-visualizer, Property 6: Pemulihan dari Data Corrupt
   * Validates: Requirements 3.7
   */
  it('mengembalikan array kosong untuk string JSON yang tidak valid', () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => {
          try {
            JSON.parse(s);
            return false; // Lewati string yang valid JSON
          } catch {
            return true; // Hanya string yang tidak valid JSON
          }
        }),
        (corruptData) => {
          const storage = createMemoryStorage();
          storage.setItem('ebv_transactions', corruptData);
          const api = createStorageAPI(storage);

          let result;
          let threw = false;
          try {
            result = api.getTransactions();
          } catch {
            threw = true;
          }

          // Tidak boleh melempar exception, harus mengembalikan array kosong
          return !threw && Array.isArray(result) && result.length === 0;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('mengembalikan array kosong untuk data yang bukan array (tapi valid JSON)', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer(),
          fc.string(),
          fc.boolean(),
          fc.record({ key: fc.string() })
        ),
        (nonArrayData) => {
          const storage = createMemoryStorage();
          storage.setItem('ebv_transactions', JSON.stringify(nonArrayData));
          const api = createStorageAPI(storage);

          const result = api.getTransactions();
          return Array.isArray(result) && result.length === 0;
        }
      ),
      { numRuns: 100 }
    );
  });
});

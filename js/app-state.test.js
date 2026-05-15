/**
 * Unit Tests — AppState, formatRupiah, formatDate, sortTransactions
 *
 * Menguji semua fungsi murni yang terkait dengan AppState dan helper functions.
 * Menggunakan Vitest sebagai test runner.
 */

import { describe, it, expect } from 'vitest';
import {
  formatRupiah,
  formatDate,
  sortTransactions,
  createAppState,
  createStorageAPI,
  createMemoryStorage,
} from './app-core.js';

// =============================================================================
// formatRupiah
// =============================================================================

describe('formatRupiah', () => {
  it('mengembalikan "Rp 0" untuk nilai 0', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
  });

  it('memformat 150000 menjadi "Rp 150.000"', () => {
    expect(formatRupiah(150000)).toBe('Rp 150.000');
  });

  it('memformat 1000 menjadi "Rp 1.000"', () => {
    expect(formatRupiah(1000)).toBe('Rp 1.000');
  });

  it('memformat 999999999 menjadi "Rp 999.999.999"', () => {
    expect(formatRupiah(999999999)).toBe('Rp 999.999.999');
  });

  it('membulatkan nilai desimal (35000.5 → "Rp 35.001")', () => {
    expect(formatRupiah(35000.5)).toBe('Rp 35.001');
  });

  it('memformat 500 menjadi "Rp 500" (tanpa pemisah ribuan)', () => {
    expect(formatRupiah(500)).toBe('Rp 500');
  });

  it('selalu dimulai dengan "Rp "', () => {
    expect(formatRupiah(12345)).toMatch(/^Rp /);
  });

  it('tidak mengandung karakter desimal (koma) untuk bilangan bulat', () => {
    const result = formatRupiah(150000);
    // Tidak boleh ada koma di posisi desimal (format id-ID menggunakan koma untuk desimal)
    // Karena kita menggunakan Math.round, tidak ada desimal
    expect(result).not.toMatch(/,\d{2}$/);
  });
});

// =============================================================================
// formatDate
// =============================================================================

describe('formatDate', () => {
  it('memformat ISO 8601 ke DD/MM/YYYY', () => {
    // Gunakan tanggal UTC yang jelas
    const result = formatDate('2025-05-26T00:00:00.000Z');
    // Hasilnya bisa 26/05/2025 atau 25/05/2025 tergantung timezone lokal
    // Kita verifikasi format DD/MM/YYYY
    expect(result).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });

  it('menghasilkan format dengan dua digit hari, dua digit bulan, empat digit tahun', () => {
    const result = formatDate('2025-01-05T12:00:00.000Z');
    expect(result).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  });

  it('menghasilkan string yang dipisahkan oleh "/"', () => {
    const result = formatDate('2025-12-31T00:00:00.000Z');
    const parts = result.split('/');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toHaveLength(2); // DD
    expect(parts[1]).toHaveLength(2); // MM
    expect(parts[2]).toHaveLength(4); // YYYY
  });

  it('tahun harus 4 digit', () => {
    const result = formatDate('2025-06-15T10:00:00.000Z');
    const parts = result.split('/');
    expect(parts[2]).toBe('2025');
  });
});

// =============================================================================
// sortTransactions
// =============================================================================

describe('sortTransactions', () => {
  const makeTransaction = (id, amount, category, datetime) => ({
    id,
    name: `Item ${id}`,
    amount,
    category,
    datetime,
  });

  const transactions = [
    makeTransaction('a', 50000, 'Makanan', '2025-05-01T10:00:00.000Z'),
    makeTransaction('b', 100000, 'Transportasi', '2025-05-02T10:00:00.000Z'),
    makeTransaction('c', 30000, 'Hiburan', '2025-05-03T10:00:00.000Z'),
    makeTransaction('d', 100000, 'Belanja', '2025-05-04T10:00:00.000Z'), // sama amount dengan b, lebih baru
  ];

  it('tidak mengubah array asli (immutable)', () => {
    const original = [...transactions];
    sortTransactions(transactions, 'amount-desc');
    expect(transactions).toEqual(original);
  });

  it('amount-desc: mengurutkan dari terbesar ke terkecil', () => {
    const sorted = sortTransactions(transactions, 'amount-desc');
    expect(sorted[0].amount).toBeGreaterThanOrEqual(sorted[1].amount);
    expect(sorted[1].amount).toBeGreaterThanOrEqual(sorted[2].amount);
    expect(sorted[2].amount).toBeGreaterThanOrEqual(sorted[3].amount);
  });

  it('amount-asc: mengurutkan dari terkecil ke terbesar', () => {
    const sorted = sortTransactions(transactions, 'amount-asc');
    expect(sorted[0].amount).toBeLessThanOrEqual(sorted[1].amount);
    expect(sorted[1].amount).toBeLessThanOrEqual(sorted[2].amount);
    expect(sorted[2].amount).toBeLessThanOrEqual(sorted[3].amount);
  });

  it('category-az: mengurutkan berdasarkan nama kategori A-Z', () => {
    const sorted = sortTransactions(transactions, 'category-az');
    for (let i = 0; i < sorted.length - 1; i++) {
      const catA = sorted[i].category || '\uFFFF';
      const catB = sorted[i + 1].category || '\uFFFF';
      expect(catA.localeCompare(catB, 'id')).toBeLessThanOrEqual(0);
    }
  });

  it('amount-desc: tie-breaking berdasarkan datetime descending', () => {
    // b (100000, 2025-05-02) dan d (100000, 2025-05-04) — d lebih baru, harus di depan
    const sorted = sortTransactions(transactions, 'amount-desc');
    const dIndex = sorted.findIndex((t) => t.id === 'd');
    const bIndex = sorted.findIndex((t) => t.id === 'b');
    expect(dIndex).toBeLessThan(bIndex);
  });

  it('amount-asc: tie-breaking berdasarkan datetime descending', () => {
    const tieTransactions = [
      makeTransaction('x', 50000, 'Makanan', '2025-05-01T10:00:00.000Z'),
      makeTransaction('y', 50000, 'Transportasi', '2025-05-03T10:00:00.000Z'), // lebih baru
    ];
    const sorted = sortTransactions(tieTransactions, 'amount-asc');
    expect(sorted[0].id).toBe('y'); // y lebih baru, harus di depan
  });

  it('category-az: tie-breaking berdasarkan datetime descending', () => {
    const tieTransactions = [
      makeTransaction('p', 50000, 'Makanan', '2025-05-01T10:00:00.000Z'),
      makeTransaction('q', 30000, 'Makanan', '2025-05-05T10:00:00.000Z'), // lebih baru
    ];
    const sorted = sortTransactions(tieTransactions, 'category-az');
    expect(sorted[0].id).toBe('q'); // q lebih baru, harus di depan
  });

  it('category-az: kategori null/kosong ditempatkan di akhir', () => {
    const withEmpty = [
      makeTransaction('e1', 10000, '', '2025-05-01T10:00:00.000Z'),
      makeTransaction('e2', 20000, 'Makanan', '2025-05-01T10:00:00.000Z'),
      makeTransaction('e3', 30000, null, '2025-05-01T10:00:00.000Z'),
    ];
    const sorted = sortTransactions(withEmpty, 'category-az');
    // Makanan harus di depan, null/kosong di belakang
    expect(sorted[0].id).toBe('e2');
  });

  it('mengembalikan array dengan jumlah elemen yang sama', () => {
    const sorted = sortTransactions(transactions, 'amount-desc');
    expect(sorted).toHaveLength(transactions.length);
  });

  it('array kosong tetap kosong setelah sort', () => {
    expect(sortTransactions([], 'amount-desc')).toEqual([]);
    expect(sortTransactions([], 'amount-asc')).toEqual([]);
    expect(sortTransactions([], 'category-az')).toEqual([]);
  });

  it('satu elemen tetap sama setelah sort', () => {
    const single = [makeTransaction('s', 10000, 'Makanan', '2025-05-01T10:00:00.000Z')];
    expect(sortTransactions(single, 'amount-desc')).toEqual(single);
  });
});

// =============================================================================
// AppState — getFilteredTransactions
// =============================================================================

describe('AppState.getFilteredTransactions', () => {
  const makeTransaction = (id, datetime) => ({
    id,
    name: `Item ${id}`,
    amount: 10000,
    category: 'Makanan',
    datetime,
  });

  it('mengembalikan hanya transaksi pada bulan aktif', () => {
    const state = createAppState({
      transactions: [
        makeTransaction('a', '2025-05-15T10:00:00.000Z'),
        makeTransaction('b', '2025-06-01T10:00:00.000Z'),
        makeTransaction('c', '2025-05-31T23:59:59.000Z'),
      ],
      activeMonth: '2025-05',
    });
    const filtered = state.getFilteredTransactions();
    expect(filtered).toHaveLength(2);
    expect(filtered.map((t) => t.id)).toContain('a');
    expect(filtered.map((t) => t.id)).toContain('c');
    expect(filtered.map((t) => t.id)).not.toContain('b');
  });

  it('mengembalikan array kosong jika tidak ada transaksi pada bulan aktif', () => {
    const state = createAppState({
      transactions: [
        makeTransaction('a', '2025-04-15T10:00:00.000Z'),
      ],
      activeMonth: '2025-05',
    });
    expect(state.getFilteredTransactions()).toHaveLength(0);
  });

  it('mengembalikan semua transaksi jika semua pada bulan aktif', () => {
    const state = createAppState({
      transactions: [
        makeTransaction('a', '2025-05-01T00:00:00.000Z'),
        makeTransaction('b', '2025-05-15T12:00:00.000Z'),
        makeTransaction('c', '2025-05-31T23:59:59.000Z'),
      ],
      activeMonth: '2025-05',
    });
    expect(state.getFilteredTransactions()).toHaveLength(3);
  });

  it('menggunakan startsWith untuk pencocokan bulan', () => {
    const state = createAppState({
      transactions: [
        makeTransaction('a', '2025-05-01T00:00:00.000Z'),
        makeTransaction('b', '2025-05-12T00:00:00.000Z'),
        makeTransaction('c', '2025-06-01T00:00:00.000Z'),
      ],
      activeMonth: '2025-05',
    });
    const filtered = state.getFilteredTransactions();
    // Semua harus dimulai dengan '2025-05'
    filtered.forEach((t) => {
      expect(t.datetime.startsWith('2025-05')).toBe(true);
    });
  });

  it('mengembalikan array kosong jika tidak ada transaksi sama sekali', () => {
    const state = createAppState({ transactions: [], activeMonth: '2025-05' });
    expect(state.getFilteredTransactions()).toHaveLength(0);
  });
});

// =============================================================================
// AppState — getSortedFilteredTransactions
// =============================================================================

describe('AppState.getSortedFilteredTransactions', () => {
  const makeTransaction = (id, amount, category, datetime) => ({
    id,
    name: `Item ${id}`,
    amount,
    category,
    datetime,
  });

  it('mengembalikan transaksi terfilter dan terurut', () => {
    const state = createAppState({
      transactions: [
        makeTransaction('a', 30000, 'Makanan', '2025-05-01T10:00:00.000Z'),
        makeTransaction('b', 100000, 'Transportasi', '2025-05-02T10:00:00.000Z'),
        makeTransaction('c', 50000, 'Hiburan', '2025-06-01T10:00:00.000Z'), // bulan lain
      ],
      activeMonth: '2025-05',
      activeSortOption: 'amount-desc',
    });
    const result = state.getSortedFilteredTransactions();
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('b'); // 100000 lebih besar
    expect(result[1].id).toBe('a');
  });

  it('menerapkan sort amount-asc dengan benar', () => {
    const state = createAppState({
      transactions: [
        makeTransaction('a', 100000, 'Makanan', '2025-05-01T10:00:00.000Z'),
        makeTransaction('b', 30000, 'Transportasi', '2025-05-02T10:00:00.000Z'),
      ],
      activeMonth: '2025-05',
      activeSortOption: 'amount-asc',
    });
    const result = state.getSortedFilteredTransactions();
    expect(result[0].id).toBe('b'); // 30000 lebih kecil
    expect(result[1].id).toBe('a');
  });
});

// =============================================================================
// AppState — getTotalBalance
// =============================================================================

describe('AppState.getTotalBalance', () => {
  it('mengembalikan 0 jika tidak ada transaksi', () => {
    const state = createAppState({ transactions: [] });
    expect(state.getTotalBalance()).toBe(0);
  });

  it('mengembalikan jumlah satu transaksi', () => {
    const state = createAppState({
      transactions: [{ id: '1', name: 'Test', amount: 50000, category: 'Makanan', datetime: '2025-05-01T00:00:00.000Z' }],
    });
    expect(state.getTotalBalance()).toBe(50000);
  });

  it('menjumlahkan semua transaksi dari semua bulan', () => {
    const state = createAppState({
      transactions: [
        { id: '1', name: 'A', amount: 50000, category: 'Makanan', datetime: '2025-05-01T00:00:00.000Z' },
        { id: '2', name: 'B', amount: 30000, category: 'Transportasi', datetime: '2025-06-01T00:00:00.000Z' },
        { id: '3', name: 'C', amount: 20000, category: 'Hiburan', datetime: '2025-04-01T00:00:00.000Z' },
      ],
      activeMonth: '2025-05', // filter bulan tidak mempengaruhi getTotalBalance
    });
    expect(state.getTotalBalance()).toBe(100000);
  });

  it('tidak dipengaruhi oleh activeMonth (menghitung semua transaksi)', () => {
    const state = createAppState({
      transactions: [
        { id: '1', name: 'A', amount: 10000, category: 'Makanan', datetime: '2025-04-01T00:00:00.000Z' },
        { id: '2', name: 'B', amount: 20000, category: 'Makanan', datetime: '2025-05-01T00:00:00.000Z' },
      ],
      activeMonth: '2025-05',
    });
    expect(state.getTotalBalance()).toBe(30000); // bukan 20000
  });
});

// =============================================================================
// AppState — getMonthlyTotal
// =============================================================================

describe('AppState.getMonthlyTotal', () => {
  it('mengembalikan 0 jika tidak ada transaksi pada bulan aktif', () => {
    const state = createAppState({
      transactions: [
        { id: '1', name: 'A', amount: 50000, category: 'Makanan', datetime: '2025-04-01T00:00:00.000Z' },
      ],
      activeMonth: '2025-05',
    });
    expect(state.getMonthlyTotal()).toBe(0);
  });

  it('menjumlahkan hanya transaksi pada bulan aktif', () => {
    const state = createAppState({
      transactions: [
        { id: '1', name: 'A', amount: 50000, category: 'Makanan', datetime: '2025-05-01T00:00:00.000Z' },
        { id: '2', name: 'B', amount: 30000, category: 'Transportasi', datetime: '2025-05-15T00:00:00.000Z' },
        { id: '3', name: 'C', amount: 20000, category: 'Hiburan', datetime: '2025-06-01T00:00:00.000Z' },
      ],
      activeMonth: '2025-05',
    });
    expect(state.getMonthlyTotal()).toBe(80000);
  });
});

// =============================================================================
// AppState — getCategoryTotals
// =============================================================================

describe('AppState.getCategoryTotals', () => {
  it('mengembalikan objek kosong jika tidak ada transaksi pada bulan aktif', () => {
    const state = createAppState({
      transactions: [],
      activeMonth: '2025-05',
    });
    expect(state.getCategoryTotals()).toEqual({});
  });

  it('mengelompokkan transaksi per kategori dengan benar', () => {
    const state = createAppState({
      transactions: [
        { id: '1', name: 'A', amount: 50000, category: 'Makanan', datetime: '2025-05-01T00:00:00.000Z' },
        { id: '2', name: 'B', amount: 30000, category: 'Makanan', datetime: '2025-05-02T00:00:00.000Z' },
        { id: '3', name: 'C', amount: 20000, category: 'Transportasi', datetime: '2025-05-03T00:00:00.000Z' },
        { id: '4', name: 'D', amount: 10000, category: 'Hiburan', datetime: '2025-06-01T00:00:00.000Z' }, // bulan lain
      ],
      activeMonth: '2025-05',
    });
    const totals = state.getCategoryTotals();
    expect(totals['Makanan']).toBe(80000);
    expect(totals['Transportasi']).toBe(20000);
    expect(totals['Hiburan']).toBeUndefined(); // bulan lain
  });

  it('menggunakan "Lainnya" untuk transaksi tanpa kategori', () => {
    const state = createAppState({
      transactions: [
        { id: '1', name: 'A', amount: 15000, category: '', datetime: '2025-05-01T00:00:00.000Z' },
        { id: '2', name: 'B', amount: 10000, category: null, datetime: '2025-05-02T00:00:00.000Z' },
      ],
      activeMonth: '2025-05',
    });
    const totals = state.getCategoryTotals();
    expect(totals['Lainnya']).toBe(25000);
  });
});

// =============================================================================
// StorageAPI — Round-trip persistensi
// =============================================================================

describe('StorageAPI — round-trip persistensi', () => {
  it('menyimpan dan membaca kembali transaksi dengan benar', () => {
    const storage = createMemoryStorage();
    const api = createStorageAPI(storage);

    const transactions = [
      { id: 'abc', name: 'Makan siang', amount: 35000, category: 'Makanan', datetime: '2025-05-26T12:30:00.000Z' },
    ];

    api.saveTransactions(transactions);
    const loaded = api.getTransactions();

    expect(loaded).toEqual(transactions);
  });

  it('mengembalikan array kosong jika tidak ada data', () => {
    const storage = createMemoryStorage();
    const api = createStorageAPI(storage);
    expect(api.getTransactions()).toEqual([]);
    expect(api.getCategories()).toEqual([]);
  });

  it('mengembalikan array kosong jika data corrupt', () => {
    const storage = createMemoryStorage();
    storage.setItem('ebv_transactions', 'INVALID_JSON{{{');
    const api = createStorageAPI(storage);
    expect(api.getTransactions()).toEqual([]);
  });

  it('menyimpan dan membaca kembali kategori dengan benar', () => {
    const storage = createMemoryStorage();
    const api = createStorageAPI(storage);

    const categories = ['Olahraga', 'Pendidikan', 'Kesehatan'];
    api.saveCategories(categories);
    const loaded = api.getCategories();

    expect(loaded).toEqual(categories);
  });

  it('mengembalikan array kosong jika data kategori corrupt', () => {
    const storage = createMemoryStorage();
    storage.setItem('ebv_categories', 'not-valid-json');
    const api = createStorageAPI(storage);
    expect(api.getCategories()).toEqual([]);
  });
});

export const STORAGE_KEY = 'saputra-grup-production-v1';
const EMPTY = () => ({ version: 1, transactions: [], auditLog: [], updatedAt: new Date().toISOString() });
const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
const isUuidV4 = value => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const assertMoney = (n, label = 'Nominal') => {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${label} harus berupa integer Rupiah yang valid.`);
  return n;
};

export function loadState(storage = localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY();
    const value = JSON.parse(raw);
    if (value?.version !== 1 || !Array.isArray(value.transactions) || !Array.isArray(value.auditLog)) return EMPTY();
    return value;
  } catch { return EMPTY(); }
}
export function saveState(state, storage = localStorage) {
  state.updatedAt = now();
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function addAudit(state, action, transactionId, details = {}) {
  state.auditLog.unshift({ id: uuid(), action, transactionId, at: now(), details });
}
export function addTransaction(state, input) {
  const allowed = ['PEMBELIAN_BAHAN', 'PEMAKAIAN_BAHAN', 'UPAH_BORONGAN', 'QC_SELESAI', 'PENJUALAN'];
  if (!allowed.includes(input.type)) throw new Error('Jenis transaksi tidak dikenal.');
  const amount = assertMoney(input.amount);
  const status = input.status === 'LUNAS' ? 'LUNAS' : 'BELUM LUNAS';
  const tx = { ...input, id: input.id || uuid(), date: input.date || now(), type: input.type, amount, status, createdAt: now(), posted: true };
  if (!isUuidV4(tx.id)) throw new Error('ID transaksi harus berupa UUID v4.');
  if (state.transactions.some(item => item.id === tx.id)) throw new Error('ID transaksi sudah ada.');
  if (!/^\d{4}-\d\d-\d\dT/.test(tx.date)) throw new Error('Tanggal harus berformat ISO 8601.');
  if (tx.type === 'PEMBELIAN_BAHAN' || tx.type === 'PEMAKAIAN_BAHAN') {
    if (!tx.material || !Number.isSafeInteger(tx.quantity) || tx.quantity <= 0) throw new Error('Bahan dan jumlah unit wajib diisi dengan bilangan bulat.');
  }
  if (tx.type === 'QC_SELESAI' && (!Number.isSafeInteger(tx.quantity) || tx.quantity <= 0)) throw new Error('Jumlah unit hasil QC wajib berupa bilangan bulat positif.');
  if (tx.type === 'PENJUALAN') assertMoney(tx.cogs, 'HPP Terjual');
  if (tx.type === 'PEMAKAIAN_BAHAN' && getMaterialQty(state, tx.material) < tx.quantity) throw new Error('Stok bahan tidak mencukupi.');
  if (tx.type === 'QC_SELESAI' && getWipBalance(state) < amount) throw new Error('Nilai QC melebihi saldo WIP Produksi.');
  if (tx.type === 'PENJUALAN' && getFinishedBalance(state) < tx.cogs) throw new Error('Persediaan barang jadi tidak mencukupi untuk HPP terjual.');
  state.transactions.unshift(tx);
  addAudit(state, 'POSTING', tx.id, { type: tx.type, status: tx.status, amount });
  return tx;
}
export function setPaid(state, id) {
  const tx = state.transactions.find(item => item.id === id);
  if (!tx || !tx.posted || tx.status === 'VOID') throw new Error('Transaksi tidak dapat diubah ke LUNAS.');
  if (tx.status === 'LUNAS') return tx;
  tx.status = 'LUNAS';
  tx.paidAt = now();
  addAudit(state, 'UBAH_STATUS_LUNAS', id, { amount: tx.amount });
  return tx;
}
export function voidTransaction(state, id, reason) {
  const tx = state.transactions.find(item => item.id === id);
  if (!tx || !tx.posted || tx.status === 'VOID') throw new Error('Transaksi tidak dapat di-VOID.');
  const previousStatus = tx.status;
  tx.status = 'VOID';
  tx.voidAt = now();
  tx.voidReason = String(reason || 'Pembatalan pengguna').slice(0, 250);
  addAudit(state, 'VOID_PEMBALIKAN', id, { reason: tx.voidReason, previousStatus });
  return tx;
}
export function getMaterialQty(state, material) {
  return state.transactions.reduce((qty, tx) => {
    if (tx.status === 'VOID' || tx.material !== material) return qty;
    if (tx.type === 'PEMBELIAN_BAHAN') return qty + tx.quantity;
    if (tx.type === 'PEMAKAIAN_BAHAN') return qty - tx.quantity;
    return qty;
  }, 0);
}
export function getWipBalance(state) {
  return state.transactions.reduce((sum, tx) => {
    if (tx.status === 'VOID') return sum;
    if (tx.type === 'PEMAKAIAN_BAHAN' || tx.type === 'UPAH_BORONGAN') return sum + tx.amount;
    if (tx.type === 'QC_SELESAI') return sum - tx.amount;
    return sum;
  }, 0);
}
export function getFinishedBalance(state) {
  return state.transactions.reduce((sum, tx) => {
    if (tx.status === 'VOID') return sum;
    if (tx.type === 'QC_SELESAI') return sum + tx.amount;
    if (tx.type === 'PENJUALAN') return sum - tx.cogs;
    return sum;
  }, 0);
}
export function getCashBalance(state) {
  return state.transactions.reduce((sum, tx) => {
    if (tx.status !== 'LUNAS') return sum;
    if (['PEMBELIAN_BAHAN', 'UPAH_BORONGAN'].includes(tx.type)) return sum - tx.amount;
    if (tx.type === 'PENJUALAN') return sum + tx.amount;
    return sum;
  }, 0);
}
export function getJournal(state) {
  const rows = [];
  for (const tx of [...state.transactions].reverse()) {
    if (tx.status === 'VOID') continue;
    const cashOrDue = tx.status === 'LUNAS' ? 'Kas' : (tx.type === 'PENJUALAN' ? 'Piutang Usaha' : 'Utang Usaha');
    const add = (debit, credit, amount, note) => rows.push({ date: tx.date, transactionId: tx.id, type: tx.type, status: tx.status, debit, credit, amount, note });
    if (tx.type === 'PEMBELIAN_BAHAN') add('Persediaan Bahan', cashOrDue, tx.amount, tx.description);
    if (tx.type === 'PEMAKAIAN_BAHAN') add('WIP Produksi', 'Persediaan Bahan', tx.amount, tx.description);
    if (tx.type === 'UPAH_BORONGAN') add('WIP Produksi', cashOrDue, tx.amount, tx.description);
    if (tx.type === 'QC_SELESAI') add('Persediaan Barang Jadi', 'WIP Produksi', tx.amount, tx.description);
    if (tx.type === 'PENJUALAN') {
      add(cashOrDue, 'Omzet Penjualan', tx.amount, tx.description);
      add('HPP Terjual', 'Persediaan Barang Jadi', tx.cogs, tx.description);
    }
  }
  return rows;
}
export function validateDecemberImport(rows, state) {
  const known = new Set(state.transactions.map(tx => tx.id));
  const candidates = [], skipped = [], errors = [], duplicateIds = [];
  for (const [index, row] of rows.entries()) {
    const dateText = String(row.date ?? row.tanggal ?? row.Tanggal ?? '');
    const month = dateText.match(/^(\d{4})[-/](\d{1,2})/);
    if (month?.[1] === '2026' && month?.[2] === '11') { skipped.push({ row, reason: 'Data dummy November 2026 dilewati.' }); continue; }
    if (month?.[1] !== '2026' || month?.[2] !== '12') { skipped.push({ row, reason: 'Bukan periode Desember 2026.' }); continue; }
    const id = String(row.id ?? row.ID ?? row.Id ?? '').trim();
    if (!id) { errors.push({ index, reason: 'ID kosong.' }); continue; }
    if (!isUuidV4(id)) { errors.push({ index, id, reason: 'ID transaksi harus berupa UUID v4.' }); continue; }
    if (known.has(id)) { duplicateIds.push(id); errors.push({ index, id, reason: 'ID duplikat, sudah ada di data lokal atau file.' }); continue; }
    known.add(id);
    const amount = Number(row.amount ?? row.nominal ?? row.Nominal);
    if (!Number.isSafeInteger(amount) || amount < 0) { errors.push({ index, id, reason: 'Nominal bukan integer Rupiah.' }); continue; }
    const type = String(row.type ?? row.jenis ?? '').trim().toUpperCase();
    if (!['PEMBELIAN_BAHAN', 'PEMAKAIAN_BAHAN', 'UPAH_BORONGAN', 'QC_SELESAI', 'PENJUALAN'].includes(type)) { errors.push({ index, id, reason: 'Jenis transaksi tidak valid.' }); continue; }
    if (['PEMBELIAN_BAHAN', 'PEMAKAIAN_BAHAN', 'QC_SELESAI'].includes(type) && (!row.material && type !== 'QC_SELESAI' || !Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) <= 0)) { errors.push({ index, id, reason: 'Nama bahan dan jumlah unit integer wajib diisi.' }); continue; }
    const cogs = Number(row.cogs ?? row.hpp ?? 0);
    if (type === 'PENJUALAN' && (!Number.isSafeInteger(cogs) || cogs < 0)) { errors.push({ index, id, reason: 'HPP Terjual harus berupa integer Rupiah.' }); continue; }
    let date;
    try { date = new Date(dateText).toISOString(); } catch { errors.push({ index, id, reason: 'Tanggal tidak valid.' }); continue; }
    candidates.push({ ...row, id, type, amount, cogs, date, quantity: row.quantity === '' || row.quantity === undefined ? undefined : Number(row.quantity), material: row.material ? String(row.material).trim() : undefined });
  }
  return { candidates, skipped, errors, duplicateIds, canImport: candidates.length > 0 && errors.length === 0 };
}
export function importCandidates(state, candidates) {
  const ids = new Set(state.transactions.map(tx => tx.id));
  if (candidates.some(row => ids.has(row.id))) throw new Error('ID duplikat terdeteksi. Tidak ada data yang diimpor.');
  const staged = { ...state, transactions: [...state.transactions], auditLog: [...state.auditLog] };
  for (const row of candidates) addTransaction(staged, { ...row, type: row.type, id: row.id, date: row.date, amount: assertMoney(row.amount), status: row.status === 'LUNAS' ? 'LUNAS' : 'BELUM LUNAS', description: String(row.description ?? row.keterangan ?? 'Impor Desember 2026') });
  state.transactions = staged.transactions;
  state.auditLog = staged.auditLog;
  addAudit(state, 'IMPOR_DESEMBER_2026', null, { count: candidates.length });
  return candidates.length;
}
export function replaceFromBackup(current, backup) {
  if (backup?.format !== 'saputra-grup-backup-v1' || backup?.data?.version !== 1 || !Array.isArray(backup.data.transactions) || !Array.isArray(backup.data.auditLog)) throw new Error('Format backup tidak valid atau versi tidak didukung.');
  const ids = new Set();
  for (const tx of backup.data.transactions) {
    if (!isUuidV4(tx.id) || ids.has(tx.id)) throw new Error('Backup memiliki ID bukan UUID v4, kosong, atau duplikat.');
    ids.add(tx.id);
    assertMoney(tx.amount);
    if (tx.type === 'PENJUALAN') assertMoney(tx.cogs);
    if (!/^\d{4}-\d\d-\d\dT/.test(tx.date)) throw new Error('Backup memiliki tanggal bukan ISO 8601.');
  }
  backup.data.auditLog.unshift({ id: uuid(), action: 'PULIHKAN_BACKUP', transactionId: null, at: now(), details: { previousTransactionCount: current.transactions.length } });
  return backup.data;
}

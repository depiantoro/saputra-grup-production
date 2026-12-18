import { describe, expect, it } from 'vitest';
import { addTransaction, getCashBalance, getWipBalance, getFinishedBalance, getMaterialQty, getJournal, voidTransaction, setPaid, validateDecemberImport, importCandidates, replaceFromBackup } from './db.js';
const empty = () => ({ version: 1, transactions: [], auditLog: [], updatedAt: new Date().toISOString() });
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const day = '2026-12-10T10:00:00.000Z';
const post = (state, n, data) => addTransaction(state, { id:id(n), date:day, ...data });

describe('aturan akuntansi offline Saputra', () => {
  it('hanya transaksi LUNAS yang memengaruhi kas; pelunasan mengubah kas dan menulis audit', () => {
    const s=empty();
    post(s,1,{type:'PEMBELIAN_BAHAN',material:'Kain',quantity:4,amount:40000,status:'BELUM LUNAS'});
    expect(getCashBalance(s)).toBe(0);
    setPaid(s,id(1));
    expect(getCashBalance(s)).toBe(-40000);
    expect(s.auditLog.map(x=>x.action)).toContain('UBAH_STATUS_LUNAS');
  });
  it('pembelian masuk persediaan bahan, pemakaian/upah ke WIP, QC ke barang jadi, penjualan omzet dan HPP bersamaan', () => {
    const s=empty();
    post(s,1,{type:'PEMBELIAN_BAHAN',material:'Kain',quantity:10,amount:100000,status:'BELUM LUNAS'});
    expect(getMaterialQty(s,'Kain')).toBe(10);
    post(s,2,{type:'PEMAKAIAN_BAHAN',material:'Kain',quantity:4,amount:40000,status:'BELUM LUNAS'});
    post(s,3,{type:'UPAH_BORONGAN',amount:20000,status:'BELUM LUNAS'});
    expect(getWipBalance(s)).toBe(60000);
    post(s,4,{type:'QC_SELESAI',description:'Produk A',quantity:2,amount:60000,status:'BELUM LUNAS'});
    expect(getWipBalance(s)).toBe(0);
    expect(getFinishedBalance(s)).toBe(60000);
    post(s,5,{type:'PENJUALAN',amount:90000,cogs:50000,status:'LUNAS'});
    expect(getFinishedBalance(s)).toBe(10000);
    expect(getCashBalance(s)).toBe(90000);
    const journal=getJournal(s).filter(j=>j.transactionId===id(5));
    expect(journal.map(j=>[j.debit,j.credit,j.amount])).toEqual([['Kas','Omzet Penjualan',90000],['HPP Terjual','Persediaan Barang Jadi',50000]]);
  });
  it('VOID tidak menghapus posting, membalik saldo, serta mencatat status sebelumnya dalam audit', () => {
    const s=empty();post(s,1,{type:'PENJUALAN',amount:120000,cogs:0,status:'LUNAS'});
    voidTransaction(s,id(1),'Salah input');
    expect(s.transactions).toHaveLength(1);expect(s.transactions[0].status).toBe('VOID');expect(getCashBalance(s)).toBe(0);
    expect(s.auditLog[0].action).toBe('VOID_PEMBALIKAN');expect(s.auditLog[0].details.previousStatus).toBe('LUNAS');
  });
  it('menolak nominal uang pecahan dan ID non-UUID v4', () => {
    const s=empty();expect(()=>post(s,1,{type:'PENJUALAN',amount:1.5,cogs:0})).toThrow(/integer Rupiah/);
    expect(()=>addTransaction(s,{id:'id-lama',date:day,type:'PENJUALAN',amount:10,cogs:0})).toThrow(/UUID v4/);
  });
  it('migrasi selalu melewati November, mempratinjau Desember, dan menolak duplikat tanpa impor sebagian', () => {
    const s=empty();
    const rows=[{id:id(1),date:'2026-11-05T00:00:00.000Z',type:'PENJUALAN',amount:10,cogs:0},{id:id(2),date:'2026-12-05T00:00:00.000Z',type:'PENJUALAN',amount:200,cogs:0},{id:id(2),date:'2026-12-06T00:00:00.000Z',type:'PENJUALAN',amount:300,cogs:0}];
    const preview=validateDecemberImport(rows,s);expect(preview.skipped).toHaveLength(1);expect(preview.canImport).toBe(false);expect(preview.errors[0].reason).toMatch(/duplikat/);expect(s.transactions).toHaveLength(0);
    const good=validateDecemberImport(rows.slice(0,2),s);expect(good.canImport).toBe(true);importCandidates(s,good.candidates);expect(s.transactions).toHaveLength(1);expect(s.transactions[0].id).toBe(id(2));
  });
  it('memvalidasi struktur backup dan UUID v4', () => {
    const backup={format:'saputra-grup-backup-v1',data:{version:1,transactions:[{id:id(1),date:day,amount:0,type:'PENJUALAN',cogs:0}],auditLog:[]}};
    expect(replaceFromBackup(empty(),backup).transactions).toHaveLength(1);
    expect(()=>replaceFromBackup(empty(),{...backup,data:{...backup.data,transactions:[{...backup.data.transactions[0],id:'bukan-id'}]}})).toThrow(/UUID v4/);
  });
});

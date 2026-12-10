'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ArrowRightLeft, Plus, Filter, AlertCircle, CheckCircle2, Loader2, X, RefreshCw, Trash2, Calendar, Printer } from 'lucide-react';
import Pagination from '@/components/Pagination';
import SearchableSelect from '@/components/SearchableSelect';
import { useToast } from '@/components/ToastContext';
import LockedFeatureModal from '@/components/demo/LockedFeatureModal';
import { useDemoStore } from '@/lib/use-demo-store';
import {
  getMutationsEnriched,
  getMaterialsWithStock,
  getHousesWithTotals,
  getHouseMaterials,
  recordMutation,
  deleteMutation,
  canAdd,
  canDeleteRow,
} from '@/lib/demo-store';

export default function MutationsPage() {
  const { showToast } = useToast();
  const { state, loading, update } = useDemoStore();
  const [filterMaterial, setFilterMaterial] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [printedAt, setPrintedAt] = useState('');

  const handlePrint = () => {
    setPrintedAt(new Date().toLocaleString('id-ID'));
    // Beri waktu render sebelum dialog print dibuka agar header tercetak.
    setTimeout(() => window.print(), 0);
  };

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState({ show: false, mut: null, loading: false });
  const [formData, setFormData] = useState({
    type: 'Keluar-Rumah',
    source_house_id: '',
    destination_house_id: '',
    mutation_date: new Date().toISOString().split('T')[0]
  });
  const [formItems, setFormItems] = useState([
    { material_id: '', quantity: '', difference: '' }
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  // Locked Feature Modal State
  const [locked, setLocked] = useState(null);

  const materials = state ? getMaterialsWithStock(state) : [];
  const houses = state ? getHousesWithTotals(state) : [];
  const mutations = state ? getMutationsEnriched(state, { materialId: filterMaterial || null }) : [];
  const canAddMutation = state ? canAdd(state, 'mutations') : false;

  // Stok unit asal untuk validasi mutasi keluar/retur/pindah (dihitung dari store).
  const isOutward = formData.type === 'Retur-Gudang' || formData.type === 'Pindah-Rumah';
  const houseStock = (state && isOutward && formData.source_house_id)
    ? getHouseMaterials(state, formData.source_house_id)
    : [];

  // Parameter URL dari halaman lain (?action=new / ?action=out&house_id=..&type=..).
  // Inisialisasi satu kali setelah store siap: membaca query URL hanya bisa
  // dilakukan setelah mount (server tidak punya window/location), jadi tidak
  // bisa diturunkan saat render tanpa hydration mismatch.
  const urlInitRef = useRef(false);
  useEffect(() => {
    if (loading || !state || urlInitRef.current) return;
    urlInitRef.current = true;
    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const actionOut = params.get('action') === 'out';
      const urlHouseId = params.get('house_id');
      const urlTargetType = params.get('type');
      const shouldOpenModal = params.get('action') === 'new' || actionOut;
      if (urlHouseId || urlTargetType || shouldOpenModal) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFormData((prev) => ({
          ...prev,
          destination_house_id: urlHouseId ? Number(urlHouseId) : (prev.destination_house_id || (houses.length > 0 ? houses[0].id : '')),
          source_house_id: actionOut && urlHouseId ? Number(urlHouseId) : (prev.source_house_id || (houses.length > 0 ? houses[0].id : '')),
          type: urlTargetType || (actionOut ? 'Retur-Gudang' : prev.type),
        }));
        if (shouldOpenModal) setShowModal(true);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [loading, state]); // eslint-disable-line react-hooks/exhaustive-deps

  // Default material baris pertama saat data siap (satu kali).
  const defaultItemRef = useRef(false);
  useEffect(() => {
    if (loading || !state || defaultItemRef.current) return;
    if (materials.length > 0) {
      defaultItemRef.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormItems((prev) => prev[0].material_id ? prev : [{ ...prev[0], material_id: materials[0].id }]);
    }
  }, [loading, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const openAddModal = () => {
    if (!canAddMutation) {
      setLocked({
        featureTitle: 'Catat Mutasi Lapangan',
        description: 'Batas catat mutasi di demo ini adalah 5 per sesi. Tutup browser untuk kembali ke data awal, atau minta akses penuh untuk memakai aplikasi aslinya.',
      });
      return;
    }
    setModalError(null);
    setShowModal(true);
  };

  const handleAddItem = () => {
    const firstMat = materials.length > 0 ? materials[0].id : '';
    setFormItems([...formItems, { material_id: firstMat, quantity: '', difference: '' }]);
  };

  const handleRemoveItem = (idx) => {
    if (formItems.length > 1) {
      setFormItems(formItems.filter((_, i) => i !== idx));
    }
  };

  const handleItemChange = (idx, field, value) => {
    const updated = [...formItems];
    updated[idx][field] = value;
    setFormItems(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.type || !formData.mutation_date) {
      setModalError('Tipe Mutasi dan Tanggal wajib diisi');
      return;
    }
    const hasEmptyItem = formItems.some(i => !i.material_id || (!i.quantity && formData.type !== 'Opname-Penyesuaian'));
    if (hasEmptyItem) {
      setModalError('Semua baris material harus memiliki material dan jumlah yang valid');
      return;
    }

    setSubmitting(true);
    setModalError(null);

    const payload = {
      type: formData.type,
      mutation_date: formData.mutation_date,
      source_house_id: formData.source_house_id ? Number(formData.source_house_id) : '',
      destination_house_id: formData.destination_house_id ? Number(formData.destination_house_id) : '',
      items: formItems.map(i => {
        if (formData.type === 'Opname-Penyesuaian') {
          return { ...i, material_id: Number(i.material_id), difference: Number(i.difference), quantity: Math.abs(Number(i.difference)) };
        }
        return { ...i, material_id: Number(i.material_id), quantity: Number(i.quantity) };
      })
    };

    // Validasi stok siap pakai di sisi klien (store juga memvalidasi ulang).
    if (isOutward) {
      for (const item of payload.items) {
        const selectedStock = houseStock.find(s => String(s.material_id) === String(item.material_id));
        if (!selectedStock || item.quantity > Number(selectedStock.stock_quantity)) {
          setModalError('Kuantitas mutasi melebihi stok siap pakai untuk salah satu material.');
          setSubmitting(false);
          return;
        }
      }
    }

    const err = update((s) => recordMutation(s, payload));
    setSubmitting(false);
    if (err) {
      setModalError(err);
      showToast(err, 'error');
    } else {
      setShowModal(false);
      setFormData({
        type: 'Keluar-Rumah',
        source_house_id: houses.length > 0 ? houses[0].id : '',
        destination_house_id: houses.length > 0 ? houses[0].id : '',
        mutation_date: new Date().toISOString().split('T')[0]
      });
      setFormItems([{ material_id: materials.length > 0 ? materials[0].id : '', quantity: '', difference: '' }]);
      showToast('Mutasi berhasil disimpan', 'success');
    }
  };

  const confirmDelete = (mut) => {
    if (!canDeleteRow(mut)) {
      setLocked({
        featureTitle: 'Batalkan Mutasi',
        description: `Mutasi "${mut.material_name}" adalah data awal demo dan tidak bisa dibatalkan. Anda hanya bisa membatalkan mutasi yang Anda catat sendiri di sesi ini.`,
      });
      return;
    }
    setDeleteConfirm({ show: true, mut, loading: false });
  };

  const executeDeleteMutation = () => {
    const mut = deleteConfirm.mut;
    if (!mut) return;
    setDeleteConfirm(prev => ({ ...prev, loading: true }));
    const err = update((s) => deleteMutation(s, mut.id));
    if (err) {
      showToast('Gagal membatalkan: ' + err, 'error');
      setDeleteConfirm(prev => ({ ...prev, loading: false }));
    } else {
      showToast('Mutasi berhasil dibatalkan (stok tidak dikembalikan di demo ini)', 'success');
      setDeleteConfirm({ show: false, mut: null, loading: false });
    }
  };

  const formatRupiah = (number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(number || 0);
  };

  const getLocalDateString = (dateInput) => {
    if (!dateInput) return '';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return typeof dateInput === 'string' ? dateInput.split('T')[0] : '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const filteredMutations = mutations.filter(mut => {
    if (!mut.mutation_date) return true;
    const mutDate = getLocalDateString(mut.mutation_date);
    const matchStart = filterStartDate ? mutDate >= filterStartDate : true;
    const matchEnd = filterEndDate ? mutDate <= filterEndDate : true;
    return matchStart && matchEnd;
  });

  const paginatedMutations = filteredMutations.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalFilteredCost = filteredMutations.reduce((sum, mut) => sum + (Number(mut.quantity) * Number(mut.price_unit || 0)), 0);

  const setTodayFilter = () => {
    const today = getLocalDateString(new Date());
    setFilterStartDate(today);
    setFilterEndDate(today);
    setCurrentPage(1);
  };

  const setAllDateFilter = () => {
    setFilterStartDate('');
    setFilterEndDate('');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Print-Only Header */}
      <div className="hidden print:block mb-6 border-b-2 border-slate-900 pb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">CCMS ESTATE DEVELOPER</h1>
            <p className="text-xs text-slate-600 font-medium">Sistem Kontrol HPP & Manajemen Inventaris Konstruksi</p>
          </div>
          <div className="text-right">
            <h2 className="text-lg font-bold text-slate-800">LAPORAN MUTASI MATERIAL LAPANGAN</h2>
            <p className="text-xs text-slate-600">
              Periode: {filterStartDate ? new Date(filterStartDate).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Awal'} s/d {filterEndDate ? new Date(filterEndDate).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Sekarang'}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Dicetak pada: {printedAt}</p>
          </div>
        </div>
      </div>

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 card-shadow print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <ArrowRightLeft className="w-6 h-6 text-blue-600" />
            <span>Mutasi Material & Logika FIFO</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Kelola pengeluaran barang dari gudang ke unit rumah, retur sisa, transfer antar blok, atau koreksi opname.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition-all active:scale-95"
          >
            <Printer className="w-4 h-4 text-emerald-400" />
            <span>Cetak Laporan PDF</span>
          </button>
          <button
            onClick={openAddModal}
            className="px-4 py-2.5 bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-2 transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Mutasi Lapangan</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-slate-100/70 p-4 rounded-2xl border border-slate-200/60 print:hidden">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500 shrink-0" />
            <select
              value={filterMaterial}
              onChange={(e) => { setFilterMaterial(e.target.value); setCurrentPage(1); }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-56"
            >
              <option value="">Semua Material ({materials.length})</option>
              {materials.map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.code})</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-300">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-[11px] font-bold text-slate-500 uppercase">Dari:</span>
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => { setFilterStartDate(e.target.value); setCurrentPage(1); }}
              className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none"
            />
            <span className="text-[11px] font-bold text-slate-500 uppercase ml-1">s/d:</span>
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => { setFilterEndDate(e.target.value); setCurrentPage(1); }}
              className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={setTodayFilter}
              className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200"
            >
              Hari Ini
            </button>
            <button
              onClick={setAllDateFilter}
              className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold"
            >
              Semua Periode
            </button>
          </div>
        </div>

        <button onClick={() => showToast('Data demo sudah terbaru', 'success')} className="p-2 bg-white rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-600 text-xs font-bold flex items-center gap-1.5 shrink-0 self-end lg:self-auto">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Log</span>
        </button>
      </div>

      {/* Mutations Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 card-shadow overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <p className="text-sm text-slate-600 font-medium">Memuat log mutasi & harga FIFO...</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-6">Tanggal</th>
                    <th className="py-3.5 px-6">Tipe Mutasi</th>
                    <th className="py-3.5 px-6">Material</th>
                    <th className="py-3.5 px-6">Jumlah</th>
                    <th className="py-3.5 px-6">Asal &rarr; Tujuan</th>
                    <th className="py-3.5 px-6 text-right">Harga Satuan (FIFO)</th>
                    <th className="py-3.5 px-6 text-right">Total Alokasi Biaya</th>
                    <th className="py-3.5 px-6 text-center print:hidden">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginatedMutations.length > 0 ? (
                    paginatedMutations.map((mut) => {
                      let badgeStyle = 'bg-blue-100 text-blue-800';
                      let routeText = '-';

                      if (mut.type === 'Keluar-Rumah') {
                        badgeStyle = 'bg-blue-100 text-blue-800 font-semibold';
                        routeText = `Gudang → Blok ${mut.destination_house_block}`;
                      } else if (mut.type === 'Retur-Gudang') {
                        badgeStyle = 'bg-amber-100 text-amber-800 font-semibold';
                        routeText = `Blok ${mut.source_house_block} → Gudang`;
                      } else if (mut.type === 'Pindah-Rumah') {
                        badgeStyle = 'bg-indigo-100 text-indigo-800 font-semibold';
                        routeText = `Blok ${mut.source_house_block} → Blok ${mut.destination_house_block}`;
                      } else if (mut.type === 'Opname-Penyesuaian') {
                        badgeStyle = 'bg-slate-200 text-slate-800 font-semibold';
                        routeText = 'Koreksi Stok Fisik Gudang';
                      } else if (mut.type === 'Beli-Gudang') {
                        badgeStyle = 'bg-emerald-100 text-emerald-800 font-semibold';
                        routeText = 'Supplier → Gudang Utama';
                      } else if (mut.type === 'Beli-Rumah') {
                        badgeStyle = 'bg-purple-100 text-purple-800 font-semibold';
                        routeText = `Supplier → Bypass Blok ${mut.destination_house_block}`;
                      }

                      const totalCost = Number(mut.quantity) * Number(mut.price_unit || 0);

                      return (
                        <tr key={mut.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-6 font-medium text-slate-600 text-xs whitespace-nowrap">
                            {new Date(mut.mutation_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </td>
                          <td className="py-3.5 px-6 whitespace-nowrap">
                            <span className={`px-2.5 py-1 rounded-lg text-xs ${badgeStyle}`}>
                              {mut.type}
                            </span>
                          </td>
                          <td className="py-3.5 px-6 font-bold text-slate-900 whitespace-nowrap">
                            {mut.material_name} <span className="text-slate-400 font-normal text-xs">({mut.material_code})</span>
                          </td>
                          <td className="py-3.5 px-6 font-bold text-slate-800 whitespace-nowrap">
                            {Number(mut.quantity).toLocaleString('id-ID')} {mut.unit}
                          </td>
                          <td className="py-3.5 px-6 font-medium text-slate-600 text-xs whitespace-nowrap">
                            {routeText}
                          </td>
                          <td className="py-3.5 px-6 text-right font-medium text-slate-600 whitespace-nowrap">
                            {formatRupiah(mut.price_unit)}
                          </td>
                          <td className="py-3.5 px-6 text-right font-extrabold text-slate-900 whitespace-nowrap">
                            {formatRupiah(totalCost)}
                          </td>
                          <td className="py-3.5 px-6 text-center whitespace-nowrap print:hidden">
                            <button
                              onClick={() => confirmDelete(mut)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition"
                              title="Batalkan Mutasi"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                        Belum ada transaksi mutasi material pada rentang tanggal/filter terpilih.
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredMutations.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                    <tr>
                      <td colSpan={6} className="py-4 px-6 font-black text-right text-slate-700 uppercase tracking-wider text-xs">
                        Total Rekap Biaya Mutasi:
                      </td>
                      <td className="py-4 px-6 text-right font-black text-blue-700 text-base">
                        {formatRupiah(totalFilteredCost)}
                      </td>
                      <td className="print:hidden"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <Pagination
              currentPage={currentPage}
              totalItems={filteredMutations.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(newSize) => { setItemsPerPage(newSize); setCurrentPage(1); }}
            />
          </>
        )}
      </div>

      {/* Modal Catat Mutasi Lapangan */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn print:hidden">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full p-6 shadow-2xl relative max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-blue-600" />
                <span>Pencatatan Mutasi Material Lapangan</span>
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {modalError && <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-medium">{modalError}</div>}

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Catatan demo:</strong> harga mutasi memakai harga acuan material, bukan perhitungan FIFO per lot pembelian seperti di aplikasi asli.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tipe Mutasi <span className="text-red-500">*</span></label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Keluar-Rumah">Keluar ke Rumah (FIFO)</option>
                    <option value="Retur-Gudang">Retur dari Rumah ke Gudang</option>
                    <option value="Pindah-Rumah">Pindah Antar Rumah</option>

                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tanggal Mutasi <span className="text-red-500">*</span></label>
                  <input
                    type="date"
                    value={formData.mutation_date}
                    onChange={(e) => setFormData({ ...formData, mutation_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              {/* Material Items List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 uppercase">
                    Daftar Material
                    <span className="text-red-500"> *</span>
                  </label>
                  <button type="button" onClick={handleAddItem} className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold transition flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Tambah Baris
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto pr-2 space-y-3">
                  {formItems.map((item, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 relative group">
                      <div className="flex-1">
                        <SearchableSelect
                          value={item.material_id}
                          onChange={(val) => handleItemChange(idx, 'material_id', val)}
                          options={(formData.type === 'Retur-Gudang' || formData.type === 'Pindah-Rumah') ?
                            houseStock.filter(m => Number(m.stock_quantity) > 0).map(m => ({
                              value: m.material_id,
                              label: `${m.material_name} (${m.material_code})`,
                              sublabel: `Satuan: ${m.unit} | Stok Siap Pakai: ${Number(m.stock_quantity).toLocaleString('id-ID')}`
                            }))
                            : materials.map(m => ({
                              value: m.id,
                              label: `${m.name} (${m.code})`,
                              sublabel: `Satuan: ${m.unit} | Stok Gudang: ${Number(m.current_stock).toLocaleString('id-ID')}`
                            }))
                          }
                          placeholder="-- Ketik / Pilih Material --"
                          required
                        />
                      </div>
                      <div className="w-full sm:w-40 flex-shrink-0">
                        {formData.type === 'Opname-Penyesuaian' ? (
                          <input
                            type="number"
                            placeholder="Cth: -5 atau 2"
                            value={item.difference}
                            onChange={(e) => handleItemChange(idx, 'difference', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:ring-2 focus:ring-blue-500"
                            required
                          />
                        ) : (
                          <input
                            type="number"
                            placeholder="Jumlah"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:ring-2 focus:ring-blue-500"
                            required
                            min="0.01"
                            step="any"
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-end">
                        {formItems.length > 1 ? (
                          <button type="button" onClick={() => handleRemoveItem(idx)} className="p-2 text-red-500 hover:bg-red-100 rounded-lg transition" title="Hapus baris">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <div className="w-8"></div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conditional House Selectors */}
              {formData.type === 'Keluar-Rumah' && (
                <div>
                  <label className="block text-xs font-bold text-blue-700 uppercase mb-1">Unit Rumah Tujuan (Dikenai Alokasi Biaya FIFO) <span className="text-red-500">*</span></label>
                  <SearchableSelect
                    value={formData.destination_house_id}
                    onChange={(val) => setFormData({ ...formData, destination_house_id: val })}
                    options={houses
                      .filter(h => h.status !== 'Selesai' && h.status !== 'Serah Terima')
                      .map(h => ({
                        value: h.id,
                        label: `Blok ${h.block_number} (${h.type})`,
                        sublabel: h.project_name
                      }))}
                    placeholder="-- Ketik / Pilih Blok Rumah Tujuan --"
                    required
                  />
                </div>
              )}

              {formData.type === 'Retur-Gudang' && (
                <div>
                  <label className="block text-xs font-bold text-amber-800 uppercase mb-1">Unit Rumah Asal (Pengurang Biaya Aktual) <span className="text-red-500">*</span></label>
                  <SearchableSelect
                    value={formData.source_house_id}
                    onChange={(val) => setFormData({ ...formData, source_house_id: val })}
                    options={houses
                      .filter(h => h.status !== 'Selesai' && h.status !== 'Serah Terima')
                      .map(h => ({
                        value: h.id,
                        label: `Blok ${h.block_number} (${h.type})`,
                        sublabel: h.project_name
                      }))}
                    placeholder="-- Ketik / Pilih Blok Rumah Asal --"
                    required
                  />
                </div>
              )}

              {formData.type === 'Pindah-Rumah' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Dari Blok Asal <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      value={formData.source_house_id}
                      onChange={(val) => setFormData({ ...formData, source_house_id: val })}
                      options={houses
                        .filter(h => h.status !== 'Selesai' && h.status !== 'Serah Terima')
                        .map(h => ({
                          value: h.id,
                          label: `Blok ${h.block_number}`,
                          sublabel: `${h.type} | ${h.project_name}`
                        }))}
                      placeholder="-- Pilih Asal --"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Ke Blok Tujuan <span className="text-red-500">*</span></label>
                    <SearchableSelect
                      value={formData.destination_house_id}
                      onChange={(val) => setFormData({ ...formData, destination_house_id: val })}
                      options={houses
                        .filter(h => h.status !== 'Selesai' && h.status !== 'Serah Terima')
                        .map(h => ({
                          value: h.id,
                          label: `Blok ${h.block_number}`,
                          sublabel: `${h.type} | ${h.project_name}`
                        }))}
                      placeholder="-- Pilih Tujuan --"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition flex items-center gap-2 shadow-md shadow-blue-500/20"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Menyimpan...' : 'Simpan Mutasi'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm.show && deleteConfirm.mut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn print:hidden">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl relative">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-lg mb-2">Batalkan Mutasi?</h3>
              <p className="text-sm text-slate-500 mb-6">
                Apakah Anda yakin ingin membatalkan transaksi mutasi <strong>{deleteConfirm.mut.material_name}</strong> sejumlah <strong>{deleteConfirm.mut.quantity} {deleteConfirm.mut.unit}</strong>?
                <br /><br />
                Di demo ini, stok material <strong>tidak</strong> dikembalikan/disesuaikan secara otomatis.
              </p>

              <div className="flex justify-center gap-3 w-full">
                <button
                  onClick={() => setDeleteConfirm({ show: false, mut: null, loading: false })}
                  disabled={deleteConfirm.loading}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  Batal
                </button>
                <button
                  onClick={executeDeleteMutation}
                  disabled={deleteConfirm.loading}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition flex items-center justify-center gap-2 shadow-md shadow-red-500/20"
                >
                  {deleteConfirm.loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>{deleteConfirm.loading ? 'Memproses...' : 'Ya, Batalkan'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Locked Feature Modal */}
      {locked && (
        <LockedFeatureModal
          featureTitle={locked.featureTitle}
          description={locked.description}
          onClose={() => setLocked(null)}
        />
      )}
    </div>
  );
}

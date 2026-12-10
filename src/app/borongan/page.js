'use client';

import React, { useState } from 'react';
import { Users2, Plus, Wallet, Loader2, X, HardHat } from 'lucide-react';
import Pagination from '@/components/Pagination';
import SearchableSelect from '@/components/SearchableSelect';
import { useToast } from '@/components/ToastContext';
import { useDemoStore } from '@/lib/use-demo-store';
import {
  addContract,
  addPayment,
  canAdd,
  getContractPaid,
  getHousesWithTotals,
} from '@/lib/demo-store';
import LockedFeatureModal from '@/components/demo/LockedFeatureModal';

export default function BoronganPage() {
  const { showToast } = useToast();
  const { state, loading, update } = useDemoStore();
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Data dari demo store (meniru SELECT api/borongan: join rumah +
  // kepala tukang + total terbayar).
  const houses = state ? getHousesWithTotals(state) : [];
  const kepalaTukangs = state ? state.kepala_tukang : [];
  const contracts = state
    ? [...state.borongan_contracts]
        .map((c) => {
          const house = state.houses.find((h) => h.id === c.house_id);
          const kt = state.kepala_tukang.find((k) => k.id === c.kepala_tukang_id);
          const totalPaid = getContractPaid(state, c.id);
          return {
            ...c,
            block_number: house ? house.block_number : '',
            house_type: house ? house.type : '',
            kepala_tukang_name: kt ? kt.name : '',
            kepala_tukang_phone: kt ? kt.phone : '',
            total_paid: totalPaid,
            remaining_balance: Number(c.contract_value) - totalPaid,
          };
        })
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    : [];

  // Modals
  const [showContractModal, setShowContractModal] = useState(false);

  const [contractForm, setContractForm] = useState({
    house_id: '',
    kepala_tukang_id: '',
    work_name: '',
    contract_value: ''
  });

  // Modal pembayaran termin
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentContract, setPaymentContract] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    payment_date: new Date().toISOString().slice(0, 10),
    amount: '',
    description: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  // Modal fitur terkunci (Model A)
  const [lockedFeature, setLockedFeature] = useState(null);

  const defaultContractForm = () => {
    const firstHouse = houses.find(
      (h) => h.status !== 'Selesai' && h.status !== 'Serah Terima',
    );
    return {
      house_id: firstHouse ? String(firstHouse.id) : '',
      kepala_tukang_id: kepalaTukangs.length > 0 ? String(kepalaTukangs[0].id) : '',
      work_name: '',
      contract_value: '',
    };
  };

  const openContractModal = () => {
    if (!state || !canAdd(state, 'contracts')) {
      setLockedFeature({
        title: 'Buat Kontrak Borongan',
        description:
          'Demo ini dibatasi maksimal 2 kontrak baru per sesi. Hubungi pemilik untuk akses penuh ke sistem Estate Developer (CCMS).',
      });
      return;
    }
    setModalError(null);
    setContractForm(defaultContractForm());
    setShowContractModal(true);
  };

  const handleCreateContract = (e) => {
    e.preventDefault();
    if (!contractForm.house_id || !contractForm.kepala_tukang_id || !contractForm.work_name || !contractForm.contract_value) {
      showToast('Unit Rumah, Kepala Tukang, Nama Pekerjaan, dan Nilai Kontrak wajib diisi', 'error');
      return;
    }

    setSubmitting(true);
    const err = update((s) =>
      addContract(s, {
        house_id: Number(contractForm.house_id),
        kepala_tukang_id: Number(contractForm.kepala_tukang_id),
        work_name: contractForm.work_name,
        contract_value: Number(contractForm.contract_value),
      }),
    );
    setSubmitting(false);
    if (err) {
      showToast(err, 'error');
      return;
    }
    setShowContractModal(false);
    showToast('Kontrak borongan berhasil dibuat', 'success');
    setContractForm(defaultContractForm());
  };

  const openPaymentModal = (contract) => {
    setPaymentContract(contract);
    setPaymentForm({
      payment_date: new Date().toISOString().slice(0, 10),
      amount: '',
      description: '',
    });
    setModalError(null);
    setShowPaymentModal(true);
  };

  const handleCreatePayment = (e) => {
    e.preventDefault();
    if (!paymentContract || !paymentForm.payment_date || !paymentForm.amount || Number(paymentForm.amount) <= 0) {
      showToast('Tanggal Bayar dan Jumlah Bayar (positif) wajib diisi', 'error');
      return;
    }

    setSubmitting(true);
    const err = update((s) =>
      addPayment(s, {
        contract_id: paymentContract.id,
        payment_date: paymentForm.payment_date,
        amount: Number(paymentForm.amount),
        description: paymentForm.description || 'Pembayaran Termin',
      }),
    );
    setSubmitting(false);
    if (err) {
      showToast(err, 'error');
      return;
    }
    setShowPaymentModal(false);
    showToast('Pembayaran upah borongan berhasil dicatat', 'success');
    setPaymentContract(null);
  };

  const formatRupiah = (number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(number || 0);
  };

  const paginatedContracts = contracts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 card-shadow">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <Users2 className="w-6 h-6 text-purple-600" />
            <span>Manajemen Kontrak & Upah Borongan</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Kelola kesepakatan upah borongan dengan Kepala Tukang/Mandor. Kontrak dicatat secara lunas.
          </p>
        </div>
        <button
          onClick={openContractModal}
          className="px-4 py-2.5 bg-linear-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-500/20 flex items-center gap-2 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Kontrak Borongan</span>
        </button>
      </div>

      {/* Contracts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 card-shadow overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
            <p className="text-sm text-slate-600 font-medium">Memuat kontrak borongan & histori termin...</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-6">Pekerjaan Borongan</th>
                    <th className="py-3.5 px-6">Unit Rumah</th>
                    <th className="py-3.5 px-6">Kepala Tukang</th>
                    <th className="py-3.5 px-6 text-right">Nilai Kontrak</th>
                    <th className="py-3.5 px-6 text-right">Terbayar</th>
                    <th className="py-3.5 px-6 text-right">Sisa</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {paginatedContracts.length > 0 ? (
                    paginatedContracts.map((c) => {
                      const rem = Number(c.contract_value) - Number(c.total_paid);
                      const isPaidOff = rem <= 0;
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-4 px-6 font-bold text-slate-900">
                            {c.work_name}
                          </td>
                          <td className="py-4 px-6 font-semibold text-blue-700">
                            Blok {c.block_number} <span className="text-slate-400 font-normal text-xs">({c.house_type})</span>
                          </td>
                          <td className="py-4 px-6 font-medium text-slate-700">
                            <div className="flex items-center gap-2">
                              <HardHat className="w-4 h-4 text-purple-500 shrink-0" />
                              <span>{c.kepala_tukang_name}</span>
                            </div>
                            {c.kepala_tukang_phone && <span className="text-slate-400 text-xs block">{c.kepala_tukang_phone}</span>}
                          </td>
                          <td className="py-4 px-6 text-right font-bold text-slate-800">
                            {formatRupiah(c.contract_value)}
                          </td>
                          <td className="py-4 px-6 text-right font-bold text-emerald-700">
                            {formatRupiah(c.total_paid)}
                          </td>
                          <td className="py-4 px-6 text-right font-bold text-amber-700">
                            {formatRupiah(rem)}
                          </td>
                          <td className="py-4 px-6 text-center">
                            {isPaidOff ? (
                              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-bold border border-emerald-200 whitespace-nowrap">
                                Lunas / Selesai
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 bg-amber-100 text-amber-700 rounded-lg text-xs font-bold border border-amber-200 whitespace-nowrap">
                                Aktif
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-center">
                            <button
                              onClick={() => openPaymentModal(c)}
                              className="px-3 py-1.5 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap"
                              title="Tambah Pembayaran Termin"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Bayar Termin</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                        Belum ada kontrak borongan yang tercatat.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={currentPage}
              totalItems={contracts.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(newSize) => { setItemsPerPage(newSize); setCurrentPage(1); }}
            />
          </>
        )}
      </div>

      {/* Modal Buat Kontrak Borongan */}
      {showContractModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Users2 className="w-5 h-5 text-purple-600" />
                <span>Buat Kontrak Borongan Baru</span>
              </h3>
              <button onClick={() => setShowContractModal(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateContract} className="mt-4 space-y-4">
              {modalError && <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-medium">{modalError}</div>}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Unit Rumah <span className="text-red-500">*</span></label>
                <SearchableSelect
                  value={contractForm.house_id}
                  onChange={(val) => setContractForm({ ...contractForm, house_id: val })}
                  options={houses
                    .filter(h => h.status !== 'Selesai' && h.status !== 'Serah Terima')
                    .map(h => ({
                      value: h.id,
                      label: `Blok ${h.block_number} (${h.type})`,
                      sublabel: h.project_name
                    }))}
                  placeholder="-- Ketik / Pilih Blok Rumah --"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Kepala Tukang / Mandor <span className="text-red-500">*</span></label>
                <SearchableSelect
                  value={contractForm.kepala_tukang_id}
                  onChange={(val) => setContractForm({ ...contractForm, kepala_tukang_id: val })}
                  options={kepalaTukangs.map(k => ({
                    value: k.id,
                    label: k.name,
                    sublabel: k.phone ? `No. HP: ${k.phone}` : 'Tanpa No. HP'
                  }))}
                  placeholder="-- Ketik / Pilih Kepala Tukang --"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Nama Pekerjaan <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Contoh: Pekerjaan Pondasi & Struktur Blok A-01"
                  value={contractForm.work_name}
                  onChange={(e) => setContractForm({ ...contractForm, work_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Nilai Kontrak (Rp) <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Contoh: 18.500.000"
                  value={contractForm.contract_value ? Number(contractForm.contract_value).toLocaleString('id-ID') : ''}
                  onChange={(e) => setContractForm({ ...contractForm, contract_value: e.target.value.replace(/\D/g, '') })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button type="button" onClick={() => setShowContractModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md">
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Kontrak</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Pembayaran Termin */}
      {showPaymentModal && paymentContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Wallet className="w-5 h-5 text-purple-600" />
                <span>Bayar Termin — Blok {paymentContract.block_number}</span>
              </h3>
              <button onClick={() => setShowPaymentModal(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex justify-between"><span>{paymentContract.work_name}</span><span className="font-bold text-slate-800">{formatRupiah(paymentContract.contract_value)}</span></div>
              <div className="flex justify-between"><span>Sudah Terbayar</span><span className="font-bold text-emerald-700">{formatRupiah(paymentContract.total_paid)}</span></div>
              <div className="flex justify-between"><span>Sisa</span><span className="font-bold text-amber-700">{formatRupiah(paymentContract.remaining_balance)}</span></div>
            </div>

            <form onSubmit={handleCreatePayment} className="mt-4 space-y-4">
              {modalError && <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-medium">{modalError}</div>}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tanggal Bayar <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  value={paymentForm.payment_date}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Jumlah Bayar (Rp) <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Contoh: 5.000.000"
                  value={paymentForm.amount ? Number(paymentForm.amount).toLocaleString('id-ID') : ''}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value.replace(/\D/g, '') })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Keterangan</label>
                <input
                  type="text"
                  placeholder="Contoh: Termin 3 (Progress 90%)"
                  value={paymentForm.description}
                  onChange={(e) => setPaymentForm({ ...paymentForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button type="button" onClick={() => setShowPaymentModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md">
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Pembayaran</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Fitur Terkunci */}
      {lockedFeature && (
        <LockedFeatureModal
          featureTitle={lockedFeature.title}
          description={lockedFeature.description}
          onClose={() => setLockedFeature(null)}
        />
      )}
    </div>
  );
}

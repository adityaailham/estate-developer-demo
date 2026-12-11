'use client';

import React, { useState } from 'react';
import { Truck, Plus, Phone, MapPin, Loader2, X, Edit, Trash2, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ToastContext';
import { useDemoStore } from '@/lib/use-demo-store';
import {
  addSupplier,
  updateSupplier,
  deleteSupplier,
  canAdd,
  canDeleteRow,
} from '@/lib/demo-store';
import LockedFeatureModal from '@/components/demo/LockedFeatureModal';

export default function SuppliersPage() {
  const { showToast } = useToast();
  const { state, loading, update } = useDemoStore();

  // Data dari demo store.
  const suppliers = state
    ? [...state.suppliers].sort((a, b) => a.name.localeCompare(b.name))
    : [];

  // Modal State (tambah & edit memakai form yang sama)
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [supplierToDelete, setSupplierToDelete] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', address: '' });
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  // Modal fitur terkunci (Model A)
  const [lockedFeature, setLockedFeature] = useState(null);

  const openAddModal = () => {
    if (!state || !canAdd(state, 'suppliers')) {
      setLockedFeature({
        title: 'Tambah Supplier',
        description:
          'Demo ini dibatasi maksimal 2 supplier baru per sesi. Hubungi pemilik untuk akses penuh ke sistem Estate Developer (CCMS).',
      });
      return;
    }
    setEditingSupplier(null);
    setFormData({ name: '', phone: '', address: '' });
    setModalError(null);
    setShowModal(true);
  };

  const openEditModal = (supplier) => {
    if (!canDeleteRow(supplier)) {
      setLockedFeature({
        title: 'Edit Supplier',
        description: `Supplier "${supplier.name}" adalah data awal demo dan tidak bisa diedit. Anda hanya bisa mengedit supplier yang Anda tambahkan sendiri di sesi ini.`,
      });
      return;
    }
    setEditingSupplier(supplier);
    setFormData({
      name: supplier.name || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
    });
    setModalError(null);
    setShowModal(true);
  };

  const confirmDeleteSupplier = (supplier) => {
    if (!canDeleteRow(supplier)) {
      setLockedFeature({
        title: 'Hapus Supplier',
        description: `Supplier "${supplier.name}" adalah data awal demo dan tidak bisa dihapus. Anda hanya bisa menghapus supplier yang Anda tambahkan sendiri di sesi ini.`,
      });
      return;
    }
    setSupplierToDelete(supplier);
    setShowDeleteModal(true);
  };

  const executeDeleteSupplier = () => {
    if (!supplierToDelete) return;
    setIsDeleting(true);
    const err = update((s) => deleteSupplier(s, supplierToDelete.id));
    setIsDeleting(false);
    if (err) {
      showToast('Gagal menghapus: ' + err, 'error');
    } else {
      showToast('Supplier berhasil dihapus', 'success');
      setShowDeleteModal(false);
    }
    setSupplierToDelete(null);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Nama supplier wajib diisi', 'error');
      return;
    }

    setSubmitting(true);
    const err = editingSupplier
      ? update((s) => updateSupplier(s, editingSupplier.id, formData))
      : update((s) => addSupplier(s, formData));
    setSubmitting(false);
    if (err) {
      showToast(err, 'error');
      return;
    }
    setShowModal(false);
    showToast(
      editingSupplier
        ? 'Data supplier berhasil diperbarui'
        : 'Supplier berhasil ditambahkan',
      'success',
    );
    setEditingSupplier(null);
    setFormData({ name: '', phone: '', address: '' });
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 card-shadow">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-blue-600" />
            <span>Master Supplier & Pemasok Material</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Daftar rekanan toko bangunan dan vendor penyuplai bahan konstruksi untuk proyek Anda.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="px-4 py-2.5 bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-2 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Supplier</span>
        </button>
      </div>

      {/* Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <p className="text-sm text-slate-600 font-medium">Memuat daftar supplier...</p>
          </div>
        ) : suppliers.length > 0 ? (
          suppliers.map((s) => (
            <div key={s.id} className="bg-white rounded-2xl border border-slate-200/80 card-shadow hover-lift p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-extrabold text-slate-900 text-lg tracking-tight truncate">{s.name}</h3>
                  <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Truck className="w-4 h-4" />
                  </span>
                </div>
                <div className="mt-4 space-y-2 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{s.phone || 'Tidak ada nomor telepon'}</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{s.address || 'Alamat belum diisi'}</span>
                  </p>
                </div>
              </div>
              <div className="mt-6 pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex justify-between items-center">
                <span>Mitra Terdaftar</span>
                <div className="flex items-center gap-1">
                  <span className="font-bold text-slate-700 mr-1">Aktif</span>
                  <button
                    onClick={() => openEditModal(s)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition"
                    title="Edit Supplier"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => confirmDeleteSupplier(s)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition"
                    title="Hapus Supplier"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full bg-white p-12 rounded-2xl border text-center space-y-3">
            <Truck className="w-10 h-10 text-blue-500 mx-auto" />
            <h3 className="font-bold text-slate-900 text-base">Belum Ada Supplier Terdaftar</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Tambahkan data supplier atau toko bangunan tempat Anda biasa melakukan pemesanan material.
            </p>
          </div>
        )}
      </div>

      {/* Modal Tambah Supplier */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Truck className="w-5 h-5 text-blue-600" />
                <span>{editingSupplier ? 'Edit Supplier' : 'Tambah Supplier Baru'}</span>
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {modalError && <div className="p-3 bg-red-50 text-red-700 rounded-xl text-xs font-medium">{modalError}</div>}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Nama Supplier / Toko <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Contoh: TB. Lancar Jaya"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">No. Telepon / WhatsApp</label>
                <input
                  type="text"
                  placeholder="Contoh: 08123456789"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Alamat Supplier</label>
                <textarea
                  rows="2"
                  placeholder="Contoh: Jl. Magelang KM 6, Yogyakarta"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Batal</button>
                <button type="submit" disabled={submitting} className="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md">
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingSupplier ? 'Simpan Perubahan' : 'Simpan Supplier'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Supplier */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl relative">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-slate-900 text-center mb-2">Hapus Supplier?</h3>
            <p className="text-sm text-slate-500 text-center mb-6">
              Apakah Anda yakin ingin menghapus supplier <strong>{supplierToDelete?.name}</strong>?
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition"
                disabled={isDeleting}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeDeleteSupplier}
                disabled={isDeleting}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold shadow-md shadow-red-500/20 transition flex items-center justify-center gap-2"
              >
                {isDeleting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Menghapus...</>
                ) : (
                  <><Trash2 className="w-4 h-4" /> Ya, Hapus</>
                )}
              </button>
            </div>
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

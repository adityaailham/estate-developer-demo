'use client';

import React, { useState } from 'react';
import { Boxes, Edit, X, RefreshCw, CheckCircle2, AlertTriangle, Loader2, Plus, Trash2 } from 'lucide-react';
import SearchableSelect from '@/components/SearchableSelect';
import { useDemoStore } from '@/lib/use-demo-store';
import {
  getHouse,
  getHouseMaterials,
  getHouseRab,
  getUsageLogs,
  getMutationsEnriched,
  recordUsage,
} from '@/lib/demo-store';

export default function MaterialOpname({ houseId, houseStatus, view = 'pemakaian', onSuccess }) {
  const { state, loading, update } = useDemoStore();

  // Data dari demo store (sessionStorage) — tidak ada lagi fetch ke endpoint API.
  // Stok lapangan: hanya material dengan stok > 0, seperti API asli.
  const siteStock = state
    ? getHouseMaterials(state, houseId)
        .filter((s) => Number(s.stock_quantity) > 0)
        .map((s) => ({
          id: s.id,
          material_id: s.material_id,
          name: s.material_name,
          code: s.material_code,
          unit: s.unit,
          stock_quantity: Number(s.stock_quantity),
        }))
    : [];
  // Log gabungan (pemakaian + mutasi), seperti API asli /materials.
  const logs = state
    ? [
        ...getUsageLogs(state, houseId).map((l) => ({
          id: l.id,
          material_id: l.material_id,
          material_name: l.material_name,
          unit: l.material_unit,
          log_type: 'Pemakaian',
          flow: 'OUT',
          quantity: Number(l.quantity_used),
          date: l.usage_date,
          description: `Dipakai untuk tahap: ${l.phase}`,
          phase: l.phase,
          notes: l.notes || '',
          work_volume: l.work_volume,
          work_unit: l.work_unit,
          created_at: l.created_at,
        })),
        ...getMutationsEnriched(state, { houseId }).map((m) => ({
          id: m.id,
          material_id: m.material_id,
          material_name: m.material_name,
          unit: m.unit,
          log_type: m.type,
          flow: m.destination_house_id === Number(houseId) ? 'IN' : 'OUT',
          quantity: Number(m.quantity),
          date: m.mutation_date,
          description:
            m.type === 'Keluar-Rumah'
              ? 'Mutasi dari Gudang'
              : m.type === 'Beli-Rumah'
                ? 'Beli Langsung ke Rumah'
                : m.type === 'Retur-Gudang'
                  ? 'Retur ke Gudang'
                  : m.type === 'Pindah-Rumah' && m.destination_house_id === Number(houseId)
                    ? `Masuk dari blok ${m.source_block || 'lain'}`
                    : m.type === 'Pindah-Rumah' && m.source_house_id === Number(houseId)
                      ? `Pindah ke blok ${m.destination_block || 'lain'}`
                      : m.type,
          phase: 'Umum',
          notes: '',
          work_volume: null,
          work_unit: null,
          created_at: m.created_at,
        })),
      ].sort((a, b) => {
        const d = String(b.date).localeCompare(String(a.date));
        if (d !== 0) return d;
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      })
    : [];
  // Tahapan: dari item RAB material rumah + log pemakaian sebelumnya.
  const phases = state
    ? (() => {
        const rab = getHouseRab(state, houseId);
        const fromRab = rab
          ? rab.items
              .filter((i) => i.item_type === 'Material' && i.phase)
              .map((i) => i.phase)
          : [];
        const fromLogs = getUsageLogs(state, houseId)
          .map((l) => l.phase)
          .filter(Boolean);
        const all = [...new Set([...fromRab, ...fromLogs])];
        return all.length > 0
          ? all
          : ['Umum', 'Fondasi', 'Dinding', 'Atap & Plafon', 'Finishing'];
      })()
    : ['Umum', 'Fondasi', 'Dinding', 'Atap & Plafon', 'Finishing'];
  const error =
    state && !getHouse(state, houseId) ? 'Unit rumah tidak ditemukan' : null;

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  const [formHeader, setFormHeader] = useState({
    phase: '',
    usage_date: new Date().toISOString().split('T')[0],
    work_volume: '',
    work_unit: ''
  });
  const [formItems, setFormItems] = useState([
    { material_id: '', quantity: '', notes: '' }
  ]);

  const handleAddItem = () => {
    setFormItems([...formItems, { material_id: '', quantity: '', notes: '' }]);
  };

  const handleRemoveItem = (idx) => {
    if (formItems.length > 1) {
      setFormItems(formItems.filter((_, i) => i !== idx));
    } else {
      setFormItems([{ material_id: '', quantity: '', notes: '' }]);
    }
  };

  const handlePhaseChange = (val) => {
    let newUnit = formHeader.work_unit;
    // Cari apakah tahapan ini sebelumnya sudah pernah dicatat dengan satuan tertentu
    const lastUsage = logs.find(log => log.log_type === 'Pemakaian' && log.phase === val && log.work_unit);
    if (lastUsage) {
      newUnit = lastUsage.work_unit;
    }
    setFormHeader({ ...formHeader, phase: val, work_unit: newUnit });
  };

  const handleItemChange = (idx, field, value) => {
    const updated = [...formItems];
    updated[idx][field] = value;
    setFormItems(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formHeader.phase || !formHeader.usage_date) {
      setModalError('Tahapan dan tanggal wajib diisi.');
      return;
    }

    const hasEmptyItem = formItems.some(i => !i.material_id || !i.quantity);
    if (hasEmptyItem) {
      setModalError('Semua baris material harus memiliki material dan jumlah yang valid.');
      return;
    }

    for (const item of formItems) {
      const selectedMat = siteStock.find(s => String(s.material_id) === String(item.material_id));
      if (!selectedMat || Number(item.quantity) > Number(selectedMat.stock_quantity)) {
        setModalError(`Jumlah dipakai melebihi stok yang ada untuk salah satu material.`);
        return;
      }
    }

    setSubmitting(true);
    setModalError(null);
    const err = update((s) =>
      recordUsage(s, houseId, {
        phase: formHeader.phase,
        usage_date: formHeader.usage_date,
        work_volume: formHeader.work_volume,
        work_unit: formHeader.work_unit,
        items: formItems.map((i) => ({
          material_id: Number(i.material_id),
          quantity: Number(i.quantity),
          notes: i.notes || '',
        })),
      })
    );
    setSubmitting(false);

    if (err) {
      setModalError(err);
      return;
    }
    setShowModal(false);
    setFormItems([{ material_id: '', quantity: '', notes: '' }]);
    if (onSuccess) onSuccess();
  };

  if (loading) return <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" /></div>;
  if (error) return <div className="p-4 bg-red-50 text-red-700 rounded-xl">{error}</div>;

  // Group logs into Used Stock grouped by Phase
  const usedStockByPhase = logs
    .filter(log => log.log_type === 'Pemakaian')
    .reduce((acc, log) => {
      const phase = log.phase || 'Umum';
      if (!acc[phase]) acc[phase] = {};
      if (!acc[phase][log.material_id]) {
        acc[phase][log.material_id] = {
          id: log.material_id,
          name: log.material_name,
          unit: log.unit,
          total_used: 0
        };
      }
      acc[phase][log.material_id].total_used += Number(log.quantity);
      return acc;
    }, {});
  const usedStockGroups = Object.entries(usedStockByPhase).map(([phase, matsObj]) => [
    phase, 
    Object.values(matsObj).sort((a, b) => a.name.localeCompare(b.name))
  ]);
  return (
    <div className="space-y-6 animate-fadeIn">
      {view === 'pemakaian' && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800">
              Pemakaian Material (Kontrol Lapangan)
            </h3>
            {houseStatus !== 'Selesai' && (
              <button 
                onClick={() => setShowModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 hover:bg-blue-700 transition flex items-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Catat Pemakaian
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="bg-white rounded-2xl border border-slate-200/80 card-shadow overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/60">
            <h4 className="font-bold text-slate-900 text-sm">Stok Siap Pakai di Lapangan</h4>
          </div>
          {siteStock.length > 0 ? (
            <div className="overflow-x-auto max-h-100 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 z-10">
                  <tr className="border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase">
                    <th className="py-3 px-4">Nama Material / Item</th>
                    <th className="py-3 px-4 text-right">Sisa Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {siteStock.slice().sort((a,b) => a.name.localeCompare(b.name)).map(s => (
                    <tr key={s.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {s.name} <span className="text-slate-400 font-normal">({s.code})</span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                          {Number(s.stock_quantity)} {s.unit}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic text-center py-4">Belum ada material dikirim ke rumah ini.</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 card-shadow overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/60">
            <h4 className="font-bold text-slate-900 text-sm">Material Terpakai (Kumulatif)</h4>
          </div>
          {usedStockGroups.length > 0 ? (
            <div className="overflow-x-auto max-h-100 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 z-10">
                  <tr className="border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase">
                    <th className="py-3 px-4">Nama Material / Item</th>
                    <th className="py-3 px-4 text-right">Total Terpakai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {usedStockGroups.map(([phase, phaseItems]) => (
                    <React.Fragment key={phase}>
                      <tr className="bg-orange-50/50 border-y border-orange-100/50">
                        <td colSpan="2" className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-1.5 h-4 bg-orange-500 rounded-full"></div>
                            <span className="font-black text-orange-900 text-xs uppercase tracking-[0.15em]">{phase}</span>
                          </div>
                        </td>
                      </tr>
                      {phaseItems.map(s => (
                        <tr key={s.id} className="hover:bg-slate-50/50">
                          <td className="py-3 px-4 font-bold text-slate-800">
                            {s.name}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-lg">
                              {s.total_used} {s.unit}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic text-center py-4">Belum ada pemakaian tercatat.</p>
          )}
        </div>
        </div>
        </>
      )}

      {view === 'log' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 card-shadow overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/60">
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Log Transaksi & Pemakaian Lapangan</h4>
              <p className="text-xs text-slate-500 mt-0.5">Gabungan riwayat mutasi (masuk/keluar) dan pemakaian</p>
            </div>
            <span className="text-xs font-bold bg-white border border-slate-200 shadow-xs text-slate-600 px-3 py-1 rounded-full">
              {logs.length} Data
            </span>
          </div>
          
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 z-10">
                <tr className="border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4 whitespace-nowrap">Tanggal</th>
                  <th className="py-3.5 px-4">Tipe</th>
                  <th className="py-3.5 px-4 min-w-50">Material & Deskripsi</th>
                  <th className="py-3.5 px-4 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {logs.length > 0 ? logs.map((log, i) => {
                  const isIncoming = log.flow === 'IN';
                  return (
                    <tr key={`${log.log_type}-${log.id}-${i}`} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-slate-600 text-xs whitespace-nowrap">
                        {new Date(log.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${isIncoming ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                          {log.log_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-sm">{log.material_name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{log.description}</div>
                        {log.notes && <div className="text-[10px] text-slate-400 italic mt-1">Catatan: {log.notes}</div>}
                      </td>
                      <td className={`py-3.5 px-4 text-right font-extrabold whitespace-nowrap ${isIncoming ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {isIncoming ? '+' : '-'}{Number(log.quantity)} <span className="text-xs font-semibold opacity-70">{log.unit}</span>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400 text-xs italic">
                      Belum ada riwayat mutasi atau pemakaian di lapangan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl relative max-h-[95vh] flex flex-col">
            <div className="flex items-center justify-between border-b pb-3 mb-4 shrink-0">
              <h3 className="font-bold text-slate-900">Catat Pemakaian Material Lapangan</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:bg-slate-100 p-1 rounded-lg"><X className="w-5 h-5"/></button>
            </div>
            <div className="overflow-y-auto pr-2 space-y-4">
              <form id="usageForm" onSubmit={handleSubmit} className="space-y-4 text-xs font-bold text-slate-700 pb-4">
                {modalError && <div className="p-3 bg-red-50 text-red-700 rounded-xl">{modalError}</div>}
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block uppercase mb-1">Tanggal</label>
                    <input type="date" value={formHeader.usage_date} onChange={e=>setFormHeader({...formHeader, usage_date: e.target.value})} className="w-full px-3 py-2 border rounded-xl" required />
                  </div>
                  <div>
                    <label className="block uppercase mb-1">Tahapan / Pekerjaan (Sesuai RAB)</label>
                    <SearchableSelect
                      options={phases.map(p => ({ value: p, label: p }))}
                      value={formHeader.phase}
                      onChange={handlePhaseChange}
                      placeholder="Ketik nama tahapan atau pilih..."
                      searchPlaceholder="Cari / ketik nama tahapan..."
                      allowCustom={true}
                      required={true}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="block uppercase mb-1">Volume Progres (Opsional)</label>
                    <input 
                      type="number"
                      step="0.01" 
                      value={formHeader.work_volume} 
                      onChange={e=>setFormHeader({...formHeader, work_volume: e.target.value})} 
                      className="w-full px-3 py-2 border rounded-xl" 
                      placeholder="Contoh: 12"
                    />
                  </div>
                  <div>
                    <label className="block uppercase mb-1">Satuan Volume (Opsional)</label>
                    <SearchableSelect
                      options={[
                        { value: 'm', label: 'Meter (m)' },
                        { value: 'm2', label: 'Meter Persegi (m2)' },
                        { value: 'm3', label: 'Meter Kubik (m3)' },
                        { value: 'titik', label: 'Titik' },
                        { value: 'unit', label: 'Unit' }
                      ]}
                      value={formHeader.work_unit}
                      onChange={(val) => setFormHeader({...formHeader, work_unit: val})}
                      placeholder="Pilih atau ketik satuan..."
                      searchPlaceholder="Cari / ketik satuan..."
                      allowCustom={true}
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block uppercase text-slate-700 font-bold">Daftar Material yang Dipakai</label>
                    <button type="button" onClick={handleAddItem} className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold transition flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> Tambah Baris
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    {formItems.map((item, idx) => {
                       const selectedMat = siteStock.find(s => String(s.material_id) === String(item.material_id));
                       return (
                        <div key={idx} className="flex flex-col sm:flex-row gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 relative">
                          <div className="flex-1">
                            <label className="block uppercase mb-1 text-[10px]">Material</label>
                            <SearchableSelect
                              options={siteStock.map(s => ({
                                value: String(s.material_id),
                                label: `${s.name} (Stok: ${s.stock_quantity} ${s.unit})`
                              }))}
                              value={String(item.material_id || '')}
                              onChange={(val) => handleItemChange(idx, 'material_id', val)}
                              placeholder="Ketik / Pilih Material..."
                              searchPlaceholder="Cari material..."
                              required={true}
                            />
                          </div>
                          <div className="w-full sm:w-28">
                            <label className="block uppercase mb-1 text-[10px]">
                              Jumlah {selectedMat && <span className="text-blue-600">(Maks: {selectedMat.stock_quantity})</span>}
                            </label>
                            <input 
                              type="number" 
                              step="any" 
                              min="0.01"
                              max={selectedMat ? selectedMat.stock_quantity : ""} 
                              value={item.quantity} 
                              onChange={e=>handleItemChange(idx, 'quantity', e.target.value)} 
                              className="w-full px-3 py-2 border rounded-xl" 
                              placeholder=""
                              required 
                            />
                          </div>
                          <div className="w-full sm:w-48">
                            <label className="block uppercase mb-1 text-[10px]">Catatan (Opsional)</label>
                            <input 
                              type="text" 
                              value={item.notes} 
                              onChange={e=>handleItemChange(idx, 'notes', e.target.value)} 
                              className="w-full px-3 py-2 border rounded-xl" 
                              placeholder="Opsional..." 
                            />
                          </div>
                          <div className="flex items-end justify-center pb-1">
                            <button type="button" onClick={() => handleRemoveItem(idx)} className="p-2 text-red-500 hover:bg-red-100 rounded-lg transition" title={formItems.length > 1 ? "Hapus baris" : "Kosongkan baris"}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                       );
                    })}
                  </div>
                </div>
              </form>
            </div>
            <div className="pt-4 border-t shrink-0">
              <button type="submit" form="usageForm" disabled={submitting} className="w-full py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-bold">
                {submitting ? 'Menyimpan...' : 'Simpan Pemakaian Serentak'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

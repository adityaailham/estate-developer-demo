// Demo store Estate Developer (CCMS) — satu-satunya sumber kebenaran data demo.
// Semua fungsi di file ini murni (pure): menerima state, mengembalikan state
// baru tanpa mengubah state lama. Tidak ada fetch ke endpoint API, tidak ada akses
// database. Persistensi ditangani loadState/saveState (sessionStorage).
//
// Konvensi hasil fungsi transaksi:
//   { ok: true, state: <state baru>, ...data tambahan }
//   { ok: false, error: '<pesan>' }
// Selector mengembalikan data turunan (derived) — kolom generated seperti
// total_price/total_cost dihitung, bukan disimpan.
//
// Penyederhanaan yang disengaja (lihat plan §8.1):
// - Harga mutasi memakai default_price material, bukan FIFO per lot
//   (qty_remaining purchase_items tidak dilacak saat mutasi).
// - Hapus pembelian/mutasi hanya menghapus baris; stok tidak di-rollback.

import { seedState } from './demo-data';

export const STORAGE_KEY = 'estate_demo_state_v1';

export const COLLECTIONS = [
  'projects',
  'houses',
  'materials',
  'warehouse_stocks',
  'suppliers',
  'kepala_tukang',
  'rab_templates',
  'rab_template_items',
  'house_rabs',
  'house_rab_items',
  'purchases',
  'purchase_items',
  'material_mutations',
  'borongan_contracts',
  'borongan_payments',
  'house_materials',
  'material_usage_logs',
];

// Batas tambah Model A per sesi (dihitung dari baris isSeed: false).
export const LIMITS = {
  projects: 2,
  houses: 3,
  materials: 3,
  purchases: 3,
  mutations: 5,
  contracts: 2,
  templates: 2,
  exportedTemplates: 2,
  suppliers: 2,
  kepala_tukang: 2,
};

// ---------------------------------------------------------------------------
// Utilitas dasar
// ---------------------------------------------------------------------------

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function getSeedState() {
  return cloneState(seedState);
}

export function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function nowStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

export function nextId(collection) {
  if (!collection || collection.length === 0) return 1;
  return Math.max(...collection.map((r) => num(r.id))) + 1;
}

export function countAdded(state, collectionName) {
  return (state[collectionName] || []).filter((r) => r.isSeed === false).length;
}

function isValidState(state) {
  if (!state || typeof state !== 'object') return false;
  return COLLECTIONS.every((name) => Array.isArray(state[name]));
}

// ---------------------------------------------------------------------------
// Persistensi sessionStorage
// ---------------------------------------------------------------------------

export function loadState() {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return getSeedState();
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return getSeedState();
    const parsed = JSON.parse(raw);
    if (!isValidState(parsed)) return getSeedState();
    return parsed;
  } catch (e) {
    return getSeedState();
  }
}

export function saveState(state) {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Aturan batas Model A
// ---------------------------------------------------------------------------

// Tipe mutasi yang dicatat manual oleh pengunjung. Mutasi turunan pembelian
// (Beli-Gudang / Beli-Rumah) dibuat otomatis oleh recordPurchase dan TIDAK
// memakan kuota catat mutasi maks. 5/sesi (Model A).
export const MANUAL_MUTATION_TYPES = [
  'Keluar-Rumah',
  'Retur-Gudang',
  'Pindah-Rumah',
  'Opname-Penyesuaian',
];

export function countManualMutations(state) {
  return (state.material_mutations || []).filter(
    (r) => r.isSeed === false && MANUAL_MUTATION_TYPES.includes(r.type),
  ).length;
}

// kind: 'projects' | 'houses' | 'materials' | 'purchases' | 'mutations' |
// 'contracts' | 'templates' | 'exportedTemplates' | 'suppliers' | 'kepala_tukang'
export function canAdd(state, kind) {
  if (kind === 'mutations') {
    return countManualMutations(state) < LIMITS.mutations;
  }
  if (kind === 'contracts') {
    return countAdded(state, 'borongan_contracts') < LIMITS.contracts;
  }
  if (kind === 'templates') {
    return (
      state.rab_templates.filter((t) => t.isSeed === false && !t.fromExport)
        .length < LIMITS.templates
    );
  }
  if (kind === 'exportedTemplates') {
    return (
      state.rab_templates.filter((t) => t.isSeed === false && t.fromExport === true)
        .length < LIMITS.exportedTemplates
    );
  }
  return countAdded(state, kind) < LIMITS[kind];
}

export function addedCount(state, kind) {
  if (kind === 'mutations') return countManualMutations(state);
  if (kind === 'contracts') return countAdded(state, 'borongan_contracts');
  if (kind === 'templates') {
    return state.rab_templates.filter((t) => t.isSeed === false && !t.fromExport).length;
  }
  if (kind === 'exportedTemplates') {
    return state.rab_templates.filter((t) => t.isSeed === false && t.fromExport === true)
      .length;
  }
  return countAdded(state, kind);
}

// Hapus hanya untuk baris yang ditambah pengunjung sendiri.
export function canDeleteRow(row) {
  return !!row && row.isSeed === false;
}

// Edit template hanya untuk template milik pengunjung (termasuk hasil export).
export function canEditTemplate(template) {
  return !!template && template.isSeed === false;
}

// ---------------------------------------------------------------------------
// Finder sederhana
// ---------------------------------------------------------------------------

export function getProject(state, id) {
  return state.projects.find((p) => p.id === num(id)) || null;
}

export function getHouse(state, id) {
  return state.houses.find((h) => h.id === num(id)) || null;
}

export function getMaterial(state, id) {
  return state.materials.find((m) => m.id === num(id)) || null;
}

export function getSupplier(state, id) {
  return state.suppliers.find((s) => s.id === num(id)) || null;
}

export function getKepalaTukang(state, id) {
  return state.kepala_tukang.find((k) => k.id === num(id)) || null;
}

export function getTemplate(state, id) {
  return state.rab_templates.find((t) => t.id === num(id)) || null;
}

export function getTemplateByType(state, houseType) {
  return (
    state.rab_templates.find((t) => t.house_type === houseType) || null
  );
}

export function getContract(state, id) {
  return state.borongan_contracts.find((c) => c.id === num(id)) || null;
}

export function getPurchase(state, id) {
  return state.purchases.find((p) => p.id === num(id)) || null;
}

// ---------------------------------------------------------------------------
// Stok & material
// ---------------------------------------------------------------------------

export function getWarehouseStock(state, materialId) {
  const row = state.warehouse_stocks.find((s) => s.material_id === num(materialId));
  return row ? num(row.quantity) : 0;
}

// Material + stok gudang + flag stok menipis (stok <= minimum_stock).
export function getMaterialsWithStock(state) {
  return state.materials.map((m) => {
    const stock = getWarehouseStock(state, m.id);
    return { ...m, current_stock: stock, is_low_stock: stock <= num(m.minimum_stock) };
  });
}

export function getLowStockMaterials(state, limit = 5) {
  return getMaterialsWithStock(state)
    .filter((m) => m.is_low_stock)
    .sort((a, b) => a.current_stock - b.current_stock)
    .slice(0, limit);
}

export function getHouseMaterialStock(state, houseId, materialId) {
  const row = state.house_materials.find(
    (r) => r.house_id === num(houseId) && r.material_id === num(materialId),
  );
  return row ? num(row.stock_quantity) : 0;
}

// Stok unit rumah + nama material (dipakai cost-sheet & opname).
export function getHouseMaterials(state, houseId) {
  return state.house_materials
    .filter((r) => r.house_id === num(houseId))
    .map((r) => {
      const m = getMaterial(state, r.material_id);
      return {
        ...r,
        material_name: m ? m.name : '',
        material_code: m ? m.code : '',
        unit: m ? m.unit : '',
      };
    });
}

function adjustWarehouseStock(state, materialId, delta) {
  const row = state.warehouse_stocks.find((s) => s.material_id === num(materialId));
  if (row) {
    row.quantity = num(row.quantity) + delta;
  } else {
    state.warehouse_stocks.push({
      id: nextId(state.warehouse_stocks),
      material_id: num(materialId),
      quantity: delta,
      isSeed: false,
    });
  }
}

function adjustHouseMaterialStock(state, houseId, materialId, delta) {
  const row = state.house_materials.find(
    (r) => r.house_id === num(houseId) && r.material_id === num(materialId),
  );
  if (row) {
    row.stock_quantity = num(row.stock_quantity) + delta;
  } else {
    state.house_materials.push({
      id: nextId(state.house_materials),
      house_id: num(houseId),
      material_id: num(materialId),
      stock_quantity: delta,
      isSeed: false,
    });
  }
}

// ---------------------------------------------------------------------------
// RAB template & RAB rumah
// ---------------------------------------------------------------------------

export function getTemplateItems(state, templateId) {
  return state.rab_template_items
    .filter((i) => i.rab_template_id === num(templateId))
    .map((i) => ({ ...i, total_price: num(i.quantity) * num(i.estimated_price) }));
}

export function getTemplateTotal(state, templateId) {
  return getTemplateItems(state, templateId).reduce(
    (sum, i) => sum + num(i.total_price),
    0,
  );
}

export function getTemplatesWithTotals(state) {
  return state.rab_templates.map((t) => ({
    ...t,
    total: getTemplateTotal(state, t.id),
    item_count: state.rab_template_items.filter(
      (i) => i.rab_template_id === t.id,
    ).length,
  }));
}

export function getHouseRab(state, houseId) {
  const rab = state.house_rabs.find((r) => r.house_id === num(houseId)) || null;
  if (!rab) return null;
  const items = state.house_rab_items
    .filter((i) => i.house_rab_id === rab.id)
    .map((i) => ({ ...i, total_price: num(i.quantity) * num(i.estimated_price) }));
  return { ...rab, items };
}

// { material, labor, total } — total RAB target rumah.
export function getHouseRabTotals(state, houseId) {
  const rab = getHouseRab(state, houseId);
  if (!rab) return { material: 0, labor: 0, total: 0 };
  const material = rab.items
    .filter((i) => i.item_type === 'Material')
    .reduce((sum, i) => sum + num(i.total_price), 0);
  const labor = rab.items
    .filter((i) => i.item_type === 'Tenaga Kerja')
    .reduce((sum, i) => sum + num(i.total_price), 0);
  return { material, labor, total: material + labor };
}

// Salin item template menjadi house_rab_items untuk satu rumah.
// Dipakai addHouse & syncRabFromTemplate. Mengembalikan house_rab_id.
function copyTemplateItemsToHouse(state, houseId, templateId) {
  let rab = state.house_rabs.find((r) => r.house_id === num(houseId));
  if (rab) {
    state.house_rab_items = state.house_rab_items.filter(
      (i) => i.house_rab_id !== rab.id,
    );
  } else {
    rab = { id: nextId(state.house_rabs), house_id: num(houseId), isSeed: false };
    state.house_rabs.push(rab);
  }
  const templateItems = state.rab_template_items.filter(
    (i) => i.rab_template_id === num(templateId),
  );
  for (const item of templateItems) {
    state.house_rab_items.push({
      id: nextId(state.house_rab_items),
      house_rab_id: rab.id,
      item_type: item.item_type,
      material_id: item.material_id,
      name: item.name,
      quantity: num(item.quantity),
      unit: item.unit,
      estimated_price: num(item.estimated_price),
      phase: item.phase || 'Umum',
      work_volume: item.work_volume ?? null,
      work_unit: item.work_unit ?? null,
      isSeed: false,
    });
  }
  return rab.id;
}

// ---------------------------------------------------------------------------
// Aktual material & upah per rumah (meniru api/houses & cost-sheet)
// ---------------------------------------------------------------------------

const IN_TYPES = ['Beli-Rumah', 'Keluar-Rumah', 'Pindah-Rumah'];
const OUT_TYPES = ['Retur-Gudang', 'Pindah-Rumah'];

function isInMutation(m, houseId) {
  return m.destination_house_id === num(houseId) && IN_TYPES.includes(m.type);
}

function isOutMutation(m, houseId) {
  return m.source_house_id === num(houseId) && OUT_TYPES.includes(m.type);
}

// Daftar aktual material per rumah (seperti cost-sheet API §3).
export function getHouseActualMaterials(state, houseId) {
  const rows = [];
  for (const m of state.materials) {
    let totalIn = 0;
    let totalOut = 0;
    let costIn = 0;
    let costOut = 0;
    for (const mut of state.material_mutations) {
      if (mut.material_id !== m.id) continue;
      if (isInMutation(mut, houseId)) {
        totalIn += num(mut.quantity);
        costIn += num(mut.quantity) * num(mut.price_unit);
      }
      if (isOutMutation(mut, houseId)) {
        totalOut += num(mut.quantity);
        costOut += num(mut.quantity) * num(mut.price_unit);
      }
    }
    const netQuantity = totalIn - totalOut;
    const netCost = costIn - costOut;
    if (netQuantity !== 0 || netCost !== 0 || totalIn !== 0) {
      rows.push({
        material_id: m.id,
        material_code: m.code,
        material_name: m.name,
        unit: m.unit,
        total_in: totalIn,
        total_out: totalOut,
        net_quantity: netQuantity,
        net_cost: netCost,
      });
    }
  }
  rows.sort((a, b) => a.material_name.localeCompare(b.material_name));
  return rows;
}

export function getHouseActualMaterialCost(state, houseId) {
  return getHouseActualMaterials(state, houseId).reduce(
    (sum, r) => sum + num(r.net_cost),
    0,
  );
}

export function getContractPaid(state, contractId) {
  return state.borongan_payments
    .filter((p) => p.contract_id === num(contractId))
    .reduce((sum, p) => sum + num(p.amount), 0);
}

// Kontrak borongan rumah + nama kepala tukang + total terbayar.
export function getHouseContracts(state, houseId) {
  return state.borongan_contracts
    .filter((c) => c.house_id === num(houseId))
    .map((c) => {
      const kt = getKepalaTukang(state, c.kepala_tukang_id);
      const totalPaid = getContractPaid(state, c.id);
      return {
        ...c,
        kepala_tukang_name: kt ? kt.name : '',
        total_paid: totalPaid,
        remaining: num(c.contract_value) - totalPaid,
      };
    });
}

export function getHouseActualLaborCost(state, houseId) {
  return getHouseContracts(state, houseId).reduce(
    (sum, c) => sum + num(c.total_paid),
    0,
  );
}

export function getHouseTotalContractValue(state, houseId) {
  return getHouseContracts(state, houseId).reduce(
    (sum, c) => sum + num(c.contract_value),
    0,
  );
}

export function getHouseHealthStatus(targetTotal, actualTotal) {
  if (targetTotal > 0) {
    const pct = (actualTotal / targetTotal) * 100;
    if (pct > 100) return 'Overbudget';
    if (pct >= 90) return 'Waspada (Mendekati Batas)';
    return 'Aman (Under Budget)';
  }
  if (actualTotal > 0) return 'Tanpa RAB (Belum Dianggarkan)';
  return 'Aman (Under Budget)';
}

// ---------------------------------------------------------------------------
// Mutasi & usage logs (enriched, untuk tampilan)
// ---------------------------------------------------------------------------

export function getMutationsEnriched(state, { houseId = null, materialId = null } = {}) {
  let list = state.material_mutations.map((mut) => {
    const m = getMaterial(state, mut.material_id);
    const source = mut.source_house_id ? getHouse(state, mut.source_house_id) : null;
    const dest = mut.destination_house_id
      ? getHouse(state, mut.destination_house_id)
      : null;
    return {
      ...mut,
      total_cost: num(mut.quantity) * num(mut.price_unit),
      material_name: m ? m.name : '',
      material_code: m ? m.code : '',
      unit: m ? m.unit : '',
      source_block: source ? source.block_number : null,
      source_house_block: source ? source.block_number : null,
      destination_block: dest ? dest.block_number : null,
      destination_house_block: dest ? dest.block_number : null,
    };
  });
  if (houseId !== null && houseId !== undefined && houseId !== '') {
    list = list.filter(
      (m) =>
        m.source_house_id === num(houseId) || m.destination_house_id === num(houseId),
    );
  }
  if (materialId !== null && materialId !== undefined && materialId !== '') {
    list = list.filter((m) => m.material_id === num(materialId));
  }
  list.sort((a, b) => {
    const d = String(b.mutation_date).localeCompare(String(a.mutation_date));
    if (d !== 0) return d;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
  return list;
}

export function getUsageLogs(state, houseId) {
  return state.material_usage_logs
    .filter((l) => l.house_id === num(houseId))
    .map((l) => {
      const m = getMaterial(state, l.material_id);
      return {
        ...l,
        material_name: m ? m.name : '',
        material_unit: m ? m.unit : '',
      };
    })
    .sort((a, b) => {
      const d = String(a.usage_date).localeCompare(String(b.usage_date));
      if (d !== 0) return d;
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });
}

// Koefisien material aktual per (fase, material): total qty / volume kerja.
// volume = volume maksimum usage logs fase itu (meniru export & cost-sheet).
export function getCoefficients(state, houseId) {
  const logs = getUsageLogs(state, houseId);
  const byKey = {};
  for (const log of logs) {
    const phase = log.phase || 'Umum';
    const key = `${phase}::${log.material_id}`;
    if (!byKey[key]) {
      byKey[key] = {
        phase,
        material_id: log.material_id,
        material_name: log.material_name,
        unit: log.material_unit,
        total_quantity: 0,
        work_volume: null,
        work_unit: null,
      };
    }
    byKey[key].total_quantity += num(log.quantity_used);
    if (log.work_volume !== null && log.work_volume !== undefined) {
      const vol = num(log.work_volume);
      if (byKey[key].work_volume === null || vol > byKey[key].work_volume) {
        byKey[key].work_volume = vol;
        byKey[key].work_unit = log.work_unit || null;
      }
    }
  }
  return Object.values(byKey).map((row) => ({
    ...row,
    coefficient:
      row.work_volume && num(row.work_volume) > 0
        ? num(row.total_quantity) / num(row.work_volume)
        : null,
  }));
}

// ---------------------------------------------------------------------------
// Cost-sheet lengkap per rumah (meniru api/houses/[id]/cost-sheet)
// ---------------------------------------------------------------------------

export function getCostSheet(state, houseId) {
  const house = getHouse(state, houseId);
  if (!house) return { ok: false, error: 'Unit rumah tidak ditemukan' };
  const project = getProject(state, house.project_id);
  const rab = getHouseRab(state, houseId);
  const targetMaterialItems = rab
    ? rab.items.filter((i) => i.item_type === 'Material')
    : [];
  const targetLaborItems = rab
    ? rab.items.filter((i) => i.item_type === 'Tenaga Kerja')
    : [];
  const targetMaterialBudget = targetMaterialItems.reduce(
    (sum, i) => sum + num(i.total_price),
    0,
  );
  const targetLaborBudget = targetLaborItems.reduce(
    (sum, i) => sum + num(i.total_price),
    0,
  );
  const targetTotalBudget = targetMaterialBudget + targetLaborBudget;
  const actualMaterialCost = getHouseActualMaterialCost(state, houseId);
  const laborContracts = getHouseContracts(state, houseId);
  const actualLaborCost = laborContracts.reduce(
    (sum, c) => sum + num(c.total_paid),
    0,
  );
  const totalContractValue = laborContracts.reduce(
    (sum, c) => sum + num(c.contract_value),
    0,
  );
  const actualTotalCost = actualMaterialCost + actualLaborCost;

  return {
    ok: true,
    data: {
      house: {
        ...house,
        project_name: project ? project.name : '',
        project_location: project ? project.location : '',
      },
      summary: {
        target_material_budget: targetMaterialBudget,
        target_labor_budget: targetLaborBudget,
        target_total_budget: targetTotalBudget,
        actual_material_cost: actualMaterialCost,
        actual_labor_cost: actualLaborCost,
        actual_total_cost: actualTotalCost,
        total_contract_value: totalContractValue,
        variance_total: targetTotalBudget - actualTotalCost,
        health_status: getHouseHealthStatus(targetTotalBudget, actualTotalCost),
      },
      target_material_items: targetMaterialItems,
      target_labor_items: targetLaborItems,
      actual_materials: getHouseActualMaterials(state, houseId),
      labor_contracts: laborContracts,
      recent_mutations: getMutationsEnriched(state, { houseId }).slice(0, 10),
      usage_logs: getUsageLogs(state, houseId),
    },
  };
}

// ---------------------------------------------------------------------------
// Daftar unit + dashboard (meniru api/houses & api/dashboard)
// ---------------------------------------------------------------------------

export function getHousesWithTotals(state, projectId = null) {
  let list = state.houses;
  if (projectId !== null && projectId !== undefined && projectId !== '') {
    list = list.filter((h) => h.project_id === num(projectId));
  }
  return list
    .map((h) => {
      const project = getProject(state, h.project_id);
      const rabTotals = getHouseRabTotals(state, h.id);
      return {
        ...h,
        project_name: project ? project.name : '',
        target_total: rabTotals.total,
        actual_material_cost: getHouseActualMaterialCost(state, h.id),
        actual_labor_cost: getHouseActualLaborCost(state, h.id),
      };
    })
    .sort((a, b) => a.block_number.localeCompare(b.block_number));
}

export function getDashboard(state) {
  const totalTargetRab = state.house_rab_items.reduce(
    (sum, i) => sum + num(i.quantity) * num(i.estimated_price),
    0,
  );
  let totalActualMaterialCost = 0;
  for (const mut of state.material_mutations) {
    if (mut.destination_house_id && IN_TYPES.includes(mut.type)) {
      totalActualMaterialCost += num(mut.quantity) * num(mut.price_unit);
    }
    if (mut.source_house_id && OUT_TYPES.includes(mut.type)) {
      totalActualMaterialCost -= num(mut.quantity) * num(mut.price_unit);
    }
  }
  const totalActualLaborCost = state.borongan_payments.reduce(
    (sum, p) => sum + num(p.amount),
    0,
  );
  const warehouseInventoryValue = state.warehouse_stocks.reduce((sum, s) => {
    const m = getMaterial(state, s.material_id);
    return sum + num(s.quantity) * (m ? num(m.default_price) : 0);
  }, 0);

  const statuses = {};
  for (const h of state.houses) {
    statuses[h.status] = (statuses[h.status] || 0) + 1;
  }
  const houseStatuses = Object.entries(statuses)
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count);

  return {
    overview: {
      total_projects: state.projects.length,
      total_houses: state.houses.length,
      active_houses: state.houses.filter((h) => h.status === 'Pembangunan').length,
      completed_houses: state.houses.filter((h) =>
        ['Selesai', 'Serah Terima'].includes(h.status),
      ).length,
      total_materials: state.materials.length,
      low_stock_items: getLowStockMaterials(state, 1000).length,
      total_suppliers: state.suppliers.length,
      active_labor_contracts: state.borongan_contracts.filter(
        (c) => c.status === 'Aktif',
      ).length,
    },
    financials: {
      total_target_rab: totalTargetRab,
      total_actual_material_cost: totalActualMaterialCost,
      total_actual_labor_cost: totalActualLaborCost,
      total_actual_cost: totalActualMaterialCost + totalActualLaborCost,
      warehouse_inventory_value: warehouseInventoryValue,
    },
    house_statuses: houseStatuses,
    recent_mutations: getMutationsEnriched(state).slice(0, 8),
    low_stock_alerts: getLowStockMaterials(state, 5).map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      unit: m.unit,
      minimum_stock: m.minimum_stock,
      current_stock: m.current_stock,
    })),
  };
}

// ---------------------------------------------------------------------------
// Pembelian
// ---------------------------------------------------------------------------

export function getPurchaseItems(state, purchaseId) {
  return state.purchase_items
    .filter((i) => i.purchase_id === num(purchaseId))
    .map((i) => {
      const m = getMaterial(state, i.material_id);
      return {
        ...i,
        total_price: num(i.quantity) * num(i.price_unit),
        material_name: m ? m.name : '',
        material_code: m ? m.code : '',
        unit: m ? m.unit : '',
      };
    });
}

export function getPurchaseTotal(state, purchaseId) {
  return getPurchaseItems(state, purchaseId).reduce(
    (sum, i) => sum + num(i.total_price),
    0,
  );
}

export function getPurchasesWithDetails(state) {
  return state.purchases
    .map((p) => {
      const supplier = getSupplier(state, p.supplier_id);
      const items = getPurchaseItems(state, p.id);
      return {
        ...p,
        supplier_name: supplier ? supplier.name : '',
        total_items: items.length,
        total_amount: getPurchaseTotal(state, p.id),
        item_details: items
          .map((i) => `${i.material_name} (${i.quantity} ${i.unit})`)
          .join('||'),
      };
    })
    .sort((a, b) => {
      const d = String(b.purchase_date).localeCompare(String(a.purchase_date));
      if (d !== 0) return d;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
}

// ---------------------------------------------------------------------------
// CRUD — Proyek & Unit
// ---------------------------------------------------------------------------

export function addProject(state, { name, location }) {
  if (!name || !String(name).trim()) {
    return { ok: false, error: 'Nama proyek wajib diisi' };
  }
  if (!canAdd(state, 'projects')) {
    return { ok: false, error: 'Batas tambah proyek per sesi tercapai (maks. 2)' };
  }
  const next = cloneState(state);
  const project = {
    id: nextId(next.projects),
    name: String(name).trim(),
    location: location ? String(location).trim() : '',
    isSeed: false,
  };
  next.projects.push(project);
  return { ok: true, state: next, project };
}

export function addHouse(state, { project_id, block_number, type, selling_price, status }) {
  if (!project_id || !block_number || !String(block_number).trim()) {
    return { ok: false, error: 'Proyek dan Nomor Blok wajib diisi' };
  }
  if (!getProject(state, project_id)) {
    return { ok: false, error: 'Proyek tidak ditemukan' };
  }
  if (!canAdd(state, 'houses')) {
    return { ok: false, error: 'Batas tambah unit per sesi tercapai (maks. 3)' };
  }
  const next = cloneState(state);
  const finalType = (type || 'Rumah Contoh').trim();
  const initialStatus = status || 'Belum Mulai';
  let initialProgress = 0;
  if (initialStatus === 'Pembangunan') initialProgress = 50;
  else if (initialStatus === 'Selesai' || initialStatus === 'Serah Terima') {
    initialProgress = 100;
  }
  const house = {
    id: nextId(next.houses),
    project_id: num(project_id),
    block_number: String(block_number).trim(),
    type: finalType,
    selling_price: num(selling_price),
    progress_percent: initialProgress,
    status: initialStatus,
    isSeed: false,
  };
  next.houses.push(house);
  // Salin RAB dari template tipe-nya bila ada (meniru endpoint POST houses di API asli).
  const template = getTemplateByType(next, finalType);
  if (template) copyTemplateItemsToHouse(next, house.id, template.id);
  return { ok: true, state: next, house };
}

export function updateHouse(state, houseId, patch) {
  const house = getHouse(state, houseId);
  if (!house) return { ok: false, error: 'Unit rumah tidak ditemukan' };
  const next = cloneState(state);
  const row = next.houses.find((h) => h.id === num(houseId));
  const allowed = ['block_number', 'type', 'selling_price', 'progress_percent', 'status'];
  for (const key of allowed) {
    if (patch[key] !== undefined) row[key] = patch[key];
  }
  return { ok: true, state: next, house: row };
}

export function deleteHouse(state, houseId) {
  const house = getHouse(state, houseId);
  if (!house) return { ok: false, error: 'Unit rumah tidak ditemukan' };
  if (!canDeleteRow(house)) {
    return { ok: false, error: 'Unit seed tidak bisa dihapus di demo ini' };
  }
  const next = cloneState(state);
  const id = num(houseId);
  next.houses = next.houses.filter((h) => h.id !== id);
  const rabIds = next.house_rabs.filter((r) => r.house_id === id).map((r) => r.id);
  next.house_rabs = next.house_rabs.filter((r) => r.house_id !== id);
  next.house_rab_items = next.house_rab_items.filter(
    (i) => !rabIds.includes(i.house_rab_id),
  );
  next.house_materials = next.house_materials.filter((r) => r.house_id !== id);
  next.material_usage_logs = next.material_usage_logs.filter((l) => l.house_id !== id);
  const contractIds = next.borongan_contracts
    .filter((c) => c.house_id === id)
    .map((c) => c.id);
  next.borongan_contracts = next.borongan_contracts.filter((c) => c.house_id !== id);
  next.borongan_payments = next.borongan_payments.filter(
    (p) => !contractIds.includes(p.contract_id),
  );
  next.material_mutations = next.material_mutations.filter(
    (m) => m.source_house_id !== id && m.destination_house_id !== id,
  );
  next.purchase_items = next.purchase_items.map((i) =>
    i.house_id === id ? { ...i, house_id: null, destination_type: 'Gudang' } : i,
  );
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// CRUD — Material
// ---------------------------------------------------------------------------

export function addMaterial(state, { code, name, unit, default_price, minimum_stock }) {
  if (!code || !name || !unit) {
    return { ok: false, error: 'Kode, nama, dan satuan material wajib diisi' };
  }
  if (state.materials.some((m) => m.code === String(code).trim())) {
    return { ok: false, error: 'Kode material sudah dipakai' };
  }
  if (!canAdd(state, 'materials')) {
    return { ok: false, error: 'Batas tambah material per sesi tercapai (maks. 3)' };
  }
  const next = cloneState(state);
  const material = {
    id: nextId(next.materials),
    code: String(code).trim(),
    name: String(name).trim(),
    unit: String(unit).trim(),
    default_price: num(default_price),
    minimum_stock: num(minimum_stock),
    isSeed: false,
  };
  next.materials.push(material);
  next.warehouse_stocks.push({
    id: nextId(next.warehouse_stocks),
    material_id: material.id,
    quantity: 0,
    isSeed: false,
  });
  return { ok: true, state: next, material };
}

export function updateMaterial(state, materialId, patch) {
  const material = getMaterial(state, materialId);
  if (!material) return { ok: false, error: 'Material tidak ditemukan' };
  const next = cloneState(state);
  const row = next.materials.find((m) => m.id === num(materialId));
  const allowed = ['code', 'name', 'unit', 'default_price', 'minimum_stock'];
  for (const key of allowed) {
    if (patch[key] !== undefined) row[key] = patch[key];
  }
  return { ok: true, state: next, material: row };
}

export function deleteMaterial(state, materialId) {
  const material = getMaterial(state, materialId);
  if (!material) return { ok: false, error: 'Material tidak ditemukan' };
  if (!canDeleteRow(material)) {
    return { ok: false, error: 'Material seed tidak bisa dihapus di demo ini' };
  }
  const referenced =
    state.purchase_items.some((i) => i.material_id === num(materialId)) ||
    state.material_mutations.some((m) => m.material_id === num(materialId)) ||
    state.material_usage_logs.some((l) => l.material_id === num(materialId)) ||
    state.rab_template_items.some((i) => i.material_id === num(materialId)) ||
    state.house_rab_items.some((i) => i.material_id === num(materialId)) ||
    state.house_materials.some(
      (r) => r.material_id === num(materialId) && num(r.stock_quantity) > 0,
    );
  if (referenced) {
    return { ok: false, error: 'Material masih dipakai transaksi lain' };
  }
  const next = cloneState(state);
  next.materials = next.materials.filter((m) => m.id !== num(materialId));
  next.warehouse_stocks = next.warehouse_stocks.filter(
    (s) => s.material_id !== num(materialId),
  );
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// CRUD — Master data (supplier & kepala tukang)
// ---------------------------------------------------------------------------

export function addSupplier(state, { name, phone, address }) {
  if (!name || !String(name).trim()) {
    return { ok: false, error: 'Nama supplier wajib diisi' };
  }
  if (!canAdd(state, 'suppliers')) {
    return { ok: false, error: 'Batas tambah supplier per sesi tercapai (maks. 2)' };
  }
  const next = cloneState(state);
  const supplier = {
    id: nextId(next.suppliers),
    name: String(name).trim(),
    phone: phone || '',
    address: address || '',
    isSeed: false,
  };
  next.suppliers.push(supplier);
  return { ok: true, state: next, supplier };
}

export function addKepalaTukang(state, { name, phone }) {
  if (!name || !String(name).trim()) {
    return { ok: false, error: 'Nama kepala tukang wajib diisi' };
  }
  if (!canAdd(state, 'kepala_tukang')) {
    return {
      ok: false,
      error: 'Batas tambah kepala tukang per sesi tercapai (maks. 2)',
    };
  }
  const next = cloneState(state);
  const row = {
    id: nextId(next.kepala_tukang),
    name: String(name).trim(),
    phone: phone || '',
    isSeed: false,
  };
  next.kepala_tukang.push(row);
  return { ok: true, state: next, kepala_tukang: row };
}

// Edit/hapus master data hanya untuk baris yang ditambah pengunjung sendiri
// (T10). Baris seed ditolak; hapus juga diblokir bila sudah dipakai transaksi.
export function updateSupplier(state, supplierId, { name, phone, address }) {
  const supplier = getSupplier(state, supplierId);
  if (!supplier) return { ok: false, error: 'Supplier tidak ditemukan' };
  if (!canDeleteRow(supplier)) {
    return { ok: false, error: 'Supplier seed tidak bisa diedit di demo ini' };
  }
  if (!name || !String(name).trim()) {
    return { ok: false, error: 'Nama supplier wajib diisi' };
  }
  const next = cloneState(state);
  const row = next.suppliers.find((s) => s.id === num(supplierId));
  row.name = String(name).trim();
  row.phone = phone || '';
  row.address = address || '';
  return { ok: true, state: next, supplier: row };
}

export function deleteSupplier(state, supplierId) {
  const supplier = getSupplier(state, supplierId);
  if (!supplier) return { ok: false, error: 'Supplier tidak ditemukan' };
  if (!canDeleteRow(supplier)) {
    return { ok: false, error: 'Supplier seed tidak bisa dihapus di demo ini' };
  }
  const referenced = state.purchases.some(
    (p) => p.supplier_id === num(supplierId),
  );
  if (referenced) {
    return {
      ok: false,
      error: 'Supplier sudah dipakai di nota pembelian dan tidak bisa dihapus',
    };
  }
  const next = cloneState(state);
  next.suppliers = next.suppliers.filter((s) => s.id !== num(supplierId));
  return { ok: true, state: next };
}

export function updateKepalaTukang(state, kepalaTukangId, { name, phone }) {
  const kepalaTukang = getKepalaTukang(state, kepalaTukangId);
  if (!kepalaTukang) {
    return { ok: false, error: 'Kepala tukang tidak ditemukan' };
  }
  if (!canDeleteRow(kepalaTukang)) {
    return {
      ok: false,
      error: 'Kepala tukang seed tidak bisa diedit di demo ini',
    };
  }
  if (!name || !String(name).trim()) {
    return { ok: false, error: 'Nama kepala tukang wajib diisi' };
  }
  const next = cloneState(state);
  const row = next.kepala_tukang.find((k) => k.id === num(kepalaTukangId));
  row.name = String(name).trim();
  row.phone = phone || '';
  return { ok: true, state: next, kepala_tukang: row };
}

export function deleteKepalaTukang(state, kepalaTukangId) {
  const kepalaTukang = getKepalaTukang(state, kepalaTukangId);
  if (!kepalaTukang) {
    return { ok: false, error: 'Kepala tukang tidak ditemukan' };
  }
  if (!canDeleteRow(kepalaTukang)) {
    return {
      ok: false,
      error: 'Kepala tukang seed tidak bisa dihapus di demo ini',
    };
  }
  const referenced = state.borongan_contracts.some(
    (c) => c.kepala_tukang_id === num(kepalaTukangId),
  );
  if (referenced) {
    return {
      ok: false,
      error:
        'Kepala tukang sudah dipakai di kontrak borongan dan tidak bisa dihapus',
    };
  }
  const next = cloneState(state);
  next.kepala_tukang = next.kepala_tukang.filter(
    (k) => k.id !== num(kepalaTukangId),
  );
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// CRUD — Template RAB
// ---------------------------------------------------------------------------

export function addTemplate(state, { house_type, description, items }) {
  if (!house_type || !String(house_type).trim()) {
    return { ok: false, error: 'Tipe rumah template wajib diisi' };
  }
  if (getTemplateByType(state, String(house_type).trim())) {
    return { ok: false, error: 'Template untuk tipe rumah ini sudah ada' };
  }
  if (!canAdd(state, 'templates')) {
    return { ok: false, error: 'Batas tambah template per sesi tercapai (maks. 2)' };
  }
  const next = cloneState(state);
  const template = {
    id: nextId(next.rab_templates),
    house_type: String(house_type).trim(),
    description: description || '',
    isSeed: false,
  };
  next.rab_templates.push(template);
  const list = Array.isArray(items) ? items : [];
  for (const item of list) {
    next.rab_template_items.push({
      id: nextId(next.rab_template_items),
      rab_template_id: template.id,
      item_type: item.item_type || 'Material',
      material_id: item.material_id ?? null,
      name: item.name || '',
      quantity: num(item.quantity),
      unit: item.unit || '',
      estimated_price: num(item.estimated_price),
      phase: item.phase || 'Umum',
      work_volume: item.work_volume ?? null,
      work_unit: item.work_unit ?? null,
      isSeed: false,
    });
  }
  return { ok: true, state: next, template };
}

export function updateTemplate(state, templateId, { house_type, description, items }) {
  const template = getTemplate(state, templateId);
  if (!template) return { ok: false, error: 'Template tidak ditemukan' };
  if (!canEditTemplate(template)) {
    return { ok: false, error: 'Template seed tidak bisa diedit di demo ini' };
  }
  const next = cloneState(state);
  const row = next.rab_templates.find((t) => t.id === num(templateId));
  if (house_type !== undefined) {
    const other = next.rab_templates.find(
      (t) => t.id !== num(templateId) && t.house_type === String(house_type).trim(),
    );
    if (other) return { ok: false, error: 'Template untuk tipe rumah ini sudah ada' };
    row.house_type = String(house_type).trim();
  }
  if (description !== undefined) row.description = description;
  if (Array.isArray(items)) {
    next.rab_template_items = next.rab_template_items.filter(
      (i) => i.rab_template_id !== num(templateId),
    );
    for (const item of items) {
      next.rab_template_items.push({
        id: nextId(next.rab_template_items),
        rab_template_id: num(templateId),
        item_type: item.item_type || 'Material',
        material_id: item.material_id ?? null,
        name: item.name || '',
        quantity: num(item.quantity),
        unit: item.unit || '',
        estimated_price: num(item.estimated_price),
        phase: item.phase || 'Umum',
        work_volume: item.work_volume ?? null,
        work_unit: item.work_unit ?? null,
        isSeed: false,
      });
    }
  }
  return { ok: true, state: next, template: row };
}

export function deleteTemplate(state, templateId) {
  const template = getTemplate(state, templateId);
  if (!template) return { ok: false, error: 'Template tidak ditemukan' };
  if (!canDeleteRow(template)) {
    return { ok: false, error: 'Template seed tidak bisa dihapus di demo ini' };
  }
  const next = cloneState(state);
  next.rab_templates = next.rab_templates.filter((t) => t.id !== num(templateId));
  next.rab_template_items = next.rab_template_items.filter(
    (i) => i.rab_template_id !== num(templateId),
  );
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// Borongan — kontrak & pembayaran
// ---------------------------------------------------------------------------

export function addContract(state, { house_id, kepala_tukang_id, work_name, contract_value, status }) {
  if (!house_id || !kepala_tukang_id || !work_name || !String(work_name).trim()) {
    return { ok: false, error: 'Unit, kepala tukang, dan pekerjaan wajib diisi' };
  }
  if (!getHouse(state, house_id)) {
    return { ok: false, error: 'Unit rumah tidak ditemukan' };
  }
  if (!getKepalaTukang(state, kepala_tukang_id)) {
    return { ok: false, error: 'Kepala tukang tidak ditemukan' };
  }
  if (!canAdd(state, 'contracts')) {
    return { ok: false, error: 'Batas buat kontrak per sesi tercapai (maks. 2)' };
  }
  const next = cloneState(state);
  const contract = {
    id: nextId(next.borongan_contracts),
    house_id: num(house_id),
    kepala_tukang_id: num(kepala_tukang_id),
    work_name: String(work_name).trim(),
    contract_value: num(contract_value),
    status: status || 'Aktif',
    created_at: nowStr(),
    isSeed: false,
  };
  next.borongan_contracts.push(contract);
  return { ok: true, state: next, contract };
}

export function addPayment(state, { contract_id, payment_date, amount, description }) {
  if (!contract_id || !payment_date || num(amount) <= 0) {
    return { ok: false, error: 'Kontrak, tanggal, dan jumlah pembayaran wajib diisi' };
  }
  if (!getContract(state, contract_id)) {
    return { ok: false, error: 'Kontrak tidak ditemukan' };
  }
  const next = cloneState(state);
  const payment = {
    id: nextId(next.borongan_payments),
    contract_id: num(contract_id),
    payment_date,
    amount: num(amount),
    description: description || '',
    created_at: nowStr(),
    isSeed: false,
  };
  next.borongan_payments.push(payment);
  return { ok: true, state: next, payment };
}

// ---------------------------------------------------------------------------
// Pembelian — tambah nota (dengan efek stok + mutasi turunan)
// ---------------------------------------------------------------------------

export function recordPurchase(state, { supplier_id, invoice_number, purchase_date, items }) {
  if (
    !supplier_id ||
    !invoice_number ||
    !String(invoice_number).trim() ||
    !purchase_date ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return {
      ok: false,
      error: 'Supplier, Nomor Nota, Tanggal, dan Item belanja wajib diisi',
    };
  }
  if (!getSupplier(state, supplier_id)) {
    return { ok: false, error: 'Supplier tidak ditemukan' };
  }
  if (
    state.purchases.some(
      (p) => p.invoice_number === String(invoice_number).trim(),
    )
  ) {
    return { ok: false, error: 'Nomor nota sudah dipakai' };
  }
  if (!canAdd(state, 'purchases')) {
    return { ok: false, error: 'Batas tambah nota per sesi tercapai (maks. 3)' };
  }
  for (const item of items) {
    const material = getMaterial(state, item.material_id);
    if (!material) return { ok: false, error: 'Material tidak ditemukan' };
    if (num(item.quantity) <= 0 || num(item.price_unit) < 0) {
      return { ok: false, error: 'Jumlah dan harga item wajib diisi dengan benar' };
    }
    const destType = item.destination_type || 'Gudang';
    if (destType === 'Rumah') {
      if (!item.house_id || !getHouse(state, item.house_id)) {
        return { ok: false, error: 'Unit rumah tujuan wajib dipilih' };
      }
    }
  }

  const next = cloneState(state);
  const totalAmount = items.reduce(
    (sum, i) => sum + num(i.quantity) * num(i.price_unit),
    0,
  );
  const purchase = {
    id: nextId(next.purchases),
    supplier_id: num(supplier_id),
    invoice_number: String(invoice_number).trim(),
    purchase_date,
    total_amount: totalAmount,
    created_at: nowStr(),
    isSeed: false,
  };
  next.purchases.push(purchase);

  for (const item of items) {
    const qty = num(item.quantity);
    const priceUnit = num(item.price_unit);
    const destType = item.destination_type || 'Gudang';
    const houseId = destType === 'Rumah' ? num(item.house_id) : null;
    const purchaseItem = {
      id: nextId(next.purchase_items),
      purchase_id: purchase.id,
      material_id: num(item.material_id),
      quantity: qty,
      price_unit: priceUnit,
      destination_type: destType,
      house_id: houseId,
      qty_remaining: destType === 'Gudang' ? qty : 0,
      isSeed: false,
    };
    next.purchase_items.push(purchaseItem);

    if (destType === 'Gudang') {
      adjustWarehouseStock(next, item.material_id, qty);
      next.material_mutations.push({
        id: nextId(next.material_mutations),
        material_id: num(item.material_id),
        type: 'Beli-Gudang',
        quantity: qty,
        source_house_id: null,
        destination_house_id: null,
        price_unit: priceUnit,
        mutation_date: purchase_date,
        reference_id: purchaseItem.id,
        created_at: nowStr(),
        isSeed: false,
      });
    } else {
      adjustHouseMaterialStock(next, houseId, item.material_id, qty);
      next.material_mutations.push({
        id: nextId(next.material_mutations),
        material_id: num(item.material_id),
        type: 'Beli-Rumah',
        quantity: qty,
        source_house_id: null,
        destination_house_id: houseId,
        price_unit: priceUnit,
        mutation_date: purchase_date,
        reference_id: purchaseItem.id,
        created_at: nowStr(),
        isSeed: false,
      });
    }
  }
  return { ok: true, state: next, purchase_id: purchase.id, total_amount: totalAmount };
}

export function deletePurchase(state, purchaseId) {
  const purchase = getPurchase(state, purchaseId);
  if (!purchase) return { ok: false, error: 'Pembelian tidak ditemukan' };
  if (!canDeleteRow(purchase)) {
    return { ok: false, error: 'Nota seed tidak bisa dihapus di demo ini' };
  }
  // Hanya hapus baris; stok yang sudah ditambah nota itu TIDAK di-rollback.
  const next = cloneState(state);
  next.purchases = next.purchases.filter((p) => p.id !== num(purchaseId));
  next.purchase_items = next.purchase_items.filter(
    (i) => i.purchase_id !== num(purchaseId),
  );
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// Mutasi — catat mutasi (dengan efek stok & validasi)
// ---------------------------------------------------------------------------

export function recordMutation(
  state,
  { items, type, source_house_id, destination_house_id, mutation_date },
) {
  if (!type || !mutation_date || !Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'Data mutasi tidak lengkap' };
  }
  if (type === 'Beli-Gudang' || type === 'Beli-Rumah') {
    return {
      ok: false,
      error: 'Mutasi pembelian dicatat lewat tambah nota pembelian',
    };
  }
  if (!['Keluar-Rumah', 'Retur-Gudang', 'Pindah-Rumah', 'Opname-Penyesuaian'].includes(type)) {
    return { ok: false, error: 'Tipe mutasi tidak dikenali' };
  }
  if (type === 'Keluar-Rumah' && !destination_house_id) {
    return { ok: false, error: 'Unit rumah tujuan wajib dipilih' };
  }
  if (type === 'Retur-Gudang' && !source_house_id) {
    return { ok: false, error: 'Unit rumah asal wajib dipilih untuk retur' };
  }
  if (type === 'Pindah-Rumah') {
    if (
      !source_house_id ||
      !destination_house_id ||
      num(source_house_id) === num(destination_house_id)
    ) {
      return { ok: false, error: 'Rumah asal dan tujuan harus dipilih dan berbeda' };
    }
  }
  if (!canAdd(state, 'mutations')) {
    return { ok: false, error: 'Batas catat mutasi per sesi tercapai (maks. 5)' };
  }

  // Validasi semua item dulu sebelum mengubah apa pun.
  for (const item of items) {
    const material = getMaterial(state, item.material_id);
    if (!material) return { ok: false, error: 'Material tidak ditemukan' };
    if (type === 'Opname-Penyesuaian') {
      const diff = num(item.difference);
      if (!diff) {
        return { ok: false, error: 'Selisih opname tidak boleh 0' };
      }
      if (diff < 0 && getWarehouseStock(state, item.material_id) < Math.abs(diff)) {
        return {
          ok: false,
          error: `Stok gudang tidak mencukupi untuk ${material.name}`,
        };
      }
    } else {
      const qty = num(item.quantity);
      if (!qty || qty <= 0) {
        return { ok: false, error: 'Material dan jumlah wajib diisi' };
      }
      if (type === 'Keluar-Rumah') {
        if (getWarehouseStock(state, item.material_id) < qty) {
          return {
            ok: false,
            error: `Stok gudang tidak mencukupi untuk ${material.name}. Stok: ${getWarehouseStock(state, item.material_id)}, Diminta: ${qty}`,
          };
        }
      } else if (type === 'Retur-Gudang' || type === 'Pindah-Rumah') {
        if (getHouseMaterialStock(state, source_house_id, item.material_id) < qty) {
          return {
            ok: false,
            error: `Stok unit tidak mencukupi untuk ${material.name}`,
          };
        }
      }
    }
  }

  const next = cloneState(state);
  const createdIds = [];
  for (const item of items) {
    const material = getMaterial(next, item.material_id);
    // Penyederhanaan FIFO: harga memakai default_price material.
    const priceUnit = num(material.default_price);
    const quantity =
      type === 'Opname-Penyesuaian' ? Math.abs(num(item.difference)) : num(item.quantity);

    if (type === 'Keluar-Rumah') {
      adjustWarehouseStock(next, item.material_id, -quantity);
      adjustHouseMaterialStock(next, destination_house_id, item.material_id, quantity);
    } else if (type === 'Retur-Gudang') {
      adjustWarehouseStock(next, item.material_id, quantity);
      adjustHouseMaterialStock(next, source_house_id, item.material_id, -quantity);
    } else if (type === 'Pindah-Rumah') {
      adjustHouseMaterialStock(next, source_house_id, item.material_id, -quantity);
      adjustHouseMaterialStock(next, destination_house_id, item.material_id, quantity);
    } else if (type === 'Opname-Penyesuaian') {
      adjustWarehouseStock(
        next,
        item.material_id,
        num(item.difference) < 0 ? -quantity : quantity,
      );
    }

    const mutation = {
      id: nextId(next.material_mutations),
      material_id: num(item.material_id),
      type,
      quantity,
      source_house_id:
        type === 'Retur-Gudang' || type === 'Pindah-Rumah'
          ? num(source_house_id)
          : null,
      destination_house_id:
        type === 'Keluar-Rumah' || type === 'Pindah-Rumah'
          ? num(destination_house_id)
          : null,
      price_unit: priceUnit,
      mutation_date,
      reference_id: null,
      created_at: nowStr(),
      isSeed: false,
    };
    next.material_mutations.push(mutation);
    createdIds.push(mutation.id);
  }
  return { ok: true, state: next, mutation_ids: createdIds };
}

export function deleteMutation(state, mutationId) {
  const mutation = state.material_mutations.find((m) => m.id === num(mutationId));
  if (!mutation) return { ok: false, error: 'Mutasi tidak ditemukan' };
  if (!canDeleteRow(mutation)) {
    return { ok: false, error: 'Mutasi seed tidak bisa dihapus di demo ini' };
  }
  // Hanya hapus baris; stok TIDAK di-rollback.
  const next = cloneState(state);
  next.material_mutations = next.material_mutations.filter(
    (m) => m.id !== num(mutationId),
  );
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// Opname pemakaian material (MaterialOpname)
// ---------------------------------------------------------------------------

export function recordUsage(
  state,
  houseId,
  { items, phase, usage_date, work_volume, work_unit },
) {
  const house = getHouse(state, houseId);
  if (!house) return { ok: false, error: 'Unit rumah tidak ditemukan' };
  if (!phase || !usage_date || !Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'Data tidak lengkap' };
  }
  for (const item of items) {
    const material = getMaterial(state, item.material_id);
    if (!material) return { ok: false, error: 'Material tidak ditemukan' };
    const qty = num(item.quantity);
    if (!qty || qty <= 0) {
      return { ok: false, error: 'Material dan jumlah valid wajib diisi' };
    }
    if (getHouseMaterialStock(state, houseId, item.material_id) < qty) {
      return {
        ok: false,
        error: 'Stok lapangan tidak mencukupi untuk salah satu material',
      };
    }
  }

  const next = cloneState(state);
  const finalVolume = work_volume ? num(work_volume) : null;
  const finalUnit = work_unit ? String(work_unit).trim() : null;
  // Satu timestamp untuk semua item dalam satu pencatatan, agar volume
  // progres per fase+tanggal tidak digandakan di analisis koefisien.
  const createdAt = nowStr();
  for (const item of items) {
    const qty = num(item.quantity);
    adjustHouseMaterialStock(next, houseId, item.material_id, -qty);
    next.material_usage_logs.push({
      id: nextId(next.material_usage_logs),
      house_id: num(houseId),
      material_id: num(item.material_id),
      phase,
      quantity_used: qty,
      usage_date,
      notes: item.notes || '',
      work_volume: finalVolume,
      work_unit: finalUnit,
      created_at: createdAt,
      isSeed: false,
    });
  }
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// Sync RAB dari template (meniru endpoint sync-rab di API asli)
// ---------------------------------------------------------------------------

export function syncRabFromTemplate(state, houseId) {
  const house = getHouse(state, houseId);
  if (!house) return { ok: false, error: 'Unit rumah tidak ditemukan' };
  const template = getTemplateByType(state, house.type);
  if (!template) {
    return { ok: false, error: `Master template RAB untuk tipe '${house.type}' belum ada` };
  }
  const templateItems = state.rab_template_items.filter(
    (i) => i.rab_template_id === template.id,
  );
  if (templateItems.length === 0) {
    return { ok: false, error: 'Master template RAB masih kosong' };
  }
  const next = cloneState(state);
  copyTemplateItemsToHouse(next, houseId, template.id);
  return { ok: true, state: next };
}

// ---------------------------------------------------------------------------
// Export RAB dari aktual (meniru endpoint export-rab di API asli)
// ---------------------------------------------------------------------------

export function exportRabFromActual(state, houseId, templateName) {
  const house = getHouse(state, houseId);
  if (!house) return { ok: false, error: 'Unit rumah tidak ditemukan' };
  if (!templateName || !String(templateName).trim()) {
    return { ok: false, error: 'Nama template wajib diisi' };
  }
  const newHouseType = `${house.type} (${String(templateName).trim()})`;
  if (getTemplateByType(state, newHouseType)) {
    return { ok: false, error: 'Template dengan tipe rumah ini sudah ada' };
  }
  // Guard export kosong (T11): tanpa log pemakaian dan tanpa kontrak,
  // template hasil export akan kosong, jadi tolak sebelum batas sesi terpakai.
  const hasActual =
    state.material_usage_logs.some((l) => l.house_id === num(houseId)) ||
    state.borongan_contracts.some((c) => c.house_id === num(houseId));
  if (!hasActual) {
    return {
      ok: false,
      error:
        'Export RAB belum bisa dilakukan: unit ini belum punya log pemakaian material atau kontrak borongan, jadi template hasil export akan kosong.',
    };
  }
  if (!canAdd(state, 'exportedTemplates')) {
    return {
      ok: false,
      error: 'Batas export RAB per sesi tercapai (maks. 2)',
    };
  }

  const next = cloneState(state);
  const template = {
    id: nextId(next.rab_templates),
    house_type: newHouseType,
    description: `Template otomatis dari aktual Blok ${house.block_number}`,
    isSeed: false,
    fromExport: true,
  };
  next.rab_templates.push(template);

  // (a) Agregasi usage logs per (fase, material): qty total, harga default.
  // work_volume/work_unit per fase = volume maksimum usage logs fase itu.
  const logs = next.material_usage_logs.filter((l) => l.house_id === num(houseId));
  const phaseVolume = {};
  for (const log of logs) {
    const phase = log.phase || 'Umum';
    const vol = num(log.work_volume);
    if (vol > 0) {
      if (!phaseVolume[phase] || vol > phaseVolume[phase].vol) {
        phaseVolume[phase] = { vol, unit: log.work_unit || null };
      }
    }
  }
  const materialAgg = {};
  for (const log of logs) {
    const key = `${log.phase || 'Umum'}::${log.material_id}`;
    if (!materialAgg[key]) {
      materialAgg[key] = {
        phase: log.phase || 'Umum',
        material_id: log.material_id,
        total_qty: 0,
      };
    }
    materialAgg[key].total_qty += num(log.quantity_used);
  }
  for (const agg of Object.values(materialAgg)) {
    const material = getMaterial(next, agg.material_id);
    if (!material) continue;
    const phaseVol = phaseVolume[agg.phase] || { vol: null, unit: null };
    next.rab_template_items.push({
      id: nextId(next.rab_template_items),
      rab_template_id: template.id,
      item_type: 'Material',
      material_id: agg.material_id,
      name: material.name,
      quantity: agg.total_qty,
      unit: material.unit,
      estimated_price: num(material.default_price),
      phase: agg.phase,
      work_volume: phaseVol.vol,
      work_unit: phaseVol.unit,
      isSeed: false,
    });
  }

  // (b) Agregasi kontrak borongan per work_name menjadi item Tenaga Kerja.
  const laborAgg = {};
  for (const contract of next.borongan_contracts.filter(
    (c) => c.house_id === num(houseId),
  )) {
    const key = contract.work_name;
    laborAgg[key] = (laborAgg[key] || 0) + num(contract.contract_value);
  }
  for (const [workName, amount] of Object.entries(laborAgg)) {
    next.rab_template_items.push({
      id: nextId(next.rab_template_items),
      rab_template_id: template.id,
      item_type: 'Tenaga Kerja',
      material_id: null,
      name: `Upah Borongan ${workName}`,
      quantity: 1,
      unit: 'Ls',
      estimated_price: amount,
      phase: workName,
      work_volume: null,
      work_unit: null,
      isSeed: false,
    });
  }

  return { ok: true, state: next, template_id: template.id };
}

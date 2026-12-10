// Hook React untuk demo store. Semua halaman memakai hook ini (T3–T6).
// Store tinggal di sessionStorage (sumber eksternal), jadi dibaca lewat
// useSyncExternalStore: render server memakai snapshot null (loading),
// setelah hydration client membaca state tersimpan dan me-render ulang.
// Pola ini menghindari mismatch SSR/hydration — sama seperti halaman
// sekarang yang menampilkan spinner saat `loading`.
//
// update(fn): fn menerima state saat ini dan mengembalikan salah satu:
//   - state baru (hasil fungsi CRUD yang ok), atau
//   - { ok: false, error } dari fungsi store.
// Mengembalikan null bila berhasil, atau string error bila gagal.

'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { loadState, saveState } from './demo-store';

let cachedState = null;
const listeners = new Set();

function getSnapshot() {
  if (cachedState === null) cachedState = loadState();
  return cachedState;
}

function getServerSnapshot() {
  return null;
}

function subscribe(callback) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function emitChange() {
  listeners.forEach((callback) => callback());
}

export function useDemoStore() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const update = useCallback((fn) => {
    const prev = cachedState === null ? loadState() : cachedState;
    if (!prev) return 'Data demo belum siap';
    const result = fn(prev);
    if (result && result.ok === false) {
      return result.error || 'Gagal memproses data';
    }
    const next = result && result.state !== undefined ? result.state : result;
    if (!next || next === prev) return null;
    cachedState = next;
    saveState(next);
    emitChange();
    return null;
  }, []);

  return { state, loading: state === null, update };
}

export default useDemoStore;

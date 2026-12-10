// Modal fitur terkunci (Model A) — mengikuti gaya modal Tailwind yang sudah
// ada di project ini. Dipakai semua tombol terkunci di demo.
'use client';

import React, { useEffect } from 'react';
import { Lock, X, Mail } from 'lucide-react';

const MAILTO =
  'mailto:hello.adityailham@gmail.com?subject=Permintaan Akses Penuh Demo Estate Developer (CCMS)';

export default function LockedFeatureModal({ featureTitle, description, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl relative">
        <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-black text-slate-900 text-center mb-2">
          {featureTitle || 'Fitur Terkunci'}
        </h3>
        <p className="text-sm text-slate-500 text-center mb-6">
          {description ||
            'Fitur ini tidak tersedia di versi demo terbatas. Hubungi pemilik untuk akses penuh ke sistem Estate Developer (CCMS).'}
        </p>

        <div className="flex flex-col gap-2.5">
          <a
            href={MAILTO}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-2"
          >
            <Mail className="w-4 h-4" />
            <span>Minta Akses Penuh</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition flex items-center justify-center gap-2"
          >
            <X className="w-4 h-4" />
            <span>Tutup</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// Badge "Demo" — label saja, klik tidak melakukan apa-apa (bukan tombol).
// Ditempatkan di Sidebar/TopNav di T7.
'use client';

import React from 'react';

export default function DemoBadge() {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase tracking-wider border border-amber-200">
      Demo
    </span>
  );
}

"use client";
import React from 'react';
import Calendar from '../analitik/Calendar';

export default function PenjadwalanPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold mb-2">Penjadwalan</h1>
      <p className="text-gray-500 mb-6">Atur tugas harian Anda dan lihat kuota kerja per hari</p>

      <Calendar />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import {
  CheckSquare,
  Target,
  Clock,
  AlertCircle,
} from "lucide-react";
import { useAnalitik } from "../context/AnalitikContext";

export default function Dashboard() {
  const { summary, setSummary } = useAnalitik();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalitik = async () => {
      try {
        const token = localStorage.getItem("access_token");
        if (!token) return;

        const res = await axios.get(
          "http://127.0.0.1:8000/api/analitikTask",
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          }
        );

        const s = res.data.summary;

        setSummary({
          total: s.total_tasks,
          selesai: s.done_tasks,
          dikerjakan: s.in_progress,
          terlambat: s.overdue_tasks,
          progress: s.progress_percent,
        });
      } catch (error) {
        console.error("Gagal mengambil data analitik:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalitik();
  }, [setSummary]);

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  const total = summary.total;
  const selesai = summary.selesai;
  const sedang = summary.dikerjakan;
  const terlambat = summary.terlambat;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Title */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Dashboard Overview</h1>
        <p className="text-gray-500 mt-1">
          Ringkasan aktivitas dan progres tugas Anda
        </p>
      </div>

      {/* Statistik cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg p-6 shadow border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm text-gray-500">Total Tugas</p>
              <h2 className="text-2xl font-bold text-gray-900">
                {loading ? '-' : total}
              </h2>
              <p className="text-xs text-blue-500 mt-2">Semua tugas yang ada</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-full">
              <CheckSquare className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-green-50 rounded-lg p-6 shadow border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm text-green-700">Selesai</p>
              <h2 className="text-2xl font-bold text-green-700">
                {loading ? '-' : selesai}
              </h2>
              <p className="text-xs text-green-600 mt-2">
                {summary.progress_percent}% dari total
              </p>
            </div>
            <div className="bg-green-100 p-3 rounded-full">
              <Target className="w-6 h-6 text-green-700" />
            </div>
          </div>
        </div>

        <div className="bg-orange-50 rounded-lg p-6 shadow border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm text-orange-700">Dikerjakan</p>
              <h2 className="text-2xl font-bold text-orange-700">
                {loading ? '-' : sedang}
              </h2>
              <p className="text-xs text-orange-600 mt-2">
                Sedang dalam progres
              </p>
            </div>
            <div className="bg-orange-100 p-3 rounded-full">
              <Clock className="w-6 h-6 text-orange-700" />
            </div>
          </div>
        </div>

        <div className="bg-red-50 rounded-lg p-6 shadow border">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm text-red-700">Terlambat</p>
              <h2 className="text-2xl font-bold text-red-700">
                {loading ? '-' : terlambat}
              </h2>
              <p className="text-xs text-red-600 mt-2">
                Perlu perhatian segera
              </p>
            </div>
            <div className="bg-red-100 p-3 rounded-full">
              <AlertCircle className="w-6 h-6 text-red-700" />
            </div>
          </div>
        </div>
      </div>

      {/* Action cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="bg-white rounded-lg p-6 shadow border">
          <h3 className="font-semibold text-lg">Kelola Tugas</h3>
          <p className="text-sm text-gray-500 mt-2">
            Tambah, edit, dan kelola semua tugas Anda
          </p>
          <div className="mt-4">
            <Link
              href="/tugas"
              className="inline-block bg-slate-900 text-white px-4 py-2 rounded-md"
            >
              Buka Kelola Tugas
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow border">
          <h3 className="font-semibold text-lg">Lihat Analitik</h3>
          <p className="text-sm text-gray-500 mt-2">
            Pantau produktivitas dan progres tugas
          </p>
          <div className="mt-4">
            <Link
              href="/analitik"
              className="inline-block border border-slate-200 px-4 py-2 rounded-md"
            >
              Buka Analitik
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow border">
          <h3 className="font-semibold text-lg">Saran Penjadwalan</h3>
          <p className="text-sm text-gray-500 mt-2">
            Dapatkan rekomendasi urutan pengerjaan tugas
          </p>
          <div className="mt-4">
            <Link
              href="/penjadwalan"
              className="inline-block border border-slate-200 px-4 py-2 rounded-md"
            >
              Lihat Saran
            </Link>
          </div>
        </div>
      </div>

      {/* Welcome banner */}
      <div className="rounded-lg p-8 mb-12 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg">
        <h2 className="text-2xl font-bold">Selamat datang di WorkRadar!</h2>
        <p className="mt-2">
          Platform manajemen tugas yang membantu Anda tetap produktif dan terorganisir
        </p>
        <ul className="mt-4 space-y-2 list-disc list-inside">
          <li>✨ Kelola tugas dengan mudah dan efisien</li>
          <li>📊 Pantau progres dengan analitik real-time</li>
          <li>🧭 Dapatkan saran penjadwalan cerdas</li>
        </ul>
      </div>
    </div>
  );
}

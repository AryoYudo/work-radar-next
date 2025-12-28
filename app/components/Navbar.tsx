"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ListChecks,
  BarChart3,
  Calendar,
  LogOut,
} from "lucide-react";
import { useTugas } from "../context/TugasContext";
import { useAnalitik } from "../context/AnalitikContext";

export default function Navbar() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { tugasList, setTugasList } = useTugas();
  const { summary } = useAnalitik(); // 🔥 AMBIL DARI CONTEXT


  const counts = {
    selesai: tugasList.filter((t) => t.status === "Selesai").length,
    dikerjakan: tugasList.filter(
      (t) => t.status === "Sedang dikerjakan"
    ).length,
    terlambat: tugasList.filter((t) => t.status === "Terlambat").length,
  };

  function isActive(path: string) {
    if (path === "/") return pathname === "/";
    return pathname.startsWith(path);
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    setTugasList([]); // bersihin context
    router.push("/");
  }

  return (
    <header className="bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-md">
              <LayoutDashboard className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <div className="text-lg font-semibold text-blue-700">
                WorkRadar
              </div>
              <div className="text-sm text-gray-500">
                Task Management Dashboard
              </div>
            </div>
          </div>

          {/* Status + Logout */}
          <div className="hidden md:flex items-center gap-6">
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 block" />
                {summary.selesai} Selesai
              </span>

              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500 block" />
                {summary.dikerjakan} Dikerjakan
              </span>

              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 block" />
                {summary.terlambat} Terlambat
              </span>
            </div>


            {/* 🔥 LOGOUT */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-sm text-red-600 hover:bg-red-50 px-3 py-2 rounded-md transition"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-transparent">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex items-center justify-center h-14">
            <div className="inline-flex items-center gap-3 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-lg shadow-sm">
              <Link
                href="/dashboard"
                className={`px-6 py-2 rounded-md text-sm flex items-center gap-2 ${isActive("/dashboard")
                  ? "bg-white shadow-sm text-gray-800"
                  : "text-gray-600 hover:bg-white/50"
                  }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </Link>

              <Link
                href="/tugas"
                className={`mx-2 px-6 py-2 rounded-md text-sm flex items-center gap-2 ${isActive("/tugas")
                  ? "bg-white shadow-sm text-gray-800"
                  : "text-gray-600 hover:bg-white/50"
                  }`}
              >
                <ListChecks className="w-4 h-4" />
                Kelola Tugas
              </Link>

              <Link
                href="/analitik"
                className={`mx-2 px-6 py-2 rounded-md text-sm flex items-center gap-2 ${isActive("/analitik")
                  ? "bg-white shadow-sm text-gray-800"
                  : "text-gray-600 hover:bg-white/50"
                  }`}
              >
                <BarChart3 className="w-4 h-4" />
                Analitik
              </Link>

              <Link
                href="/penjadwalan"
                className={`ml-2 px-6 py-2 rounded-md text-sm flex items-center gap-2 ${isActive("/penjadwalan")
                  ? "bg-white shadow-sm text-gray-800"
                  : "text-gray-600 hover:bg-white/50"
                  }`}
              >
                <Calendar className="w-4 h-4" />
                Penjadwalan
              </Link>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
}

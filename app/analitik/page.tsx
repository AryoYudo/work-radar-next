"use client";
import React, { useEffect, useState } from "react";
import axios from "axios";

type Summary = {
  total_tasks: number;
  done_tasks: number;
  in_progress: number;
  overdue_tasks: number;
  progress_percent: number;
};

type PriorityDistribution = {
  high: number;
  medium: number;
  low: number;
};

type WeeklyTrend = {
  week_1: number;
  week_2: number;
  week_3: number;
  week_4: number;
};

export default function AnalitikPage() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [priority, setPriority] = useState<PriorityDistribution | null>(null);
  const [weeks, setWeeks] = useState<number[]>([0, 0, 0, 0]);
  const [insight, setInsight] = useState<string>("");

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

        const data = res.data;

        setSummary(data.summary);
        setPriority(data.priority_distribution);
        setWeeks([
          data.weekly_trend.week_1,
          data.weekly_trend.week_2,
          data.weekly_trend.week_3,
          data.weekly_trend.week_4,
        ]);
        setInsight(data.insight);
      } catch (err) {
        console.error("Gagal load analitik", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalitik();
  }, []);

  if (loading) return <div className="p-6">Loading...</div>;
  if (!summary || !priority) return <div className="p-6">Data tidak tersedia</div>;

  const statusCounts = [
    summary.total_tasks -
    (summary.done_tasks +
      summary.in_progress +
      summary.overdue_tasks),
    summary.in_progress,
    summary.done_tasks,
    summary.overdue_tasks,
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold mb-2">Analitik Tugas</h1>
      <p className="text-gray-500 mb-6">
        Pantau produktivitas dan progres tugas Anda
      </p>

      {/* STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <Stat title="Total Tugas" value={summary.total_tasks} />
        <Stat title="Tugas Selesai" value={summary.done_tasks} color="green" />
        <Stat title="Sedang Dikerjakan" value={summary.in_progress} color="orange" />
        <Stat title="Terlambat" value={summary.overdue_tasks} color="red" />
      </div>

      {/* PROGRESS */}
      <div className="bg-white rounded-lg p-6 shadow border mb-6">
        <h3 className="text-lg font-semibold">Progres Keseluruhan</h3>
        <div className="mt-4">
          <div className="w-full bg-gray-100 h-4 rounded-full overflow-hidden">
            <div
              className="h-4 bg-blue-500"
              style={{ width: `${summary.progress_percent}%` }}
            />
          </div>
          <div className="text-sm text-gray-500 mt-2">
            {summary.progress_percent}% dari total tugas
          </div>
        </div>
      </div>

      {/* DISTRIBUSI */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* STATUS PIE */}
        <div className="bg-white rounded-lg p-6 shadow border">
          <h3 className="text-lg font-semibold mb-4">Distribusi Status</h3>
          <PieChart data={statusCounts} />
        </div>

        {/* PRIORITY BAR */}
        <div className="bg-white rounded-lg p-6 shadow border">
          <h3 className="text-lg font-semibold mb-4">Distribusi Prioritas</h3>
          <Bar label="Tinggi" value={priority.high} />
          <Bar label="Sedang" value={priority.medium} />
          <Bar label="Rendah" value={priority.low} />
        </div>
      </div>

      {/* WEEKLY */}
      <div className="bg-white rounded-lg p-6 shadow border mb-6">
        <h3 className="text-lg font-semibold mb-4">Tren Mingguan</h3>
        <div className="flex items-end gap-6 h-48">
          {weeks.map((v, i) => (
            <div key={i} className="flex-1 flex flex-col items-center">
              <div
                className="w-full bg-blue-500 rounded-t"
                style={{ height: `${v * 24 + 8}px` }}
              />
              <span className="mt-2 text-sm text-gray-500">
                Minggu {i + 1}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* INSIGHT */}
      <div className="bg-blue-50 p-6 rounded shadow">
        <h3 className="text-lg font-semibold text-blue-700">Insight</h3>
        <p className="text-blue-700 mt-2">{insight}</p>
      </div>
    </div>
  );
}

/* ================= COMPONENT KECIL ================= */

function Stat({
  title,
  value,
  color = "gray",
}: {
  title: string;
  value: number;
  color?: string;
}) {
  const colors: any = {
    gray: "text-gray-800",
    green: "text-green-600",
    orange: "text-orange-600",
    red: "text-red-600",
  };
  return (
    <div className="bg-white rounded-lg p-6 shadow border">
      <p className="text-sm text-gray-500">{title}</p>
      <h3 className={`text-2xl font-bold mt-2 ${colors[color]}`}>
        {value}
      </h3>
    </div>
  );
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm mb-1">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="w-full bg-gray-200 h-3 rounded">
        <div
          className="h-3 bg-blue-500 rounded"
          style={{ width: `${value * 20}px` }}
        />
      </div>
    </div>
  );
}

function PieChart({ data }: { data: number[] }) {
  const total = data.reduce((a, b) => a + b, 0) || 1;
  let angleStart = -Math.PI / 2;
  const cx = 110,
    cy = 80,
    r = 60;
  const colors = ["#9ca3af", "#3b82f6", "#10b981", "#ef4444"];

  return (
    <svg width="220" height="160">
      {data.map((c, idx) => {
        const angle = (c / total) * Math.PI * 2;
        const x1 = cx + r * Math.cos(angleStart);
        const y1 = cy + r * Math.sin(angleStart);
        angleStart += angle;
        const x2 = cx + r * Math.cos(angleStart);
        const y2 = cy + r * Math.sin(angleStart);
        const large = angle > Math.PI ? 1 : 0;
        const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
        return <path key={idx} d={d} fill={colors[idx]} />;
      })}
    </svg>
  );
}

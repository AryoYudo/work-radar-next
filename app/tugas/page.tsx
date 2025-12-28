"use client";
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useTugas } from "../context/TugasContext";

type FormTugas = {
  judul: string;
  deadline: string;
  prioritas: "Tinggi" | "Sedang" | "Rendah";
  start_time: string;
  end_time: string;
  is_recurring: boolean;
  days: number[];
};

type ApiTugas = {
  id: number;
  title: string;
  start_time: string;
  end_time: string;
  priority: string;
  is_recurring: boolean;
  is_done: boolean;
  deadline: string;
};

export default function TugasPage() {
  const { tugasList, setTugasList } = useTugas();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const [form, setForm] = useState<FormTugas>({
    judul: "",
    deadline: "",
    prioritas: "Tinggi",
    start_time: "",
    end_time: "",
    is_recurring: false,
    days: [],
  });

  // ======================
  // GET DATA
  // ======================
  const fetchData = () => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    axios
      .get("http://127.0.0.1:8000/api/listData", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        const list = res.data?.data || [];
        const formatted = list.map((item: ApiTugas) => ({
          id: item.id,
          judul: item.title,
          deadline: item.deadline,
          prioritas:
            item.priority === "high"
              ? "Tinggi"
              : item.priority === "medium"
                ? "Sedang"
                : "Rendah",
          status: item.is_done ? "Selesai" : "Belum selesai",
          start_time: item.start_time,
          end_time: item.end_time,
          is_recurring: item.is_recurring,
          total_duration: calculateDuration(item.start_time, item.end_time),
        }));

        setTugasList(formatted);
      });
  };

  useEffect(fetchData, []);

  function calculateDuration(start: string, end: string) {
    const [sH, sM] = start.split(":").map(Number);
    const [eH, eM] = end.split(":").map(Number);
    let h = eH - sH;
    let m = eM - sM;
    if (m < 0) {
      h--;
      m += 60;
    }
    return `${h}h ${m}m`;
  }

  // ======================
  // POST DATA
  // ======================
  function handleEdit(tugas: any) {
    setForm({
      judul: tugas.judul,
      deadline: tugas.deadline || "",
      prioritas: tugas.prioritas,
      start_time: tugas.start_time || "",
      end_time: tugas.end_time || "",
      is_recurring: tugas.is_recurring || false,
      days: tugas.days || [],
    });

    setEditId(tugas.id);
    setShowForm(true);
  }
  function handleAddOrEdit(e: React.FormEvent) {
    e.preventDefault();

    const token = localStorage.getItem("access_token");
    if (!token) return;

    const payload: any = {
      title: form.judul,
      start_time: form.start_time,
      end_time: form.end_time,
      priority:
        form.prioritas === "Tinggi"
          ? "high"
          : form.prioritas === "Sedang"
            ? "medium"
            : "low",
      is_recurring: form.is_recurring,
    };

    if (form.is_recurring) {
      payload.days = form.days;
    } else {
      payload.date = form.deadline;
    }

    // 🔥 BEDA ADD vs EDIT
    const request = editId
      ? axios.put(
        `http://127.0.0.1:8000/api/updateTask/${editId}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      : axios.post(
        "http://127.0.0.1:8000/api/tasks",
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

    request
      .then(() => {
        fetchData(); // refresh list
        resetForm();
      })
      .catch((err) => console.log(err));
  }



  function handleDelete(id: number) {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    axios
      .delete(`http://127.0.0.1:8000/api/deleteTasks/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      .then(() => {
        setTugasList((prev) => prev.filter((t) => t.id !== id));
      })
      .catch((err) => console.log(err));
  }
  function handleMarkDone(id: number) {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    axios
      .put(
        `http://127.0.0.1:8000/api/updateStatus/${id}/done`,
        { is_done: true },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )
      .then(() => {
        setTugasList((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, status: "Selesai" } : t
          )
        );
      })
      .catch((err) => console.log(err));
  }


  function resetForm() {
    setForm({
      judul: "",
      deadline: "",
      prioritas: "Tinggi",
      start_time: "",
      end_time: "",
      is_recurring: false,
      days: [],
    });
    setShowForm(false);
    setEditId(null);
  }

  function toggleDay(day: number) {
    setForm((f) => ({
      ...f,
      days: f.days.includes(day)
        ? f.days.filter((d) => d !== day)
        : [...f.days, day],
    }));
  }

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold mb-6 text-blue-700">
        Mengelola Tugas
      </h1>
      <button
        className="bg-blue-600 text-white px-4 py-2 rounded mb-4"
        onClick={() => setShowForm(true)}
      >
        + Tambah Tugas
      </button>

      {showForm && (
        <form className="mb-6 bg-white p-4 rounded shadow" onSubmit={handleAddOrEdit}>
          <div className="grid grid-cols-3 gap-4">
            <input
              className="border px-2 py-2 rounded"
              placeholder="Judul"
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
              required
            />

            <input
              type="time"
              className="border px-2 py-2 rounded"
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              required
            />

            <input
              type="time"
              className="border px-2 py-2 rounded"
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              required
            />

            <select
              className="border px-2 py-2 rounded"
              value={form.prioritas}
              onChange={(e) =>
                setForm({ ...form, prioritas: e.target.value as any })
              }
            >
              <option>Tinggi</option>
              <option>Sedang</option>
              <option>Rendah</option>
            </select>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_recurring}
                onChange={(e) =>
                  setForm({ ...form, is_recurring: e.target.checked })
                }
              />
              Recurring
            </label>

            {!form.is_recurring && (
              <input
                type="date"
                className="border px-2 py-2 rounded"
                value={form.deadline}
                onChange={(e) =>
                  setForm({ ...form, deadline: e.target.value })
                }
                required
              />
            )}
          </div>

          {form.is_recurring && (
            <div className="flex gap-2 mt-3">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`px-3 py-1 rounded border ${form.days.includes(d)
                    ? "bg-blue-600 text-white"
                    : ""
                    }`}
                  onClick={() => toggleDay(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <button className="bg-blue-600 text-white px-4 py-2 rounded">
              Simpan
            </button>
            <button
              type="button"
              className="bg-gray-200 px-4 py-2 rounded"
              onClick={resetForm}
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="w-full table-auto">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-3 text-left">Judul Tugas</th>
              <th className="p-3 text-left">Deadline</th>
              <th className="p-3 text-left">Prioritas</th>
              <th className="p-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {tugasList.map(tugas => (
              <tr key={tugas.id} className="border-t">
                <td className="p-3">{tugas.judul}</td>
                <td className="p-3">{tugas.deadline || '-'}</td>
                <td className="p-3">{tugas.prioritas || '-'}</td>
                <td className="p-3 text-center">
                  <button className="text-sm bg-yellow-300 px-2 py-1 rounded mr-2" onClick={() => handleEdit(tugas)}>Edit</button>
                  <button className="text-sm bg-red-500 text-white px-2 py-1 rounded mr-2" onClick={() => handleDelete(tugas.id)}>Hapus</button>
                  {tugas.status !== 'Selesai' && (
                    <button className="text-sm bg-green-500 text-white px-2 py-1 rounded" onClick={() => handleMarkDone(tugas.id)}>Tandai Selesai</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
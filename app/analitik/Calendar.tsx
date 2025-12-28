"use client";
import React from "react";
import { useTugas } from "../context/TugasContext";
import { useProfile } from "../context/ProfileContext";
import Modal from '../components/Modal';
import { Console } from "console";

const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function toYMD(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function Calendar() {
  const { tugasList } = useTugas();
  const today = new Date();
  const [year, setYear] = React.useState<number>(today.getFullYear());
  const [month, setMonth] = React.useState<number>(today.getMonth()); // 0-based
  const { addTugas } = useTugas();

  const [selectedDate, setSelectedDate] = React.useState<string | null>(null); // YYYY-MM-DD
  type FormState = {
    title: string;
    startTime: string;
    endTime: string;
    priority: "low" | "medium" | "high";
    isRecurring: boolean;
    days: number[];
  };

  const [formState, setFormState] = React.useState<FormState>({
    title: "",
    startTime: "",
    endTime: "",
    priority: "medium",
    isRecurring: false,
    days: [],
  });

  const [formError, setFormError] = React.useState<string | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [pendingPayload, setPendingPayload] = React.useState<any>(null);
  const [pendingNewDur, setPendingNewDur] = React.useState<number>(0);

  // map tasks by date string YYYY-MM-DD
  const tasksByDate = React.useMemo(() => {
    const map = new Map<string, typeof tugasList>();
    tugasList.forEach(t => {
      if (t.deadline) {
        // normalize date part
        const d = new Date(t.deadline + 'T00:00:00');
        const key = toYMD(d);
        const arr = map.get(key) || [];
        arr.push(t);
        map.set(key, arr);
      }
    });
    return map;
  }, [tugasList]);

  const unscheduled = tugasList.filter(t => !t.deadline);

  // helper: compute duration hours for a task
  function computeTaskHours(t: any) {
    if (t.startTime && t.endTime) {
      // parse HH:MM
      try {
        const [sh, sm] = t.startTime.split(':').map(Number);
        const [eh, em] = t.endTime.split(':').map(Number);
        let start = sh + (sm || 0) / 60;
        let end = eh + (em || 0) / 60;
        // if end < start assume next day? keep non-negative
        if (end < start) end = start; // fallback
        return Math.max(0, end - start);
      } catch (e) {
        return t.durationHours || 0;
      }
    }
    return t.durationHours || 0;
  }


  function getLocationCode() {
    try {
      const user = localStorage.getItem('user');
      if (!user) return null;

      return JSON.parse(user)?.location_code || null;
    } catch {
      return null;
    }
  }

  const DAILY_QUOTA = 9; // jam aktif 08:00 - 17:00
  const { profile } = useProfile();

  // weather state
  const [weatherNote, setWeatherNote] = React.useState<string | null>(null);
  const [badTomorrow, setBadTomorrow] = React.useState<boolean>(false);
  const [bmkgWeather, setBmkgWeather] = React.useState<Map<string, any[]>>(new Map());
  const [bmkgLocation, setBmkgLocation] = React.useState<any>(null);
  const [apiCalendar, setApiCalendar] = React.useState<Record<string, any>>({});


  // fetch weather forecast for profile location
  React.useEffect(() => {
    async function fetchWeatherForCity(city?: string) {
      setWeatherNote(null);
      setBadTomorrow(false);
      const apiKey = process.env.NEXT_PUBLIC_OPENWEATHER_API_KEY;
      if (!apiKey) return;
      if (!city) return;

      try {
        // geocode city
        const geo = await fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(city)}&limit=1&appid=${apiKey}`);
        const geoJson = await geo.json();
        if (!geoJson || !geoJson[0]) return;
        const { lat, lon, name } = geoJson[0];

        // 5-day forecast (3h steps)
        const res = await fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`);
        const json = await res.json();
        if (!json || !json.list) return;

        // analyze tomorrow's entries
        const now = new Date();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const y = tomorrow.getFullYear();
        const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
        const d = String(tomorrow.getDate()).padStart(2, '0');
        const target = `${y}-${m}-${d}`;

        const tomorrowEntries = json.list.filter((it: any) => (it.dt_txt || '').startsWith(target));
        if (tomorrowEntries.length === 0) return;

        let rainCount = 0;
        let cloudSum = 0;
        tomorrowEntries.forEach((it: any) => {
          const weather = it.weather && it.weather[0] && it.weather[0].main;
          if (weather === 'Rain' || weather === 'Drizzle' || weather === 'Thunderstorm') rainCount++;
          cloudSum += (it.clouds && it.clouds.all) || 0;
        });
        const avgCloud = cloudSum / tomorrowEntries.length;

        const isBad = rainCount >= Math.ceil(tomorrowEntries.length * 0.3) || avgCloud > 60;
        setBadTomorrow(isBad);
        setWeatherNote(`Prakiraan cuaca untuk ${name} (${target}): ${rainCount} sesi hujan, rata-rata awan ${Math.round(avgCloud)}%`);
      } catch (e) {
        // ignore
      }
    }

    async function fetchBMKG() {
      console.log("FETCH BMKG DIPANGGIL");
      const adm4 = getLocationCode();
      console.log("ADM4 =", adm4);
      if (!adm4) return;

      try {
        const res = await fetch(
          `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${adm4}`
        );

        console.log('BMKG response', res);
        const json = await res.json();

        if (!json?.data?.[0]?.cuaca) return;

        setBmkgLocation(json.lokasi);

        const map = new Map<string, any[]>();
        json.data[0].cuaca.flat().forEach((item: any) => {
          const date = item.local_datetime.split(' ')[0];
          const arr = map.get(date) || [];
          arr.push(item);
          map.set(date, arr);
        });

        setBmkgWeather(map);

      } catch (e) {
        console.error('BMKG error', e);
      }
    }
    async function fetchCalendar() {
      try {

        const token = localStorage.getItem("access_token");
        if (!token) {
          console.log("TOKEN TIDAK ADA");
          return;
        }

        const res = await fetch("http://127.0.0.1:8000/api/calendar", {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });

        const json = await res.json();
        console.log("CALENDAR API", json);

        setApiCalendar(json.calendar || {});
      } catch (e) {
        console.error("Calendar API error", e);
      }
    }
    const city = profile?.homeLocation || profile?.officeLocation;
    fetchWeatherForCity(city);
    fetchBMKG();
    fetchCalendar();
  }, [profile]);

  async function postTaskToApi(payload: any) {
    const token = localStorage.getItem("access_token");
    if (!token) {
      throw new Error("Token tidak ditemukan, silakan login ulang");
    }

    const res = await fetch("http://127.0.0.1:8000/api/tasks", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || "Gagal menyimpan task");
    }

    return res.json();
  }

  function buildPayload() {
    if (!formState.title) {
      throw new Error("Judul wajib");
    }

    if (!formState.startTime || !formState.endTime) {
      throw new Error("Waktu mulai & selesai wajib");
    }

    // 🔴 JIKA TIDAK BERULANG → DATE WAJIB
    if (!formState.isRecurring && !selectedDate) {
      throw new Error("Tanggal wajib dipilih");
    }

    const payload: any = {
      title: formState.title,
      start_time: formState.startTime,
      end_time: formState.endTime,
      priority: formState.priority,
      is_recurring: formState.isRecurring,
    };

    if (formState.isRecurring) {
      if (formState.days.length === 0) {
        throw new Error("Pilih minimal 1 hari");
      }
      payload.days = formState.days;
    } else {
      payload.date = selectedDate; // ✅ HANYA JIKA TIDAK BERULANG
    }

    return payload;
  }


  function resetForm() {
    setFormState({
      title: "",
      startTime: "",
      endTime: "",
      priority: "medium",
      isRecurring: false,
      days: [],
    });
    setSelectedDate(null);
    setFormError(null);
  }

  function summarizeBMKG(list: any[]) {
    if (!list || list.length === 0) return null;

    const count: Record<number, number> = {};

    list.forEach(w => {
      count[w.weather] = (count[w.weather] || 0) + 1;
    });

    // ambil cuaca dominan
    const dominantWeatherCode = Object.entries(count)
      .sort((a, b) => b[1] - a[1])[0]?.[0];

    const dominant = list.find(w => w.weather == dominantWeatherCode);

    if (!dominant) return null;

    return {
      label: dominant.weather_desc,
      icon: dominant.image, // 🔥 ikon dari BMKG
      cloud: dominant.tcc,
    };
  }

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  }

  // compute days for calendar
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 Sun .. 6 Sat
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // assigned tomorrow computation
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowStr = toYMD(tomorrow);
  const assignedTomorrow = (tasksByDate.get(tomorrowStr) || []).reduce((s, t) => s + computeTaskHours(t), 0);
  const HEAVY_THRESHOLD = DAILY_QUOTA * 0.75; // heavy if >= 75% of quota

  // build array of cells (some blanks before start)
  const cells: Array<{ date?: Date }> = [];
  for (let i = 0; i < startWeekday; i++) cells.push({});
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, month, d) });

  return (
    <div className="bg-white rounded-lg p-6 shadow border mt-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">Saran Penjadwalan</h3>
          <p className="text-sm text-gray-500">Kalendar bulanan dengan tugas berdasarkan deadline</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="px-3 py-1 bg-gray-100 rounded">Prev</button>
          <div className="text-sm font-medium">{monthNames[month]} {year}</div>
          <button onClick={nextMonth} className="px-3 py-1 bg-gray-100 rounded">Next</button>
        </div>
      </div>

      {badTomorrow && assignedTomorrow >= HEAVY_THRESHOLD && (
        <div className="mb-4 p-3 rounded bg-yellow-50 border-l-4 border-yellow-400 text-sm">
          <div className="font-semibold">Perhatian: Beban Besar + Cuaca Buruk</div>
          <div>{weatherNote}</div>
          <div className="mt-1">Beban tugas untuk besok: <span className="font-medium">{assignedTomorrow.toFixed(2)}h</span> — kuota {DAILY_QUOTA}h. <span className="font-medium">Rekomendasi:</span> kurangi begadang, makan buah, dan jaga kesehatan.</div>
          <div className="text-xs text-gray-500 mt-1">Lokasi yang digunakan untuk prakiraan: {profile?.homeLocation || profile?.officeLocation || 'Tidak tersedia'}</div>
        </div>
      )}

      <div className="grid grid-cols-7 gap-1 text-sm">
        {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => (
          <div key={d} className="text-center text-xs text-gray-600 py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 mt-2">
        {cells.map((c, idx) => {
          const isToday = c.date && toYMD(c.date) === toYMD(new Date());
          const key = c.date ? toYMD(c.date) : null;

          // 🔥 DATA DARI API CALENDAR
          const apiDay = key ? apiCalendar[key] : null;
          const tasks = apiDay?.tasks || [];
          const assigned = apiDay?.total_hours || 0;

          // 🌦 BMKG
          const weatherList = key ? bmkgWeather.get(key) || [] : [];
          const weatherSummary = summarizeBMKG(weatherList);

          const over = assigned > DAILY_QUOTA;

          return (
            <div
              key={idx}
              onClick={() => {
                if (!c.date) return;

                setSelectedDate(toYMD(c.date));

                // ⬇️ INI YANG PENTING
                setFormState(s => ({
                  ...s,
                  isRecurring: false,
                  days: [],
                }));
              }}

              className={`cursor-pointer min-h-[80px] border rounded p-1 bg-white
          ${c.date ? '' : 'bg-gray-50'}
          ${isToday ? 'ring-1 ring-blue-200' : ''}
          ${over ? 'opacity-95' : ''}`}
            >
              {c.date ? (
                <div>
                  {/* 🌦 CUACA */}
                  {weatherSummary && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-gray-600">
                      <img
                        src={weatherSummary.icon}
                        alt={weatherSummary.label}
                        className="w-4 h-4"
                      />
                      <span>{weatherSummary.label}</span>
                    </div>
                  )}

                  {/* 📅 TANGGAL */}
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-medium">
                      {c.date.getDate()}
                    </div>
                  </div>

                  {/* 📌 TASK DARI API */}
                  <div className="mt-1 space-y-1">
                    {tasks.slice(0, 3).map((t: any) => (
                      <div
                        key={t.id}
                        className="text-[11px] px-1 py-0.5 rounded bg-blue-50 text-blue-800"
                      >
                        {t.title}
                        <span className="ml-1 text-[10px] text-gray-500">
                          {t.start_time}–{t.end_time}
                        </span>
                      </div>
                    ))}

                    {tasks.length > 3 && (
                      <div className="text-[11px] text-gray-500">
                        +{tasks.length - 3} lainnya
                      </div>
                    )}
                  </div>

                  {/* ⏱ JAM KERJA */}
                  <div className="mt-2 flex items-center justify-between text-[12px]">
                    <div
                      className={`px-2 py-0.5 rounded text-xs ${over
                        ? 'bg-red-100 text-red-800'
                        : 'bg-green-50 text-green-800'
                        }`}
                    >
                      {assigned.toFixed(1)}h / {DAILY_QUOTA}h
                    </div>

                    {over && (
                      <div className="text-xs text-red-600">
                        Over
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="h-full" />
              )}
            </div>
          );
        })}
      </div>


      {unscheduled.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-medium mb-2">Tugas Belum Terjadwal</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {unscheduled.map(t => (
              <div key={t.id} className="p-2 border rounded text-sm bg-gray-50">{t.judul} <span className="text-xs text-gray-500">• {t.prioritas || '—'}</span></div>
            ))}
          </div>
        </div>
      )}

      {/* form untuk menambah tugas pada tanggal terpilih */}
      <div className="mt-4">
        <h4 className="text-sm font-medium mb-2">
          Tambah Tugas (klik tanggal untuk pilih)
        </h4>

        <div className="bg-white p-4 border rounded">
          <div className="text-sm text-gray-600 mb-2">
            Tanggal terpilih:{" "}
            <span className="font-medium">
              {selectedDate || "—"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              placeholder="Judul tugas"
              value={formState.title}
              onChange={e =>
                setFormState(s => ({ ...s, title: e.target.value }))
              }
              className="p-2 border rounded"
            />

            <input
              type="time"
              value={formState.startTime}
              onChange={e =>
                setFormState(s => ({ ...s, startTime: e.target.value }))
              }
              className="p-2 border rounded"
            />

            <input
              type="time"
              value={formState.endTime}
              onChange={e =>
                setFormState(s => ({ ...s, endTime: e.target.value }))
              }
              className="p-2 border rounded"
            />
          </div>

          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={formState.priority}
              onChange={e =>
                setFormState(s => ({
                  ...s,
                  priority: e.target.value as any,
                }))
              }
              className="p-2 border rounded"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formState.isRecurring}
                onChange={e =>
                  setFormState(s => ({
                    ...s,
                    isRecurring: e.target.checked,
                    days: [],
                  }))
                }
              />
              Berulang
            </label>
          </div>

          {formState.isRecurring && (
            <div className="flex flex-wrap gap-2 mt-2">
              {[1, 2, 3, 4, 5, 6, 7].map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    setFormState(s => ({
                      ...s,
                      days: s.days.includes(d)
                        ? s.days.filter(x => x !== d)
                        : [...s.days, d],
                    }))
                  }
                  className={`px-3 py-1 rounded border ${formState.days.includes(d)
                    ? "bg-blue-600 text-white"
                    : "bg-white"
                    }`}
                >
                  {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][d - 1]}
                </button>
              ))}
            </div>
          )}

          {formError && (
            <div className="mt-2 text-sm text-red-600">
              {formError}
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={async () => {
                try {
                  setFormError(null);
                  const payload = buildPayload();
                  await postTaskToApi(payload);
                  resetForm();
                } catch (e: any) {
                  setFormError(e.message || "Gagal menambah tugas");
                }
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded"
            >
              Tambah Tugas
            </button>

            <button
              onClick={resetForm}
              className="px-3 py-1 bg-gray-100 rounded"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      <Modal open={modalOpen} title="Peringatan Beban Kerja" onClose={() => { setModalOpen(false); setPendingPayload(null); }}>
        <div className="text-sm">
          <div className="font-medium mb-2">Anda sedang melebihi kuota kerja harian.</div>
          <div className="mb-2">{weatherNote}</div>
          <div className="mb-2">Beban saat ini: <span className="font-medium">{pendingPayload?.assignedOnDate?.toFixed(2) || '0.00'}h</span>. Durasi tugas baru: <span className="font-medium">{pendingNewDur.toFixed(2)}h</span>. Kuota: {DAILY_QUOTA}h.</div>
          <div className="mb-3">Rekomendasi: kurangi begadang, makan buah, dan jaga kesehatan jika tetap menambah tugas.</div>
          <div className="flex justify-end gap-2">
            <button onClick={() => { setModalOpen(false); setPendingPayload(null); }} className="px-3 py-1 bg-gray-100 rounded">Batal</button>
            <button onClick={() => {
              // force add
              try {
                addTugas(pendingPayload.payload);
                setModalOpen(false);
                setPendingPayload(null);
                setFormState({ judul: '', startTime: '', endTime: '', durationHours: '', recurring: false, prioritas: 'Sedang' });
                setFormError(null);
              } catch (e) {
                setFormError('Gagal menambahkan tugas');
              }
            }} className="px-3 py-1 bg-red-600 text-white rounded">Tambah (Paksa)</button>
          </div>
        </div>
      </Modal>
    </div>
  );
} 

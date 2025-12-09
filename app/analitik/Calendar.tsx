"use client";
import React from "react";
import { useTugas } from "../context/TugasContext";
import { useProfile } from "../context/ProfileContext";
import Modal from '../components/Modal';

const monthNames = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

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
  const [formState, setFormState] = React.useState({ judul: '', startTime: '', endTime: '', durationHours: '' , recurring: false, prioritas: 'Sedang' });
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

  const DAILY_QUOTA = 9; // jam aktif 08:00 - 17:00
  const { profile } = useProfile();

  // weather state
  const [weatherNote, setWeatherNote] = React.useState<string | null>(null);
  const [badTomorrow, setBadTomorrow] = React.useState<boolean>(false);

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

    // prefer home location then office
    const city = profile?.homeLocation || profile?.officeLocation;
    fetchWeatherForCity(city);
  }, [profile]);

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
  const cells: Array<{date?: Date}> = [];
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
        {['Min','Sen','Sel','Rab','Kam','Jum','Sab'].map(d => (
          <div key={d} className="text-center text-xs text-gray-600 py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 mt-2">
        {cells.map((c, idx) => {
          const isToday = c.date && toYMD(c.date) === toYMD(new Date());
          const key = c.date ? toYMD(c.date) : null;
          const tasks = key ? tasksByDate.get(key) || [] : [];
          const assigned = tasks.reduce((sum, t) => sum + computeTaskHours(t), 0);
          const remaining = Math.max(0, DAILY_QUOTA - assigned);
          const over = assigned > DAILY_QUOTA;
          return (
            <div key={idx} onClick={() => c.date && setSelectedDate(toYMD(c.date))} className={`cursor-pointer min-h-[80px] border rounded p-1 bg-white ${c.date ? '' : 'bg-gray-50'} ${isToday ? 'ring-1 ring-blue-200' : ''} ${over ? 'opacity-95' : ''}`}>
              {c.date ? (
                <div>
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-medium">{c.date.getDate()}</div>
                    <div className="text-[10px] text-gray-400">{c.date.getMonth()===month? '' : ''}</div>
                  </div>

                  <div className="mt-1 space-y-1">
                    {tasks.slice(0,3).map(t => (
                      <div key={t.id} className={`text-[11px] px-1 py-0.5 rounded ${t.status==='Selesai' ? 'bg-green-100 text-green-800' : t.status==='Terlambat' ? 'bg-red-100 text-red-800' : 'bg-blue-50 text-blue-800'}`}>{t.judul}</div>
                    ))}
                    {tasks.length > 3 && <div className="text-[11px] text-gray-500">+{tasks.length - 3} lainnya</div>}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[12px]">
                    <div className={`px-2 py-0.5 rounded text-xs ${over ? 'bg-red-100 text-red-800' : 'bg-green-50 text-green-800'}`}>{assigned.toFixed(1)}h / {DAILY_QUOTA}h</div>
                    {over && <div className="text-xs text-red-600">Over</div>}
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
        <h4 className="text-sm font-medium mb-2">Tambah Tugas (klik tanggal untuk pilih)</h4>
        <div className="bg-white p-4 border rounded">
          <div className="text-sm text-gray-600 mb-2">Tanggal terpilih: <span className="font-medium">{selectedDate || '—'}</span></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input value={formState.judul} onChange={e=>setFormState(s=>({...s, judul: e.target.value}))} placeholder="Judul tugas" className="p-2 border rounded" />
            <input type="time" value={formState.startTime} onChange={e=>setFormState(s=>({...s, startTime: e.target.value}))} className="p-2 border rounded" />
            <input type="time" value={formState.endTime} onChange={e=>setFormState(s=>({...s, endTime: e.target.value}))} className="p-2 border rounded" />
          </div>
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="number" step="0.25" min="0" placeholder="Durasi (jam)" value={formState.durationHours} onChange={e=>setFormState(s=>({...s, durationHours: e.target.value}))} className="p-2 border rounded" />
            <select value={formState.prioritas} onChange={e=>setFormState(s=>({...s, prioritas: e.target.value}))} className="p-2 border rounded">
              <option>Sedang</option>
              <option>Tinggi</option>
              <option>Rendah</option>
            </select>
            <label className="flex items-center gap-2"><input type="checkbox" checked={formState.recurring} onChange={e=>setFormState(s=>({...s, recurring: e.target.checked}))} /> Berulang</label>
          </div>

          {formError && <div className="mt-2 text-sm text-red-600">{formError}</div>}

          <div className="mt-3 flex items-center gap-2">
            <button onClick={() => {
              // prepare adding
              setFormError(null);
              if (!selectedDate) { setFormError('Pilih tanggal terlebih dahulu dengan klik pada kalender'); return; }
              if (!formState.judul) { setFormError('Isi judul tugas'); return; }
              // compute new task duration
              let newDur = 0;
              if (formState.startTime && formState.endTime) {
                const [sh, sm] = formState.startTime.split(':').map(Number);
                const [eh, em] = formState.endTime.split(':').map(Number);
                let start = sh + (sm || 0)/60;
                let end = eh + (em || 0)/60;
                if (end < start) end = start;
                newDur = Math.max(0, end - start);
              } else if (formState.durationHours) {
                newDur = parseFloat(String(formState.durationHours)) || 0;
              }

              // compute assigned on date
              const assignedOnDate = (tasksByDate.get(selectedDate) || []).reduce((s,t)=> s + computeTaskHours(t), 0);
              if (assignedOnDate + newDur > DAILY_QUOTA) {
                // open modal with warning and allow force-add
                setPendingNewDur(newDur);
                const payload: any = {
                  judul: formState.judul,
                  status: 'Belum selesai',
                  deadline: selectedDate,
                  prioritas: formState.prioritas as any,
                  recurring: formState.recurring,
                };
                if (formState.startTime) payload.startTime = formState.startTime;
                if (formState.endTime) payload.endTime = formState.endTime;
                if (!formState.startTime && !formState.endTime && formState.durationHours) payload.durationHours = parseFloat(String(formState.durationHours)) || 0;
                setPendingPayload({ payload, assignedOnDate });
                setModalOpen(true);
                return;
              }

              // build task object
              const payload: any = {
                judul: formState.judul,
                status: 'Belum selesai',
                deadline: selectedDate,
                prioritas: formState.prioritas as any,
                recurring: formState.recurring,
              };
              if (formState.startTime) payload.startTime = formState.startTime;
              if (formState.endTime) payload.endTime = formState.endTime;
              if (!formState.startTime && !formState.endTime && formState.durationHours) payload.durationHours = parseFloat(String(formState.durationHours)) || 0;

              try {
                addTugas(payload);
                // reset
                setFormState({ judul: '', startTime: '', endTime: '', durationHours: '', recurring: false, prioritas: 'Sedang' });
                setFormError(null);
              } catch (e) {
                setFormError('Gagal menambahkan tugas');
              }
            }} className="px-3 py-1 bg-blue-600 text-white rounded">Tambah Tugas</button>

            <button onClick={() => { setSelectedDate(null); setFormError(null); setFormState({ judul: '', startTime: '', endTime: '', durationHours: '', recurring: false, prioritas: 'Sedang' }); }} className="px-3 py-1 bg-gray-100 rounded">Reset</button>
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

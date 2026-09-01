import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { IntakeLog, Medication } from '../types';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { Calendar as CalendarIcon, Filter, ChevronLeft, ChevronRight, Check, X } from 'lucide-react';

export const CalendarView: React.FC = () => {
  const [intakeLogs, setIntakeLogs] = useState<IntakeLog[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [selectedMedId, setSelectedMedId] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDayLogs, setSelectedDayLogs] = useState<IntakeLog[] | null>(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [logs, meds] = await Promise.all([
          clientApi.getIntakeLogs(),
          clientApi.getMedications(),
        ]);
        setIntakeLogs(logs);
        setMedications(meds);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filteredLogs = selectedMedId === 'ALL'
    ? intakeLogs
    : intakeLogs.filter((l) => l.medication_id === selectedMedId);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const monthNames = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  const handlePrevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  return (
    <div className="space-y-5">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#e8e8ed]">
        <div>
          <h1 className="text-xl font-bold text-[#1d1d1f] tracking-tight">
            ปฏิทินบันทึกประวัติการทานยา
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            เลือกดูประวัติการรับประทานยาจำแนกตามวันและชนิดยา
          </p>
        </div>

        {/* Filter Dropdown */}
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-[#e8e8ed]">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={selectedMedId}
            onChange={(e) => setSelectedMedId(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="ALL">รายการยา ทั้งหมด</option>
            {medications.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Month Navigator */}
      <div className="min-card p-3 rounded-2xl flex items-center justify-between">
        <button
          onClick={handlePrevMonth}
          className="p-1.5 rounded-lg text-slate-500 hover:text-[#1d1d1f] hover:bg-slate-100 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-bold text-[#1d1d1f]">
          {monthNames[month]} {year + 543}
        </span>
        <button
          onClick={handleNextMonth}
          className="p-1.5 rounded-lg text-slate-500 hover:text-[#1d1d1f] hover:bg-slate-100 transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Calendar Grid */}
      <div className="min-card p-5 rounded-2xl space-y-3">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 text-center font-semibold text-xs text-slate-400 pb-2 border-b border-[#e8e8ed]">
          <div className="text-rose-500">อา.</div>
          <div>จ.</div>
          <div>อ.</div>
          <div>พ.</div>
          <div>พฤ.</div>
          <div>ศ.</div>
          <div className="text-emerald-600">ส.</div>
        </div>

        {loading ? (
          <LoadingSkeleton type="calendar" />
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {/* Empty Padding */}
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 p-2 bg-slate-50/50 rounded-xl" />
            ))}

            {/* Month Days */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const thisDate = new Date(year, month, dayNum);
              const isToday = thisDate.toDateString() === new Date().toDateString();

              const dayLogs = filteredLogs.filter((l) => {
                const logDate = new Date(l.timestamp);
                return (
                  logDate.getFullYear() === year &&
                  logDate.getMonth() === month &&
                  logDate.getDate() === dayNum
                );
              });

              const isSelected = selectedDayNumber === dayNum;

              return (
                <div
                  key={dayNum}
                  onClick={() => {
                    setSelectedDayNumber(dayNum);
                    setSelectedDayLogs(dayLogs);
                  }}
                  className={`h-20 p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : isToday
                      ? 'bg-emerald-50/50 border-emerald-300'
                      : 'bg-white border-[#e8e8ed] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${isSelected ? 'text-white' : isToday ? 'text-emerald-700' : 'text-slate-700'}`}>
                      {dayNum}
                    </span>
                    {isToday && (
                      <span className={`text-[9px] px-1 py-0.2 rounded font-semibold ${isSelected ? 'bg-emerald-500 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                        วันนี้
                      </span>
                    )}
                  </div>

                  {/* Log Dots Indicator */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {dayLogs.map((log) => (
                      <span
                        key={log.id}
                        className={`w-2 h-2 rounded-full ${
                          log.status === 'DISPENSED' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        title={`${log.medication?.name}: ${log.status}`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Day Log Panel */}
      {selectedDayNumber && selectedDayLogs && (
        <div className="min-card p-4 rounded-2xl space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#1d1d1f]">
              ประวัติการทานยาวันที่ {selectedDayNumber} {monthNames[month]} {year + 543}
            </h3>
            <button
              onClick={() => {
                setSelectedDayNumber(null);
                setSelectedDayLogs(null);
              }}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              ปิด
            </button>
          </div>

          {selectedDayLogs.length === 0 ? (
            <p className="text-xs text-slate-400">ไม่มีประวัติการทานยาในวันนี้</p>
          ) : (
            <div className="space-y-1.5 pt-1">
              {selectedDayLogs.map((log) => (
                <div key={log.id} className="p-2 rounded-lg bg-slate-50 border border-[#e8e8ed] flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{log.medication?.name || 'ยา'}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 ${
                      log.status === 'DISPENSED' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {log.status === 'DISPENSED' ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-rose-600" />}
                      {log.status === 'DISPENSED' ? 'ทานสำเร็จ' : 'ข้ามเวลา'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { useIntakeHistory } from '../hooks/useIntakeHistory';
import { intakePresentation, isTestIntake, summarizeIntakes } from '../utils/intakeStatus';
import { formatThaiTimestamp } from '../utils/formatTime';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { CustomSelect } from '../components/CustomSelect';
import { 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Info,
  CalendarDays,
  Activity
} from 'lucide-react';

export const CalendarView: React.FC = () => {
  const { intakeLogs, medications, loading, error, lastUpdated } = useIntakeHistory();
  const [selectedMedId, setSelectedMedId] = useState<string>('ALL');
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Selected date state (default to today)
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState<Date>(today);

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
  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  // Month-level Intake Metrics
  const monthLogs = filteredLogs.filter((l) => {
    const logDate = new Date(l.timestamp);
    return logDate.getFullYear() === year && logDate.getMonth() === month;
  });

  const monthSummary = summarizeIntakes(monthLogs);

  // Logs for currently selected date
  const selectedDayLogs = filteredLogs.filter((l) => {
    const logDate = new Date(l.timestamp);
    return (
      logDate.getFullYear() === selectedDate.getFullYear() &&
      logDate.getMonth() === selectedDate.getMonth() &&
      logDate.getDate() === selectedDate.getDate()
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-2 border-b border-[#d5ded3]">
        <h1 className="text-2xl font-bold text-[#142116] tracking-tight flex items-center gap-2">
          <CalendarDays className="w-6 h-6 text-[#567d63]" />
          ปฏิทินบันทึกการจ่ายยา
        </h1>
        <p className="text-xs text-[#586759] mt-0.5">
          แสดงผลที่กล่องรายงาน แยกการทดสอบออกจากการจ่ายจริง อัปเดตอัตโนมัติทุก 15 วินาที
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">{error}</p>}
      {lastUpdated && <p role="status" className="text-xs text-[#586759]">อัปเดตล่าสุด {formatThaiTimestamp(lastUpdated.toISOString())}</p>}

      {/* Control Bar Panel (Month Nav + Filter) */}
      <div className="sage-panel p-4 flex flex-wrap items-center justify-between gap-4">
        {/* Month Navigator */}
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrevMonth}
            className="btn-circle !w-9 !h-9"
            title="เดือนก่อนหน้า"
          >
            <ChevronLeft className="w-4 h-4 text-[#142116]" />
          </button>
          <span className="text-base font-bold text-[#142116] tracking-tight font-mono px-2">
            {monthNames[month]} {year + 543}
          </span>
          <button
            onClick={handleNextMonth}
            className="btn-circle !w-9 !h-9"
            title="เดือนถัดไป"
          >
            <ChevronRight className="w-4 h-4 text-[#142116]" />
          </button>
        </div>

        {/* Month Stats Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="sage-badge flex items-center gap-1.5 font-mono">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#567d63]" />
            จ่ายจริง {monthSummary.dispensed} ครั้ง (ช้า {monthSummary.late})
          </span>
          <span className="px-3 py-1 rounded-full bg-[#ffebe9] text-[#b91c1c] border border-[#fecaca] flex items-center gap-1.5 font-mono">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            เลยเวลา {monthSummary.missed} · ข้าม {monthSummary.skipped} · ล้มเหลว {monthSummary.failed}
          </span>
        </div>

        <span className="text-xs text-violet-900 bg-violet-100 px-3 py-1 rounded-full">ทดสอบ {monthSummary.tests} ครั้ง · ไม่นับเป็นการจ่ายจริง</span>

        {/* Medication Filter */}
        <div className="w-full sm:w-56">
          <CustomSelect
            value={selectedMedId}
            onChange={setSelectedMedId}
            icon={Filter}
            options={[
              { value: 'ALL', label: 'รายการยา ทั้งหมด' },
              ...medications.map((m) => ({
                value: m.id,
                label: m.name,
              })),
            ]}
          />
        </div>
      </div>

      {/* Main Workspace 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column (2 Cols): Interactive Calendar Grid */}
        <div className="lg:col-span-2 space-y-4">
          <div className="sage-panel p-3 sm:p-6 space-y-3 sm:space-y-4">
            {/* Days of Week Header */}
            <div className="grid grid-cols-7 text-center font-bold text-[11px] sm:text-xs text-[#586759] pb-2 sm:pb-3 border-b border-[#e1ebe0]">
              <div className="text-rose-600">อา.</div>
              <div>จ.</div>
              <div>อ.</div>
              <div>พ.</div>
              <div>พฤ.</div>
              <div>ศ.</div>
              <div className="text-[#567d63]">ส.</div>
            </div>

            {loading ? (
              <LoadingSkeleton type="calendar" />
            ) : (
              <div className="grid grid-cols-7 gap-1 sm:gap-2.5">
                {/* Empty Padding Cells */}
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-14 sm:h-16 p-1 bg-[#f4f7f3]/40 rounded-xl sm:rounded-2xl border border-transparent" />
                ))}

                {/* Month Days */}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const thisDate = new Date(year, month, dayNum);
                  const isToday = thisDate.toDateString() === today.toDateString();
                  const isSelected = thisDate.toDateString() === selectedDate.toDateString();

                  const dayLogs = filteredLogs.filter((l) => {
                    const logDate = new Date(l.timestamp);
                    return (
                      logDate.getFullYear() === year &&
                      logDate.getMonth() === month &&
                      logDate.getDate() === dayNum
                    );
                  });


                  return (
                    <div
                      key={dayNum}
                      onClick={() => setSelectedDate(thisDate)}
                      className={`h-14 sm:h-16 p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border transition-all cursor-pointer flex flex-col justify-between select-none ${
                        isSelected
                          ? 'bg-[#567d63] text-white border-[#486a54] shadow-md scale-[1.02]'
                          : isToday
                          ? 'bg-[#e2f0e3] border-[#b4c7b0] hover:bg-[#d8ebd9]'
                          : 'bg-white border-[#e1ebe0] hover:border-[#b4c7b0] hover:bg-[#f8faf7]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] sm:text-xs font-bold font-mono ${
                          isSelected ? 'text-white' : isToday ? 'text-[#1e6135]' : 'text-[#142116]'
                        }`}>
                          {dayNum}
                        </span>
                        {isToday && (
                          <span className={`hidden sm:inline-block text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                            isSelected ? 'bg-white text-[#1f5c35]' : 'bg-[#567d63] text-white'
                          }`}>
                            วันนี้
                          </span>
                        )}
                      </div>

                      {/* Log Status Dots Only */}
                      <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap mt-auto">
                        {dayLogs.map((log) => (
                          <span
                            key={log.id}
                            className={`w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full ring-1 ring-white ${intakePresentation(log).dot}`}
                            title={`${log.medication?.name || 'รายการยา'}: ${intakePresentation(log).label}`}
                            aria-label={`${log.medication?.name || 'รายการยา'}: ${intakePresentation(log).label}`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1 Col): Selected Day Inspector Panel */}
        <div className="space-y-6">
          <div className="sage-panel p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#142116] tracking-tight">
                  {selectedDate.toDateString() === today.toDateString()
                    ? 'วันนี้'
                    : `${selectedDate.getDate()} ${monthNames[selectedDate.getMonth()]} ${selectedDate.getFullYear() + 543}`}
                </h3>
              </div>
              <div className="btn-circle !w-9 !h-9 !bg-[#e1eee0]">
                <Activity className="w-4 h-4 text-[#1f5c35]" />
              </div>
            </div>

            {loading ? (
              <LoadingSkeleton type="list" count={2} />
            ) : selectedDayLogs.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Info className="w-8 h-8 text-[#728273] mx-auto opacity-60" />
                <p className="text-xs text-[#728273] italic">
                  ไม่มีประวัติการจ่ายยาในวันที่ {selectedDate.getDate()} {monthNames[selectedDate.getMonth()]}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayLogs.map((log) => (
                  <div key={log.id} className="p-3.5 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#142116]">{log.medication?.name || 'รายการยา'}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${intakePresentation(log).badge}`}>
                        {intakePresentation(log).label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#586759]">
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-[#567d63]" />
                        {formatThaiTimestamp(log.timestamp)}
                      </span>
                      {(log.amount ?? log.medication?.amount_per_dose) != null && (
                        <span>จำนวนที่สั่ง {log.amount ?? log.medication?.amount_per_dose} เม็ด</span>
                      )}
                    </div>
                    {isTestIntake(log) && <p className="text-xs font-semibold text-violet-900">การทดสอบระบบ ไม่มีการจ่ายยาจริง</p>}
                    {log.note && !isTestIntake(log) && <p className="text-xs text-[#586759] break-words">รายละเอียดจากกล่อง: {log.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

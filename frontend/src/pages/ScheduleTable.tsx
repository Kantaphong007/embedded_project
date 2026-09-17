import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { clientApi } from '../api/client';
import {
  Medication,
  ScheduleTimetable,
  DailyPlan,
  ScheduleStatus,
  ScheduleQuery,
  DayCode,
  DAY_CODES,
  DAY_LABELS_TH,
} from '../types';
import { formatThaiTime, formatThaiTimestamp } from '../utils/formatTime';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { CustomSelect } from '../components/CustomSelect';
import { EmptyState } from '../components/EmptyState';
import {
  CalendarRange,
  Clock,
  Pill,
  Search,
  Filter,
  RefreshCw,
  LayoutGrid,
  Sun,
  CheckCircle2,
  XCircle,
  Box,
  Inbox,
  SearchX,
  ChevronLeft,
  ChevronRight,
  Activity,
} from 'lucide-react';

type ViewMode = 'WEEK' | 'DAY';

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

const formatThaiDate = (date: Date) =>
  `${date.getDate()} ${THAI_MONTHS[date.getMonth()]} ${date.getFullYear() + 543}`;

const todayCode = (): DayCode => DAY_CODES[(new Date().getDay() + 6) % 7];

/** ช่วงเวลาของวันตามฉลากยาไทย ใช้จัดกลุ่มแถวเวลาในตาราง */
const periodOf = (time: string): { label: string; icon: string } => {
  const hour = parseInt((time || '00:00').split(':')[0], 10) || 0;
  if (hour < 11) return { label: 'เช้า', icon: '🌤' };
  if (hour < 15) return { label: 'กลางวัน', icon: '☀️' };
  if (hour < 19) return { label: 'เย็น', icon: '🌇' };
  return { label: 'ก่อนนอน', icon: '🌙' };
};

const STATUS_META: Record<ScheduleStatus, { label: string; className: string }> = {
  DISPENSED: {
    label: 'จ่ายยาสำเร็จ',
    className: 'bg-[#e1eee0] text-[#1f5c35] border-[#c6dfc3]',
  },
  TAKEN_LATE: {
    label: 'ทานช้ากว่ากำหนด',
    className: 'bg-[#fff6e5] text-[#8a5d14] border-[#f7e0b5]',
  },
  MISSED: {
    label: 'ขาดยา / ไม่มีการกดรับ',
    className: 'bg-[#ffebe9] text-[#b91c1c] border-[#fecaca]',
  },
  SKIPPED: {
    label: 'ผู้ใช้กดข้ามมื้อนี้',
    className: 'bg-[#fdf1f6] text-[#9d2b5f] border-[#f4cfe0]',
  },
  FAILED: {
    label: 'เครื่องจ่ายยาไม่สำเร็จ',
    className: 'bg-[#fff1e6] text-[#b45309] border-[#fed7aa]',
  },
  DUE: {
    label: 'ถึงเวลาจ่ายยา',
    className: 'bg-[#e6f0ff] text-[#1d4ed8] border-[#c7dbff]',
  },
  UPCOMING: {
    label: 'รอจ่ายยา',
    className: 'bg-[#f2f6f1] text-[#48564a] border-[#d3ded1]',
  },
  INACTIVE: {
    label: 'ยังไม่ได้ใส่ในช่องจ่ายยา',
    className: 'bg-[#f1f5f9] text-[#64748b] border-[#cbd5e1]',
  },
};

const SummaryTile: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sublabel?: string;
}> = ({ icon: Icon, label, value, sublabel }) => (
  <div className="sage-card p-4 sm:p-5 rounded-[24px] flex items-center justify-between gap-3">
    <div className="space-y-0.5 min-w-0">
      <p className="text-[11px] font-bold text-[#566557] tracking-tight leading-snug">{label}</p>
      <span className="text-2xl font-bold text-[#142116] tracking-tight font-mono">{value}</span>
      {sublabel && <p className="text-[11px] text-[#718272] font-medium leading-snug">{sublabel}</p>}
    </div>
    <div className="btn-circle shrink-0">
      <Icon className="w-4 h-4 text-[#243525]" />
    </div>
  </div>
);

export const ScheduleTable: React.FC = () => {
  const [view, setView] = useState<ViewMode>('WEEK');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [medications, setMedications] = useState<Medication[]>([]);
  const [timetable, setTimetable] = useState<ScheduleTimetable | null>(null);
  const [dailyPlan, setDailyPlan] = useState<DailyPlan | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [medFilter, setMedFilter] = useState('ALL');
  const [dayFilter, setDayFilter] = useState<'ALL' | DayCode>('ALL');
  const [planDate, setPlanDate] = useState<Date>(new Date());

  const query = useMemo<ScheduleQuery>(() => {
    const q: ScheduleQuery = {};
    if (search.trim()) q.search = search.trim();
    if (medFilter !== 'ALL') q.medication_id = medFilter;
    if (dayFilter !== 'ALL') q.day = dayFilter;
    return q;
  }, [search, medFilter, dayFilter]);

  const fetchData = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [meds, table, plan] = await Promise.all([
          clientApi.getMedications(),
          clientApi.getScheduleTimetable(query),
          clientApi.getDailyPlan(planDate, query),
        ]);
        setMedications(meds);
        setTimetable(table);
        setDailyPlan(plan);
      } catch (err) {
        console.error('โหลดตารางการจ่ายยาไม่สำเร็จ:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [query, planDate],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const summary = timetable?.summary;
  const currentDayCode = todayCode();
  const isToday = planDate.toDateString() === new Date().toDateString();

  // ตารางรายสัปดาห์: แสดงเฉพาะยาที่อยู่ในช่องจ่ายยา (พร้อมจ่ายอัตโนมัติ) เท่านั้น
  const weekView = useMemo(() => {
    if (!timetable) return null;
    const rows = timetable.rows
      .map((row) => {
        const cells = {} as Record<DayCode, typeof row.cells[DayCode]>;
        DAY_CODES.forEach((day) => {
          cells[day] = (row.cells[day] || []).filter((c) => c.in_box);
        });
        return { ...row, cells };
      })
      .filter((row) => DAY_CODES.some((day) => row.cells[day].length > 0));

    const dosesPerDay = {} as Record<DayCode, number>;
    DAY_CODES.forEach((day) => {
      dosesPerDay[day] = rows.reduce((sum, r) => sum + r.cells[day].length, 0);
    });

    return { days: timetable.days, rows, dosesPerDay };
  }, [timetable]);

  const hasFilters =
    Boolean(search.trim()) || medFilter !== 'ALL' || dayFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setMedFilter('ALL');
    setDayFilter('ALL');
  };

  const viewButtons: { key: ViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'WEEK', label: 'ตารางรายสัปดาห์', icon: LayoutGrid },
    { key: 'DAY', label: 'แผนรายวัน', icon: Sun },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#d5ded3]">
        <div>
          <h1 className="text-2xl font-bold text-[#142116] tracking-tight flex items-center gap-2">
            <CalendarRange className="w-6 h-6 text-[#567d63]" />
            ตารางการจ่ายยาทั้งหมด (Dispensing Schedule)
          </h1>
          <p className="text-xs text-[#586759] mt-0.5">
            ภาพรวมมื้อยาที่พร้อมจ่ายในกล่องยาอัจฉริยะ ทั้งตารางรายสัปดาห์และแผนการจ่ายยารายวัน
          </p>
        </div>
        <button
          onClick={() => fetchData(true)}
          disabled={refreshing}
          className="btn-secondary flex items-center gap-2 self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'กำลังรีเฟรช...' : 'รีเฟรชตาราง'}</span>
        </button>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SummaryTile
          icon={Box}
          label="ยาที่อยู่ในช่องจ่ายยา"
          value={summary?.in_box_medications ?? 0}
          sublabel={`ในคลัง ${Math.max((summary?.total_medications ?? 0) - (summary?.in_box_medications ?? 0), 0)} รายการ`}
        />
        <SummaryTile
          icon={Activity}
          label="จำนวนมื้อยาต่อสัปดาห์"
          value={summary?.weekly_doses ?? 0}
          sublabel={`วันนี้ ${summary?.doses_per_day?.[currentDayCode] ?? 0} มื้อ`}
        />
      </div>

      {/* Control Bar */}
      <div className="sage-panel p-4 space-y-4">
        {/* View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {viewButtons.map((v) => {
            const Icon = v.icon;
            const active = view === v.key;
            return (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold text-xs transition-all border ${
                  active
                    ? 'bg-[#172218] text-white border-[#142217]'
                    : 'bg-[#f2f6f1] text-[#48564a] border-[#d3ded1] hover:bg-[#e6efe4] hover:text-[#142116]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#567d63]'}`} />
                <span>{v.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center pt-3 border-t border-[#e1ebe0]">
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#728273] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="ค้นหาชื่อยา หรือชื่อมื้อยา..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] text-xs font-bold focus:outline-none focus:border-[#567d63]"
            />
          </div>

          <div className="w-full lg:w-56">
            <CustomSelect
              value={medFilter}
              onChange={setMedFilter}
              icon={Pill}
              options={[
                { value: 'ALL', label: 'รายการยา ทั้งหมด' },
                ...medications.map((m) => ({ value: m.id, label: m.name })),
              ]}
            />
          </div>

          <div className="w-full lg:w-44">
            <CustomSelect
              value={dayFilter}
              onChange={(v) => setDayFilter(v as 'ALL' | DayCode)}
              icon={Filter}
              options={[
                { value: 'ALL', label: 'ทุกวันในสัปดาห์' },
                ...DAY_CODES.map((d) => ({ value: d, label: `วัน${DAY_LABELS_TH[d]}` })),
              ]}
            />
          </div>

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="btn-secondary !py-2 shrink-0 flex items-center gap-1.5"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}
        </div>
      </div>

      {/* ---------- WEEKLY TIMETABLE ---------- */}
      {view === 'WEEK' && (
        loading ? (
          <LoadingSkeleton type="table" count={5} />
        ) : !weekView || weekView.rows.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'ไม่พบยาที่พร้อมจ่ายตามเงื่อนไขที่กรอง' : 'ยังไม่มียาที่พร้อมจ่ายในกล่อง'}
            description={
              hasFilters
                ? 'ลองล้างตัวกรอง หรือเปลี่ยนคำค้นหาใหม่อีกครั้ง'
                : 'นำยาไปใส่ในช่องจ่ายยาที่หน้า "ฮาร์ดแวร์ ESP32" เพื่อให้กล่องยาจ่ายยาตามเวลาที่กำหนด'
            }
            icon={hasFilters ? SearchX : Inbox}
          />
        ) : (
          <div className="sage-panel p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[840px]">
                <thead>
                  <tr className="bg-[#f2f6f1] border-b border-[#e1ebe0] text-[#586759] font-bold tracking-tight">
                    <th className="py-3.5 px-4 w-36 sticky left-0 bg-[#f2f6f1] z-10">ช่วงเวลา</th>
                    {weekView.days.map((day) => (
                      <th
                        key={day}
                        className={`py-3.5 px-3 text-center ${
                          day === currentDayCode ? 'text-[#1f5c35]' : ''
                        }`}
                      >
                        <div className="flex flex-col items-center gap-0.5">
                          <span>{DAY_LABELS_TH[day]}</span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                              day === currentDayCode
                                ? 'bg-[#e1eee0] text-[#1f5c35] border-[#c6dfc3]'
                                : 'bg-white text-[#728273] border-[#e1ebe0]'
                            }`}
                          >
                            {weekView.dosesPerDay[day] ?? 0} มื้อ
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eae3]">
                  {weekView.rows.map((row) => {
                    const period = periodOf(row.scheduled_time);
                    return (
                      <tr key={row.scheduled_time} className="hover:bg-[#f8faf7] transition-colors align-top">
                        <td className="py-4 px-4 sticky left-0 bg-white z-10 border-r border-[#e5eae3]">
                          <div className="font-bold text-[#142116] font-mono text-sm flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#567d63]" />
                            {formatThaiTime(row.scheduled_time, false)}
                          </div>
                          <div className="text-[11px] text-[#586759] mt-0.5 whitespace-nowrap">
                            {period.icon} มื้อ{period.label}
                          </div>
                        </td>

                        {weekView.days.map((day) => {
                          const cells = row.cells[day] || [];
                          return (
                            <td
                              key={day}
                              className={`py-3 px-2 ${
                                day === currentDayCode ? 'bg-[#f4f9f3]' : ''
                              }`}
                            >
                              {cells.length === 0 ? (
                                <div className="text-center text-[#c3d1c0] text-sm select-none">–</div>
                              ) : (
                                <div className="space-y-1.5">
                                  {cells.map((cell) => (
                                    <div
                                      key={cell.schedule_id}
                                      title={`${cell.medication_name} • ครั้งละ ${cell.amount_per_dose} เม็ด`}
                                      className="px-2.5 py-1.5 rounded-xl border text-[11px] font-bold leading-tight bg-[#e1eee0] text-[#1f5c35] border-[#c6dfc3]"
                                    >
                                      <div className="truncate">{cell.medication_name}</div>
                                      <div className="flex items-center gap-1.5 mt-0.5 font-mono text-[10px] opacity-90">
                                        <span>{cell.amount_per_dose} เม็ด</span>
                                        {cell.slot_number && <span>• ช่อง #{cell.slot_number}</span>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* ---------- DAILY PLAN ---------- */}
      {view === 'DAY' && (
        <div className="space-y-4">
          {/* Date Navigator */}
          <div className="sage-panel p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setPlanDate(new Date(planDate.getTime() - 86400000))}
                className="btn-circle !w-9 !h-9"
                title="วันก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4 text-[#142116]" />
              </button>
              <div className="text-center">
                <div className="text-sm font-bold text-[#142116] tracking-tight">
                  วัน{DAY_LABELS_TH[dailyPlan?.day_of_week ?? currentDayCode]}
                  {isToday && <span className="ml-2 sage-badge !py-0.5 !text-[10px]">วันนี้</span>}
                </div>
                <div className="text-[11px] text-[#586759] font-mono">{formatThaiDate(planDate)}</div>
              </div>
              <button
                onClick={() => setPlanDate(new Date(planDate.getTime() + 86400000))}
                className="btn-circle !w-9 !h-9"
                title="วันถัดไป"
              >
                <ChevronRight className="w-4 h-4 text-[#142116]" />
              </button>
              {!isToday && (
                <button onClick={() => setPlanDate(new Date())} className="btn-secondary !py-1.5">
                  กลับมาวันนี้
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
              <span className="sage-badge flex items-center gap-1.5 font-mono">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#567d63]" />
                จ่ายแล้ว {(dailyPlan?.summary.dispensed ?? 0) + (dailyPlan?.summary.taken_late ?? 0)}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#ffebe9] text-[#b91c1c] border border-[#fecaca] flex items-center gap-1.5 font-mono">
                <XCircle className="w-3.5 h-3.5" />
                ขาดยา {dailyPlan?.summary.missed ?? 0}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#f2f6f1] text-[#48564a] border border-[#d3ded1] flex items-center gap-1.5 font-mono">
                <Clock className="w-3.5 h-3.5 text-[#567d63]" />
                รอจ่าย {(dailyPlan?.summary.upcoming ?? 0) + (dailyPlan?.summary.due ?? 0)}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#e6f0ff] text-[#1d4ed8] border border-[#c7dbff] font-mono">
                วินัยการทานยา {dailyPlan?.summary.compliance_rate ?? 100}%
              </span>
            </div>
          </div>

          {loading ? (
            <LoadingSkeleton type="list" count={4} />
          ) : !dailyPlan || dailyPlan.items.length === 0 ? (
            <EmptyState
              title="ไม่มีมื้อยาที่ต้องจ่ายในวันนี้"
              description={`ไม่พบตารางการจ่ายยาสำหรับวัน${DAY_LABELS_TH[dailyPlan?.day_of_week ?? currentDayCode]} ตามเงื่อนไขที่เลือก`}
              icon={Inbox}
            />
          ) : (
            <div className="sage-panel p-5 sm:p-6">
              <div className="relative pl-6 sm:pl-8 space-y-3">
                {/* Timeline Spine */}
                <div className="absolute left-[9px] sm:left-[11px] top-2 bottom-2 w-px bg-[#dde7dc]" />

                {dailyPlan.items.map((item) => {
                  const meta = STATUS_META[item.status] ?? STATUS_META.UPCOMING;
                  const isDone = item.status === 'DISPENSED' || item.status === 'TAKEN_LATE';
                  const isMissed = item.status === 'MISSED';
                  return (
                    <div key={item.schedule_id} className="relative">
                      {/* Timeline Dot */}
                      <span
                        className={`absolute -left-6 sm:-left-8 top-4 w-[19px] h-[19px] sm:w-[23px] sm:h-[23px] rounded-full border-2 bg-white flex items-center justify-center ${
                          isDone
                            ? 'border-[#567d63] text-[#1f5c35]'
                            : isMissed
                            ? 'border-rose-400 text-rose-600'
                            : 'border-[#c3d1c0] text-[#728273]'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : isMissed ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                      </span>

                      <div className="p-4 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-[#142116] font-mono">
                              {formatThaiTime(item.scheduled_time)}
                            </span>
                            {item.label && (
                              <span className="px-2.5 py-0.5 rounded-full bg-white text-[#48564a] border border-[#d3ded1] text-[10px] font-bold">
                                {item.label}
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-xs text-[#142116] truncate">
                            {item.medication?.name || 'ไม่ทราบชื่อยา'}
                          </div>
                          <div className="text-[11px] text-[#586759] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span>ครั้งละ {item.amount_per_dose} เม็ด</span>
                            {item.medication?.meal_timing && (
                              <span>
                                • {item.medication.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'}
                              </span>
                            )}
                            <span>• {item.slot_number ? `ช่องที่ #${item.slot_number}` : 'อยู่ในคลัง'}</span>
                            {item.log_timestamp && (
                              <span className="font-mono text-[#1f5c35]">
                                • จ่ายจริง {formatThaiTimestamp(item.log_timestamp)}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-bold border shrink-0 self-start sm:self-center whitespace-nowrap ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

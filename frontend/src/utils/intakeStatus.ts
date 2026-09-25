import { IntakeLog } from '../types';

export const isTestIntake = (log: Pick<IntakeLog, 'note'>): boolean =>
  /\bdry[\s-]*run\b/i.test(log.note || '');

const statuses = {
  DISPENSED: { label: 'จ่ายยาสำเร็จ', badge: 'bg-green-100 text-green-800 border-green-200', dot: 'bg-green-600' },
  TAKEN_LATE: { label: 'จ่ายยาช้า', badge: 'bg-amber-100 text-amber-900 border-amber-300', dot: 'bg-amber-500' },
  FAILED: { label: 'จ่ายยาไม่สำเร็จ', badge: 'bg-red-100 text-red-800 border-red-200', dot: 'bg-red-600' },
  MISSED: { label: 'เลยเวลารับยา', badge: 'bg-rose-100 text-rose-800 border-rose-200', dot: 'bg-rose-500' },
  SKIPPED: { label: 'ข้ามมื้อยา', badge: 'bg-slate-100 text-slate-700 border-slate-300', dot: 'bg-slate-500' },
  DISPENSING: { label: 'กำลังจ่ายยา', badge: 'bg-blue-100 text-blue-800 border-blue-200', dot: 'bg-blue-500' },
  PENDING: { label: 'รอดำเนินการ', badge: 'bg-gray-100 text-gray-700 border-gray-300', dot: 'bg-gray-400' },
};

export const intakePresentation = (log: Pick<IntakeLog, 'status' | 'note'>) => {
  const result = statuses[log.status] || { label: 'ไม่ทราบสถานะ', badge: 'bg-gray-100 text-gray-700 border-gray-300', dot: 'bg-gray-400' };
  return isTestIntake(log)
    ? { label: `ทดสอบ · ${result.label}`, badge: 'bg-violet-100 text-violet-900 border-violet-300', dot: 'bg-violet-600' }
    : result;
};

export const isRealDispensed = (log: Pick<IntakeLog, 'status' | 'note'>) =>
  !isTestIntake(log) && (log.status === 'DISPENSED' || log.status === 'TAKEN_LATE');

export const summarizeIntakes = (logs: Pick<IntakeLog, 'status' | 'note'>[]) => ({
  dispensed: logs.filter(isRealDispensed).length,
  late: logs.filter(l => !isTestIntake(l) && l.status === 'TAKEN_LATE').length,
  failed: logs.filter(l => !isTestIntake(l) && l.status === 'FAILED').length,
  missed: logs.filter(l => !isTestIntake(l) && l.status === 'MISSED').length,
  skipped: logs.filter(l => !isTestIntake(l) && l.status === 'SKIPPED').length,
  tests: logs.filter(isTestIntake).length,
});

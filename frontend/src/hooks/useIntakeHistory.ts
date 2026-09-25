import { useEffect, useState } from 'react';
import { clientApi } from '../api/client';
import { IntakeLog, Medication } from '../types';

export function useIntakeHistory() {
  const [intakeLogs, setIntakeLogs] = useState<IntakeLog[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    let disposed = false;
    let busy = false;
    const load = async () => {
      if (disposed || busy || document.hidden) return;
      busy = true;
      try {
        const [logs, meds] = await Promise.all([clientApi.getIntakeLogs(), clientApi.getMedications()]);
        if (!disposed) {
          setIntakeLogs(logs);
          setMedications(meds);
          setLastUpdated(new Date());
          setError('');
        }
      } catch {
        if (!disposed) setError('อัปเดตประวัติไม่สำเร็จ ข้อมูลอาจยังไม่ล่าสุด ระบบจะลองใหม่อัตโนมัติ');
      } finally {
        busy = false;
        if (!disposed) setLoading(false);
      }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);
  return { intakeLogs, medications, loading, error, lastUpdated };
}

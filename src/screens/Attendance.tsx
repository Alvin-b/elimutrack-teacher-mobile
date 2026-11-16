import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Check, CheckCheck, UserX } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { AttendanceEntry } from '../lib/types';
import { termDays } from '../lib/curriculum';
import { todayISO } from '../lib/format';
import {
  Avatar, Badge, Button, Chips, Empty, ErrorNote, Page, SkeletonList,
} from '../components/ui';

const DAYS = termDays(7);

export default function AttendanceScreen() {
  const ctx = useApp();
  const [day, setDay] = useState(todayISO());
  const [records, setRecords] = useState<Record<string, 'present' | 'absent'>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [allSaving, setAllSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ records: AttendanceEntry[] }>('/api/attendance');
      const map: Record<string, 'present' | 'absent'> = {};
      for (const r of res.records) map[`${r.learnerId}|${r.day}`] = r.status;
      setRecords(map);
    } catch (err) {
      setError(friendlyError(err, 'Could not load the attendance register.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const statusOf = (learnerId: string) => records[`${learnerId}|${day}`] || 'present';

  const setStatus = async (learnerId: string, status: 'present' | 'absent') => {
    const key = `${learnerId}|${day}`;
    const previous = records[key];
    setRecords((prev) => ({ ...prev, [key]: status }));
    setSavingId(learnerId);
    setError('');
    try {
      await api.post('/api/attendance', { items: [{ learnerId, day, status }] });
    } catch (err) {
      setRecords((prev) => {
        const next = { ...prev };
        if (previous) next[key] = previous; else delete next[key];
        return next;
      });
      setError(friendlyError(err, 'Could not save that attendance change.'));
    } finally {
      setSavingId('');
    }
  };

  const markAll = async () => {
    if (!ctx.visibleLearners.length) return;
    const items = ctx.visibleLearners.map((l) => ({ learnerId: l.id, day, status: 'present' as const }));
    setAllSaving(true);
    setError('');
    try {
      await api.post('/api/attendance', { items });
      setRecords((prev) => {
        const next = { ...prev };
        for (const item of items) next[`${item.learnerId}|${day}`] = 'present';
        return next;
      });
      ctx.toast(`All ${items.length} learners marked present`);
    } catch (err) {
      setError(friendlyError(err, 'Could not save the register.'));
    } finally {
      setAllSaving(false);
    }
  };

  const summary = useMemo(() => {
    const present = ctx.visibleLearners.filter((l) => statusOf(l.id) === 'present').length;
    const total = ctx.visibleLearners.length;
    return { present, absent: total - present, total, pct: total ? Math.round((present / total) * 100) : 0 };
  }, [ctx.visibleLearners, records, day]);

  const selectedLabel = new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  return (
    <Page
      title="Attendance"
      subtitle={selectedLabel}
      onBack={ctx.back}
      action={(
        <button className="header-link" onClick={() => void markAll()} disabled={allSaving || !ctx.visibleLearners.length}>
          <CheckCheck size={16} /> All present
        </button>
      )}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      <div className="day-picker">
        {DAYS.map((d) => (
          <button key={d.iso} className={day === d.iso ? 'active' : ''} onClick={() => setDay(d.iso)}>
            <span>{d.label.split(' ')[0]}</span>
            <strong>{d.label.split(' ')[1]}</strong>
          </button>
        ))}
        <label className="day-picker-date">
          <CalendarCheck size={17} />
          <input type="date" value={day} max={todayISO()} onChange={(e) => setDay(e.target.value)} aria-label="Choose register day" />
        </label>
      </div>

      <div className="attendance-summary">
        <div className="attendance-ring" style={{ ['--pct' as string]: `${summary.pct}%` }}>
          <strong>{summary.pct}%</strong>
          <span>present</span>
        </div>
        <div className="attendance-counts">
          <div><span className="dot dot-green" /><strong>{summary.present}</strong> present</div>
          <div><span className="dot dot-rose" /><strong>{summary.absent}</strong> absent</div>
          <p>{summary.total} learners in this view</p>
        </div>
        <Button variant="soft" small loading={allSaving} onClick={() => void markAll()} disabled={!summary.total} icon={<Check size={15} />}>
          Mark all
        </Button>
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={6} />
      ) : ctx.visibleLearners.length === 0 ? (
        <Empty title="No learners to mark" hint="Choose another class or check that your roster is enabled." icon={<CalendarCheck size={26} />} />
      ) : (
        <div className="attendance-list">
          {ctx.visibleLearners.map((learner) => {
            const status = statusOf(learner.id);
            return (
              <div key={learner.id} className="attendance-row">
                <Avatar name={learner.name} size="sm" />
                <div className="attendance-name">
                  <strong>{learner.name}</strong>
                  <small>{learner.admissionNo} · {learner.attendancePct}% term</small>
                </div>
                <div className="attendance-toggle">
                  <button
                    className={status === 'present' ? 'present active' : 'present'}
                    onClick={() => void setStatus(learner.id, 'present')}
                    disabled={savingId === learner.id}
                    aria-label={`Mark ${learner.name} present`}
                  >
                    <Check size={15} /> Present
                  </button>
                  <button
                    className={status === 'absent' ? 'absent active' : 'absent'}
                    onClick={() => void setStatus(learner.id, 'absent')}
                    disabled={savingId === learner.id}
                    aria-label={`Mark ${learner.name} absent`}
                  >
                    <UserX size={15} /> Absent
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="attendance-note">
        <Badge tone="green">Saves instantly</Badge>
        <p>Unmarked learners are treated as present. Every tap is saved to the school register.</p>
      </div>
    </Page>
  );
}

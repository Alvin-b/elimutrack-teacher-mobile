import { useEffect, useMemo, useState } from 'react';
import { Clock3, MapPin } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { TimetableData } from '../lib/types';
import { subjectName } from '../lib/curriculum';
import { currentDayName } from '../lib/format';
import { Badge, Empty, ErrorNote, Page, SkeletonList } from '../components/ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function TimetableScreen() {
  const ctx = useApp();
  const [data, setData] = useState<TimetableData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [day, setDay] = useState(DAYS.includes(currentDayName()) ? currentDayName() : 'Monday');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.get<TimetableData>('/api/timetable'));
    } catch (err) {
      setError(friendlyError(err, 'Could not load your timetable.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const entries = useMemo(
    () => (data?.entries || [])
      .filter((e) => e.day === day)
      .sort((a, b) => a.period - b.period),
    [data, day],
  );

  const periods = useMemo(() => {
    if (data?.periods?.length) return data.periods;
    return Array.from({ length: 8 }, (_, i) => ({
      position: i + 1, label: `Period ${i + 1}`, startsAt: '', endsAt: '',
    }));
  }, [data]);

  const weekCounts = useMemo(() => {
    const entriesAll = data?.entries || [];
    return DAYS.map((d) => ({ day: d, count: entriesAll.filter((e) => e.day === d).length }));
  }, [data]);

  return (
    <Page
      title="My timetable"
      subtitle={ctx.session.staff?.name || 'Your week at school'}
      onBack={ctx.back}
      action={<Badge tone="green">{(data?.entries || []).length} lessons / week</Badge>}
    >
      <div className="week-strip">
        {weekCounts.map((d) => (
          <button key={d.day} className={day === d.day ? 'active' : ''} onClick={() => setDay(d.day)}>
            <span>{d.day.slice(0, 3)}</span>
            <strong>{d.count}</strong>
          </button>
        ))}
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={5} />
      ) : (
        <div className="timetable-list">
          {entries.length === 0 && (
            <Empty
              title="No lessons on this day"
              hint="Your administrator manages the school timetable. Your own lessons will appear here."
              icon={<Clock3 size={26} />}
            />
          )}
          {entries.length > 0 && periods.map((period) => {
            const entry = entries.find((e) => e.period === period.position);
            if (!entry) return null;
            return (
              <article key={`${period.position}-${entry.id}`} className="timetable-card">
                <div className="timetable-time">
                  <strong>{period.startsAt || `P${period.position}`}</strong>
                  <span>{period.endsAt || period.label}</span>
                </div>
                <div className="timetable-main">
                  <span className="timetable-subject">{subjectName(entry.subjectId)}</span>
                  <div className="timetable-meta">
                    <span>{entry.stream}</span>
                    <span>Period {entry.period}</span>
                    {entry.room && <span><MapPin size={13} /> {entry.room}</span>}
                  </div>
                </div>
                <span className="timetable-dot" />
              </article>
            );
          })}
        </div>
      )}

      <div className="timetable-note">
        <Clock3 size={16} />
        <p>Timetables are set by your school administrator. If a lesson is missing, ask them to update the school timetable.</p>
      </div>
    </Page>
  );
}

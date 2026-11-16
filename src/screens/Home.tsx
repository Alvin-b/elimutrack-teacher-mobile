import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight, BookOpen, CalendarCheck, ChevronDown, ClipboardCheck,
  Clock3, GraduationCap, MessageSquare, NotebookPen, Sparkles, TrendingUp,
  Users, Wallet,
} from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { DashboardData, LessonPlan, RecordOfWorkRow, SchemeRow, TimetableData } from '../lib/types';
import { money, currentDayName, greeting, longDate } from '../lib/format';
import { subjectName } from '../lib/curriculum';
import { Badge, Card, Empty, ErrorNote, SectionHead, SkeletonList } from '../components/ui';

export default function HomeScreen() {
  const ctx = useApp();
  const { session, has, visibleLearners } = ctx;
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [timetable, setTimetable] = useState<TimetableData | null>(null);
  const [schemes, setSchemes] = useState<SchemeRow[]>([]);
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [records, setRecords] = useState<RecordOfWorkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const stream = ctx.classFilter === 'All Streams' ? '' : ctx.classFilter;
  const name = session.staff?.name || session.user?.name || 'Teacher';
  const firstName = name.split(' ')[0];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const requests: Promise<unknown>[] = [
      has('dashboard')
        ? api.get<DashboardData>(`/api/dashboard?stream=${encodeURIComponent(stream)}`).then((d) => { if (!cancelled) setDashboard(d); }).catch(() => {})
        : Promise.resolve(),
      has('timetable')
        ? api.get<TimetableData>('/api/timetable').then((d) => { if (!cancelled) setTimetable(d); }).catch(() => {})
        : Promise.resolve(),
      has('schemes')
        ? api.get<{ rows: SchemeRow[] }>('/api/schemes').then((d) => { if (!cancelled) setSchemes(d.rows || []); }).catch(() => {})
        : Promise.resolve(),
      has('lesson_plans')
        ? api.get<{ plans: LessonPlan[] }>('/api/lesson-plans').then((d) => { if (!cancelled) setPlans(d.plans || []); }).catch(() => {})
        : Promise.resolve(),
      has('recordwork')
        ? api.get<{ rows: RecordOfWorkRow[] }>('/api/recordwork').then((d) => { if (!cancelled) setRecords(d.rows || []); }).catch(() => {})
        : Promise.resolve(),
    ];
    Promise.all(requests)
      .catch((err) => { if (!cancelled) setError(friendlyError(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [has, stream]);

  const today = currentDayName();
  const todayLessons = useMemo(
    () => (timetable?.entries || [])
      .filter((e) => e.day === today && (!stream || e.stream === stream))
      .sort((a, b) => a.period - b.period)
      .slice(0, 3),
    [timetable, today, stream],
  );

  const filteredSchemes = useMemo(
    () => schemes.filter((r) => !stream || r.stream === stream),
    [schemes, stream],
  );
  const filteredPlans = useMemo(
    () => plans.filter((p) => !stream || p.stream === stream),
    [plans, stream],
  );
  const filteredRecords = useMemo(
    () => records.filter((r) => !stream || r.stream === stream),
    [records, stream],
  );

  const outstanding = dashboard?.outstandingFees ?? visibleLearners.reduce((n, l) => n + l.feeBalance, 0);
  const learnerCount = dashboard?.learners ?? visibleLearners.length;
  const attendance = dashboard?.attendancePct ?? (visibleLearners.length
    ? Math.round(visibleLearners.reduce((n, l) => n + l.attendancePct, 0) / visibleLearners.length)
    : 0);

  const quickActions = [
    { route: 'attendance', service: 'attendance', label: 'Attendance', icon: CalendarCheck, tone: 'green' },
    { route: 'marks', service: 'marks', label: 'Enter marks', icon: ClipboardCheck, tone: 'blue' },
    { route: 'lessonplans', service: 'lesson_plans', label: 'Lesson plan', icon: BookOpen, tone: 'violet' },
    { route: 'recordwork', service: 'recordwork', label: 'Record work', icon: NotebookPen, tone: 'amber' },
  ].filter((a) => has(a.service));

  const fallbackActions = [
    { route: 'schemes', service: 'schemes', label: 'Scheme', icon: BookOpen, tone: 'green' },
    { route: 'progress', service: 'progress', label: 'Progress', icon: TrendingUp, tone: 'violet' },
    { route: 'whatsapp', service: 'whatsapp', label: 'Guardian', icon: MessageSquare, tone: 'blue' },
    { route: 'timetable', service: 'timetable', label: 'Timetable', icon: Clock3, tone: 'amber' },
  ].filter((a) => has(a.service));
  const shownActions = (quickActions.length >= 3 ? quickActions : [...quickActions, ...fallbackActions]).slice(0, 4);

  return (
    <div className="home">
      <header className="home-top">
        <div className="home-brand">
          <span className="home-logo"><GraduationCap size={20} /></span>
          <div>
            <span>{session.tenant?.name || 'Your school'}</span>
            <small>Teacher workspace</small>
          </div>
        </div>
        <button className="home-avatar" onClick={() => ctx.navigate('account')} aria-label="Open my account">
          {(name || 'T').split(/\s+/).slice(0, 2).map((p) => p[0]).join('')}
        </button>
      </header>

      <section className="home-hero">
        <div className="hero-date">{longDate()}</div>
        <h1>{greeting()}, {firstName}.</h1>
        <p>Here is your school day, at a glance.</p>

        <label className="class-picker">
          <span><Users size={16} /> Viewing</span>
          <select value={ctx.classFilter} onChange={(e) => ctx.setClassFilter(e.target.value)}>
            <option value="All Streams">All my classes</option>
            {ctx.streams.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <ChevronDown size={16} />
        </label>
      </section>

      <section className="hero-stats">
        <div>
          <span>Learners</span>
          <strong>{learnerCount}</strong>
        </div>
        <div>
          <span>Attendance</span>
          <strong>{attendance}%</strong>
        </div>
        {(has('fees') || session.role === 'admin') && (
          <div>
            <span>Fee balance</span>
            <strong className="stat-money">{money(outstanding).replace('KES ', '')}</strong>
          </div>
        )}
      </section>

      <div className="home-body">
        {error && <ErrorNote message={error} />}

        <SectionHead
          title="Your day"
          action={has('timetable') ? <button className="link-btn" onClick={() => ctx.navigate('timetable')}>Full timetable <ArrowRight size={14} /></button> : undefined}
        />
        {loading && has('timetable') ? (
          <SkeletonList rows={2} />
        ) : todayLessons.length ? (
          <div className="day-strip">
            {todayLessons.map((entry) => {
              const period = timetable?.periods.find((p) => p.position === entry.period);
              return (
                <button key={entry.id} className="day-card" onClick={() => ctx.navigate('timetable')}>
                  <span className="day-card-time">{period?.startsAt || `P${entry.period}`}</span>
                  <span className="day-card-subject">{subjectName(entry.subjectId)}</span>
                  <span className="day-card-meta">{entry.stream}</span>
                  {entry.room && <span className="day-card-room">{entry.room}</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <Card className="day-empty">
            <span className="day-empty-icon"><Clock3 size={20} /></span>
            <div>
              <strong>{has('timetable') ? 'No lessons scheduled today' : 'Timetable not enabled'}</strong>
              <p>{has('timetable') ? 'Your timetable is clear — a good time to catch up on records.' : 'Your admin has not added this task to your account.'}</p>
            </div>
          </Card>
        )}

        <SectionHead title="Quick actions" />
        {shownActions.length ? (
          <div className="quick-grid">
            {shownActions.map((action) => {
              const Icon = action.icon;
              return (
                <button key={action.route} className={`quick-action quick-${action.tone}`} onClick={() => ctx.navigate(action.route)}>
                  <span><Icon size={21} /></span>
                  {action.label}
                </button>
              );
            })}
          </div>
        ) : (
          <Empty title="No tasks enabled yet" hint="Your administrator will allocate your tasks. Check back soon." icon={<Sparkles size={24} />} />
        )}

        <SectionHead
          title="Teaching work"
          action={<button className="link-btn" onClick={() => ctx.navigate('tasks')}>All tasks <ArrowRight size={14} /></button>}
        />
        <Card className="work-list">
          {has('schemes') && (
            <WorkRow
              icon={<BookOpen size={18} />}
              tone="violet"
              label="Scheme rows"
              value={filteredSchemes.length}
              hint={filteredSchemes.length ? 'Ready for this term' : 'Start your term plan'}
              onClick={() => ctx.navigate('schemes')}
            />
          )}
          {has('lesson_plans') && (
            <WorkRow
              icon={<NotebookPen size={18} />}
              tone="blue"
              label="Lesson plans"
              value={filteredPlans.length}
              hint={filteredPlans.length ? 'Prepared and stored' : 'Prepare your first plan'}
              onClick={() => ctx.navigate('lessonplans')}
            />
          )}
          {has('recordwork') && (
            <WorkRow
              icon={<ClipboardCheck size={18} />}
              tone="green"
              label="Lessons recorded"
              value={filteredRecords.length}
              hint={filteredRecords.length ? 'Work covered logged' : 'Log a lesson you taught'}
              onClick={() => ctx.navigate('recordwork')}
            />
          )}
          {!has('schemes') && !has('lesson_plans') && !has('recordwork') && (
            <p className="muted-line">Teaching records are not enabled for your account.</p>
          )}
        </Card>

        {has('fees') && visibleLearners.some((l) => l.feeBalance > 0) && (
          <>
            <SectionHead title="Needs attention" />
            <Card className="attention-card">
              <span className="attention-icon"><Wallet size={20} /></span>
              <div>
                <strong>{visibleLearners.filter((l) => l.feeBalance > 0).length} learners have a fee balance</strong>
                <p>Review balances or post an M-PESA receipt.</p>
              </div>
              <button className="mini-action" onClick={() => ctx.navigate('fees')}>Open</button>
            </Card>
          </>
        )}

        <div className="home-tip">
          <Sparkles size={16} />
          <p>Tip: use the class picker above to focus every screen on one stream.</p>
        </div>
      </div>
    </div>
  );
}

function WorkRow({
  icon, tone, label, value, hint, onClick,
}: {
  icon: ReactNode;
  tone: string;
  label: string;
  value: number;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button className="work-row" onClick={onClick}>
      <span className={`work-icon work-${tone}`}>{icon}</span>
      <span className="work-main">
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <span className="work-value">{value}</span>
      <ArrowRight size={17} className="work-arrow" />
    </button>
  );
}

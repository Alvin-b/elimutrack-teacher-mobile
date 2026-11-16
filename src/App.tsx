import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  Award, BookMarked, BookOpen, CalendarCheck, CalendarRange, ClipboardCheck,
  Clock3, CreditCard, Eye, FileSpreadsheet, GraduationCap, Home, KeyRound,
  Layers3, LayoutGrid, LibraryBig, MessageSquare, NotebookPen, TrendingUp,
  UserRound, Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api, ApiError, loadSession } from './lib/api';
import { AppContext, type ToastTone } from './lib/context';
import type { Learner, Session } from './lib/types';
import { STREAMS } from './lib/curriculum';
import { ToastHost } from './components/ui';
import Login, { ForcedLoginChange } from './screens/Login';
import HomeScreen from './screens/Home';
import TasksScreen from './screens/Tasks';
import LearnersScreen from './screens/Learners';
import AccountScreen from './screens/Account';
import MarksScreen from './screens/Marks';
import AttendanceScreen from './screens/Attendance';
import ObservationsScreen from './screens/Observations';
import SchemesScreen from './screens/Schemes';
import LessonPlansScreen from './screens/LessonPlans';
import RecordWorkScreen from './screens/RecordWork';
import ProgressScreen from './screens/Progress';
import TimetableScreen from './screens/Timetable';
import BroadsheetScreen from './screens/Broadsheet';
import ReportCardsScreen from './screens/ReportCards';
import PathwaysScreen from './screens/Pathways';
import KicdScreen from './screens/Kicd';
import ResourcesScreen from './screens/Resources';
import FeesScreen from './screens/Fees';
import WhatsAppScreen from './screens/WhatsApp';

export type ModuleDef = {
  key: string;
  label: string;
  short: string;
  hint: string;
  service: string;
  group: 'Teaching' | 'Assessment' | 'Learners & school';
  icon: LucideIcon;
  accent: 'green' | 'amber' | 'blue' | 'violet' | 'rose';
};

export const MODULES: ModuleDef[] = [
  { key: 'attendance', label: 'Attendance register', short: 'Attendance', hint: 'Mark today’s class in a few taps', service: 'attendance', group: 'Teaching', icon: CalendarCheck, accent: 'green' },
  { key: 'marks', label: 'Marksbook', short: 'Marks', hint: 'Capture and update assessment scores', service: 'marks', group: 'Assessment', icon: ClipboardCheck, accent: 'blue' },
  { key: 'lessonplans', label: 'Lesson plans', short: 'Lesson plans', hint: 'Prepare and keep your lesson plans', service: 'lesson_plans', group: 'Teaching', icon: BookOpen, accent: 'violet' },
  { key: 'schemes', label: 'Schemes of work', short: 'Schemes', hint: 'Termly schemes built from KICD designs', service: 'schemes', group: 'Teaching', icon: CalendarRange, accent: 'amber' },
  { key: 'recordwork', label: 'Record of work', short: 'Record of work', hint: 'Log the lessons you actually taught', service: 'recordwork', group: 'Teaching', icon: NotebookPen, accent: 'green' },
  { key: 'timetable', label: 'My timetable', short: 'Timetable', hint: 'This week’s lessons and rooms', service: 'timetable', group: 'Teaching', icon: Clock3, accent: 'blue' },
  { key: 'progress', label: 'Learner progress', short: 'Progress', hint: 'Capture competency progress notes', service: 'progress', group: 'Learners & school', icon: TrendingUp, accent: 'violet' },
  { key: 'kicd', label: 'KICD designs', short: 'KICD designs', hint: 'Browse curriculum designs by grade', service: 'kicd', group: 'Teaching', icon: LibraryBig, accent: 'rose' },
  { key: 'resources', label: 'Approved resources', short: 'Resources', hint: 'KICD-approved books and materials', service: 'kicd', group: 'Teaching', icon: BookMarked, accent: 'amber' },
  { key: 'observations', label: 'Observations', short: 'Observations', hint: 'Quick qualitative notes on learners', service: 'observations', group: 'Assessment', icon: Eye, accent: 'rose' },
  { key: 'broadsheet', label: 'Broadsheet', short: 'Broadsheet', hint: 'Ranked class performance overview', service: 'broadsheet', group: 'Assessment', icon: FileSpreadsheet, accent: 'blue' },
  { key: 'reportcards', label: 'Report cards', short: 'Report cards', hint: 'Competency report cards, print ready', service: 'reportcards', group: 'Assessment', icon: Award, accent: 'amber' },
  { key: 'pathways', label: 'Pathway guidance', short: 'Pathways', hint: 'Grade 9 senior-school recommendations', service: 'pathways', group: 'Assessment', icon: GraduationCap, accent: 'violet' },
  { key: 'learners', label: 'Learners', short: 'Learners', hint: 'Your class list and learner profiles', service: 'learners', group: 'Learners & school', icon: Users, accent: 'green' },
  { key: 'fees', label: 'Fee payments', short: 'Fees', hint: 'Post receipts and view balances', service: 'fees', group: 'Learners & school', icon: CreditCard, accent: 'amber' },
  { key: 'whatsapp', label: 'Guardian messages', short: 'WhatsApp', hint: 'Send updates to guardians', service: 'whatsapp', group: 'Learners & school', icon: MessageSquare, accent: 'green' },
];

export const MODULE_BY_KEY: Record<string, ModuleDef> = Object.fromEntries(MODULES.map((m) => [m.key, m]));

const SCREENS: Record<string, ComponentType> = {
  marks: MarksScreen,
  attendance: AttendanceScreen,
  observations: ObservationsScreen,
  schemes: SchemesScreen,
  lessonplans: LessonPlansScreen,
  recordwork: RecordWorkScreen,
  progress: ProgressScreen,
  timetable: TimetableScreen,
  broadsheet: BroadsheetScreen,
  reportcards: ReportCardsScreen,
  pathways: PathwaysScreen,
  kicd: KicdScreen,
  resources: ResourcesScreen,
  fees: FeesScreen,
  whatsapp: WhatsAppScreen,
  learners: LearnersScreen,
};

const TABS = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'tasks', label: 'Tasks', icon: LayoutGrid },
  { key: 'learners', label: 'Learners', icon: Users },
  { key: 'account', label: 'Me', icon: UserRound },
];

const GUEST: Session = {
  authenticated: false, user: null, tenant: null, role: 'guest',
  services: [], streams: null, staff: null,
};

function tabForRoute(route: string): string {
  if (route === 'home' || route === 'tasks' || route === 'learners' || route === 'account') return route;
  return '';
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState('');
  const [learners, setLearners] = useState<Learner[]>([]);
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('All Streams');
  const [route, setRoute] = useState('home');
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: ToastTone }[]>([]);
  const historyRef = useRef<string[]>([]);

  const toast = useCallback((message: string, tone: ToastTone = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
  }, []);

  const refreshSession = useCallback(async () => {
    const next = await loadSession();
    setSession(next || GUEST);
    setBootError('');
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSession()
      .then((next) => { if (!cancelled) setSession(next || GUEST); })
      .catch((err) => { if (!cancelled) setBootError(err instanceof Error ? err.message : 'Could not reach your school.'); })
      .finally(() => { if (!cancelled) setBooting(false); });
    return () => { cancelled = true; };
  }, []);

  const refreshLearners = useCallback(async () => {
    if (!session?.authenticated) { setLearners([]); return; }
    try {
      const res = await api.get<{ learners: Learner[] }>('/api/learners');
      setLearners(res.learners || []);
    } catch (err) {
      // A teacher may have marks access without the learner roster service.
      // That is an entitlement, not a screen-blocking failure.
      if (!(err instanceof ApiError && (err.status === 401 || err.code === 'SERVICE_DENIED'))) {
        toast(err instanceof Error ? err.message : 'Could not load learners', 'err');
      }
      setLearners([]);
    }
  }, [session?.authenticated, toast]);

  useEffect(() => {
    if (session?.authenticated && !session.staff?.mustChangeLogin) void refreshLearners();
  }, [session?.authenticated, session?.staff?.mustChangeLogin, refreshLearners]);

  useEffect(() => {
    if (!session?.authenticated) return;
    const first = session.streams?.[0] || 'All Streams';
    setClassFilter((prev) => (prev === 'All Streams' ? (session.streams && session.streams.length === 1 ? first : prev) : prev));
  }, [session?.authenticated, session?.streams]);

  const streams = useMemo(() => {
    if (session?.streams) return session.streams;
    const fromLearners = [...new Set(learners.map((l) => l.stream))].filter(Boolean).sort();
    return fromLearners.length ? fromLearners : [...STREAMS];
  }, [session?.streams, learners]);

  const visibleLearners = useMemo(() => {
    const q = query.trim().toLowerCase();
    return learners.filter((l) => {
      if (classFilter !== 'All Streams' && l.stream !== classFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.admissionNo.toLowerCase().includes(q) ||
        l.nemisUpi.toLowerCase().includes(q)
      );
    });
  }, [learners, classFilter, query]);

  const navigate = useCallback((next: string) => {
    setRoute((current) => {
      if (next !== current) historyRef.current.push(current);
      return next;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const back = useCallback(() => {
    const prev = historyRef.current.pop();
    setRoute(prev || 'home');
    window.scrollTo({ top: 0 });
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout'); } catch { /* already signed out */ }
    setSession(GUEST);
    setLearners([]);
    setRoute('home');
    historyRef.current = [];
  }, []);

  const has = useCallback((service: string) => {
    if (session?.role === 'admin') return true;
    return !!session?.services?.includes(service);
  }, [session?.role, session?.services]);

  if (booting) {
    return (
      <div className="boot">
        <div className="brand-mark"><GraduationCap size={30} /></div>
        <span className="spinner" />
        <p>Opening your teacher workspace…</p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="boot">
        <div className="brand-mark"><GraduationCap size={30} /></div>
        <h2>We couldn’t reach your school</h2>
        <p className="boot-error">{bootError}</p>
        <button className="btn btn-primary" onClick={() => { setBooting(true); setBootError(''); void refreshSession().finally(() => setBooting(false)); }}>
          Try again
        </button>
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <>
        <Login onSignedIn={async () => { await refreshSession(); }} />
        <ToastHost toasts={toasts} />
      </>
    );
  }

  if (session.staff?.mustChangeLogin) {
    return (
      <>
        <ForcedLoginChange
          session={session}
          onDone={async () => { await refreshSession(); toast('Your login is ready'); }}
        />
        <ToastHost toasts={toasts} />
      </>
    );
  }

  const ctx = {
    session, learners, visibleLearners, streams, classFilter, setClassFilter,
    query, setQuery, refreshLearners, refreshSession, navigate, back, toast, logout, has,
  };

  const module = MODULE_BY_KEY[route];
  const Screen = SCREENS[route];
  const allowed = module ? has(module.service) : true;

  let content: ReactNode;
  if (route === 'home') content = <HomeScreen />;
  else if (route === 'tasks') content = <TasksScreen />;
  else if (route === 'account') content = <AccountScreen />;
  else if (route === 'learners') {
    content = has('learners') ? <LearnersScreen /> : <NotGranted module={MODULE_BY_KEY.learners} onBack={back} />;
  } else if (Screen && allowed) {
    content = <Screen />;
  } else if (Screen) {
    content = <NotGranted module={module} onBack={back} />;
  } else {
    content = <HomeScreen />;
  }

  const activeTab = tabForRoute(route);

  return (
    <AppContext.Provider value={ctx}>
      <div className="app">
        <main className={activeTab ? 'app-main with-tabs' : 'app-main with-tabs with-back'}>{content}</main>
        <nav className="tabbar" aria-label="Primary">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button key={tab.key} className={active ? 'active' : ''} onClick={() => { historyRef.current = []; navigate(tab.key); }}>
                <span className="tab-icon"><Icon size={21} strokeWidth={active ? 2.4 : 1.9} /></span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
        <ToastHost toasts={toasts} />
      </div>
    </AppContext.Provider>
  );
}

function NotGranted({ module, onBack }: { module: ModuleDef; onBack: () => void }) {
  const Icon = module?.icon || Layers3;
  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head-row">
          <button className="icon-btn" onClick={onBack} aria-label="Go back">←</button>
          <div className="page-titles"><h1>{module?.short || 'Task'}</h1></div>
        </div>
      </div>
      <div className="page-body">
        <div className="empty card">
          <div className="empty-icon"><Icon size={26} /></div>
          <h3>Not enabled for you</h3>
          <p>
            Your administrator controls which tasks appear in this app. Ask them to grant you
            <strong> {module?.label || 'this task'}</strong> if you need it.
          </p>
          <button className="btn btn-soft" onClick={onBack}>Back to my workspace</button>
        </div>
      </div>
    </div>
  );
}

export { KeyRound };

import { useState, type FormEvent } from 'react';
import {
  BookOpenCheck, Check, ChevronRight, GraduationCap, KeyRound, LogOut,
  RefreshCw, School, ShieldCheck, Users,
} from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import { MODULES } from '../App';
import { initials } from '../lib/format';
import {
  Avatar, Badge, Button, ErrorNote, Field, Input, Page, Sheet,
} from '../components/ui';

export default function AccountScreen() {
  const ctx = useApp();
  const { session } = ctx;
  const staff = session.staff;
  const name = staff?.name || session.user?.name || 'Teacher';
  const enabled = MODULES.filter((m) => ctx.has(m.service));
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(staff?.username || '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const changeLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 6) { setError('Use at least 6 characters for the new password.'); return; }
    if (next !== confirm) { setError('The new passwords do not match.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.post('/api/auth/change-login', {
        username: username.trim().toLowerCase(),
        currentPassword: current,
        newPassword: next,
      });
      await ctx.refreshSession();
      setOpen(false);
      setCurrent(''); setNext(''); setConfirm('');
      ctx.toast('Your school login has been updated');
    } catch (err) {
      setError(friendlyError(err, 'Could not update your login.'));
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await ctx.refreshSession();
    await ctx.refreshLearners();
    setRefreshing(false);
    ctx.toast('Workspace refreshed');
  };

  return (
    <Page title="My account" subtitle="Profile and school access">
      <section className="profile-hero">
        <span className="profile-avatar">{initials(name)}</span>
        <div>
          <h2>{name}</h2>
          <p>{staff ? `@${staff.username}` : session.user?.email || 'School account'}</p>
          <div className="profile-hero-badges">
            <Badge tone={session.role === 'admin' ? 'violet' : 'green'}>
              {session.role === 'admin' ? 'Administrator' : 'Teacher'}
            </Badge>
            {session.tenant?.plan && <Badge tone="neutral">{session.tenant.plan} plan</Badge>}
          </div>
        </div>
      </section>

      <div className="account-cards">
        <div className="account-card">
          <span className="account-icon green"><School size={19} /></span>
          <div><span>School</span><strong>{session.tenant?.name || '—'}</strong></div>
        </div>
        <div className="account-card">
          <span className="account-icon blue"><Users size={19} /></span>
          <div><span>Classes assigned</span><strong>{ctx.streams.length}</strong></div>
        </div>
        <div className="account-card">
          <span className="account-icon violet"><BookOpenCheck size={19} /></span>
          <div><span>Tasks enabled</span><strong>{enabled.length} of {MODULES.length}</strong></div>
        </div>
      </div>

      <div className="section-head"><h2>My classes</h2></div>
      <div className="class-list">
        {ctx.streams.map((stream) => (
          <span key={stream} className="class-pill">{stream}</span>
        ))}
        {ctx.streams.length === 0 && <p className="muted-line">No classes assigned yet.</p>}
      </div>

      <div className="section-head"><h2>My tasks</h2><span className="muted-count">Allocated by admin</span></div>
      <div className="enabled-grid">
        {enabled.map((m) => {
          const Icon = m.icon;
          return (
            <button key={m.key} className="enabled-task" onClick={() => ctx.navigate(m.key)}>
              <span className={`task-icon task-${m.accent}`}><Icon size={18} /></span>
              <span>{m.short}</span>
              <Check size={14} className="enabled-check" />
            </button>
          );
        })}
        {enabled.length === 0 && <p className="muted-line">No tasks have been allocated to your account yet.</p>}
      </div>

      <div className="section-head"><h2>Account</h2></div>
      <div className="settings-list">
        {staff && (
          <button className="settings-row" onClick={() => { setError(''); setOpen(true); }}>
            <span className="settings-icon"><KeyRound size={19} /></span>
            <span><strong>Change my school login</strong><small>Username and password</small></span>
            <ChevronRight size={18} />
          </button>
        )}
        <button className="settings-row" onClick={() => void refresh()} disabled={refreshing}>
          <span className="settings-icon"><RefreshCw size={19} className={refreshing ? 'spin' : ''} /></span>
          <span><strong>Refresh my workspace</strong><small>Sync classes, tasks and learners</small></span>
          <ChevronRight size={18} />
        </button>
        <button className="settings-row danger" onClick={() => {
          if (window.confirm('Sign out of ElimuTrack on this phone?')) void ctx.logout();
        }}>
          <span className="settings-icon"><LogOut size={19} /></span>
          <span><strong>Sign out</strong><small>You will need your school login again</small></span>
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="account-foot">
        <span className="account-logo"><GraduationCap size={18} /></span>
        <p>ElimuTrack Teacher · v1.0<br />Built for Kenyan CBC classrooms.</p>
      </div>

      <div className="privacy-note">
        <ShieldCheck size={16} />
        <p>Your school controls your access. Task visibility and class assignments are managed by your administrator.</p>
      </div>

      <Sheet
        open={open}
        title="Change my login"
        subtitle={`Signed in as @${staff?.username || ''}`}
        onClose={() => setOpen(false)}
        footer={<Button type="submit" full loading={busy} onClick={() => {
          (document.getElementById('account-login-form') as HTMLFormElement | null)?.requestSubmit();
        }}>Update my login</Button>}
      >
        <form id="account-login-form" onSubmit={changeLogin} className="form-stack">
          {error && <ErrorNote message={error} />}
          <Field label="Username" hint="Letters, numbers, dots, dashes or underscores.">
            <Input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} autoCapitalize="none" required />
          </Field>
          <Field label="Current password">
            <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label="New password">
            <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={6} required />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={6} required />
          </Field>
        </form>
      </Sheet>
    </Page>
  );
}

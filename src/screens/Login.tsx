import { useState, type FormEvent } from 'react';
import {
  ArrowRight, Eye, EyeOff, GraduationCap, KeyRound, LockKeyhole,
  ShieldCheck, Sparkles, UserRound,
} from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import type { Session } from '../lib/types';
import { Button, ErrorNote, Field, Input } from '../components/ui';

export default function Login({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/api/auth/login', { username: username.trim(), password });
      await onSignedIn();
    } catch (err) {
      setError(friendlyError(err, 'Could not sign you in. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-top">
        <div className="auth-brand">
          <span className="brand-mark light"><GraduationCap size={24} /></span>
          <div>
            <strong>ElimuTrack</strong>
            <span>Teacher</span>
          </div>
        </div>

        <div className="auth-hero">
          <span className="auth-kicker"><Sparkles size={13} /> Your school, in your pocket</span>
          <h1>Good teaching starts with a clear day.</h1>
          <p>Marks, attendance and your class work — organised for the way you actually move through school.</p>
        </div>

        <div className="auth-orbit orbit-one" />
        <div className="auth-orbit orbit-two" />
        <div className="auth-dots" />
      </section>

      <section className="auth-sheet">
        <div className="auth-sheet-grabber" />
        <div className="auth-sheet-head">
          <h2>Welcome back</h2>
          <p>Use the school login your administrator created for you.</p>
        </div>

        <form onSubmit={submit} className="auth-form">
          {error && <ErrorNote message={error} />}
          <Field label="Username" htmlFor="login-username">
            <div className="input-with-icon">
              <UserRound size={18} />
              <Input
                id="login-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. j.kamau"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username"
                required
              />
            </div>
          </Field>

          <Field label="Password" htmlFor="login-password">
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your school password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="input-trailing"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>

          <Button type="submit" full loading={busy} disabled={!username.trim() || !password}>
            Sign in to my workspace <ArrowRight size={18} />
          </Button>
        </form>

        <div className="auth-note">
          <ShieldCheck size={17} />
          <p>
            Your account is created and controlled by your school administrator. If you cannot sign in,
            ask them to reset your login.
          </p>
        </div>

        <p className="auth-foot">ElimuTrack · Competency-Based Curriculum · Kenya</p>
      </section>
    </div>
  );
}

export function ForcedLoginChange({ session, onDone }: { session: Session; onDone: () => Promise<void> }) {
  const staff = session.staff!;
  const [username, setUsername] = useState(staff.username);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < 6) { setError('Use at least 6 characters for your new password.'); return; }
    if (next !== confirm) { setError('The new passwords do not match.'); return; }
    setBusy(true);
    try {
      await api.post('/api/auth/change-login', {
        username: username.trim().toLowerCase(),
        currentPassword: current,
        newPassword: next,
      });
      await onDone();
    } catch (err) {
      setError(friendlyError(err, 'Could not update your login.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth auth-change">
      <section className="auth-top compact">
        <div className="auth-brand">
          <span className="brand-mark light"><GraduationCap size={24} /></span>
          <div><strong>ElimuTrack</strong><span>Teacher</span></div>
        </div>
        <div className="auth-hero">
          <span className="auth-kicker"><KeyRound size={13} /> First sign-in</span>
          <h1>Make this account yours.</h1>
          <p>Your administrator set a temporary login. Choose your own username and password to continue.</p>
        </div>
        <div className="auth-orbit orbit-one" />
      </section>

      <section className="auth-sheet">
        <div className="auth-sheet-grabber" />
        <div className="auth-sheet-head">
          <h2>Set your login</h2>
          <p>You only need to do this once.</p>
        </div>
        <form onSubmit={submit} className="auth-form">
          {error && <ErrorNote message={error} />}
          <Field label="Username" hint="Letters, numbers, dots, dashes or underscores.">
            <Input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} autoCapitalize="none" required />
          </Field>
          <Field label="Current temporary password">
            <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label="New password">
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <Input
                type={show ? 'text' : 'password'}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                autoComplete="new-password"
                minLength={6}
                required
              />
              <button type="button" className="input-trailing" onClick={() => setShow((v) => !v)} aria-label="Show passwords">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={6} required />
          </Field>
          <Button type="submit" full loading={busy} disabled={!current || !next || !confirm}>Save and enter my workspace</Button>
        </form>
      </section>
    </div>
  );
}

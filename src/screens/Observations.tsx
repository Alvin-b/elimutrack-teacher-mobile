import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Eye, Plus, Shuffle, Sparkles } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { Observation } from '../lib/types';
import { shortDate, todayISO } from '../lib/format';
import {
  Avatar, Button, Chips, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList, Textarea,
} from '../components/ui';

export default function ObservationsScreen() {
  const ctx = useApp();
  const [history, setHistory] = useState<Observation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [learnerId, setLearnerId] = useState('');
  const [day, setDay] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ observations: Observation[] }>('/api/observations');
      setHistory(res.observations || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load observations.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => {
    const q = ctx.query.trim().toLowerCase();
    return history.filter((o) => {
      if (ctx.classFilter !== 'All Streams' && o.stream !== ctx.classFilter) return false;
      if (!q) return true;
      return o.learnerName.toLowerCase().includes(q) || o.note.toLowerCase().includes(q);
    });
  }, [history, ctx.classFilter, ctx.query]);

  const openForm = () => {
    setLearnerId(ctx.visibleLearners[0]?.id || '');
    setDay(todayISO());
    setNote('');
    setFormError('');
    setOpen(true);
  };

  const randomLearner = () => {
    const pool = ctx.visibleLearners.filter((l) => l.id !== learnerId);
    if (!pool.length) return;
    setLearnerId(pool[Math.floor(Math.random() * pool.length)].id);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!learnerId || !note.trim()) {
      setFormError('Choose a learner and write your observation.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await api.post('/api/observations', { items: [{ learnerId, day, note: note.trim() }] });
      setOpen(false);
      await load();
      ctx.toast('Observation saved');
    } catch (err) {
      setFormError(friendlyError(err, 'Could not save this observation.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page
      title="Observations"
      subtitle="Small notes that make a big difference"
      onBack={ctx.back}
      action={<button className="icon-btn filled" onClick={openForm} aria-label="New observation"><Plus size={20} /></button>}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      <div className="observation-hero">
        <span><Eye size={22} /></span>
        <div>
          <strong>Notice the learning</strong>
          <p>Capture a moment of curiosity, effort or growth while it is fresh.</p>
        </div>
        <button onClick={openForm}><Sparkles size={17} /> Write</button>
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      <div className="section-head">
        <h2>Recent notes</h2>
        <span className="muted-count">{filtered.length}</span>
      </div>

      {loading ? (
        <SkeletonList rows={5} />
      ) : filtered.length === 0 ? (
        <Empty
          title={history.length ? 'No notes match this view' : 'No observations yet'}
          hint="Write your first observation after a lesson — one sentence is enough."
          icon={<Eye size={26} />}
          action={<Button variant="soft" icon={<Plus size={16} />} onClick={openForm}>New observation</Button>}
        />
      ) : (
        <div className="observation-list">
          {filtered.map((o) => (
            <article key={o.id} className="observation-card">
              <div className="observation-top">
                <Avatar name={o.learnerName} size="sm" />
                <div>
                  <strong>{o.learnerName}</strong>
                  <small>{o.stream} · {shortDate(o.day)}</small>
                </div>
                <span className="observation-author">{o.author || 'Teacher'}</span>
              </div>
              <p>{o.note}</p>
            </article>
          ))}
        </div>
      )}

      <Sheet
        open={open}
        title="New observation"
        subtitle="One clear moment, in your own words"
        onClose={() => setOpen(false)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          (document.getElementById('observation-form') as HTMLFormElement | null)?.requestSubmit();
        }}>Save observation</Button>}
      >
        <form id="observation-form" onSubmit={save} className="form-stack">
          {formError && <ErrorNote message={formError} />}
          <Field label="Learner">
            <div className="inline-input">
              <Select value={learnerId} onChange={(e) => setLearnerId(e.target.value)} required>
                <option value="">Choose a learner…</option>
                {ctx.visibleLearners.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.stream}</option>)}
              </Select>
              <button type="button" className="shuffle-btn" onClick={randomLearner} aria-label="Pick a random learner"><Shuffle size={18} /></button>
            </div>
          </Field>
          <Field label="Date">
            <Input type="date" value={day} max={todayISO()} onChange={(e) => setDay(e.target.value)} required />
          </Field>
          <Field label="What did you notice?" hint={`${note.length} characters`}>
            <Textarea
              rows={5}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Amina explained her group’s strategy clearly and helped a classmate who was stuck."
              required
            />
          </Field>
        </form>
      </Sheet>
    </Page>
  );
}

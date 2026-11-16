import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2, TrendingUp } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { ProgressRecord } from '../lib/types';
import { defaultTerm, subjectsForStream, subjectName } from '../lib/curriculum';
import { shortDate, todayISO } from '../lib/format';
import {
  Avatar, Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page,
  Select, Sheet, SkeletonList, Textarea,
} from '../components/ui';

const STAGES = ['Beginning', 'Developing', 'Secure', 'Exceeding'] as const;
type Stage = typeof STAGES[number];

const STAGE_TONE: Record<Stage, 'rose' | 'amber' | 'blue' | 'green'> = {
  Beginning: 'rose', Developing: 'amber', Secure: 'blue', Exceeding: 'green',
};

export default function ProgressScreen() {
  const ctx = useApp();
  const [records, setRecords] = useState<ProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const stream = ctx.classFilter !== 'All Streams' ? ctx.classFilter : (ctx.streams[0] || '');
  const subjects = useMemo(() => subjectsForStream(stream), [stream]);
  const [form, setForm] = useState({
    learnerId: '', subjectId: subjects[0]?.id || '', strand: '', subStrand: '',
    term: defaultTerm(), day: todayISO(), stage: 'Developing' as Stage, note: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ records: ProgressRecord[] }>('/api/progress');
      setRecords(res.records || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load progress records.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const visible = useMemo(
    () => records.filter((r) => (!stream || r.stream === stream)),
    [records, stream],
  );

  const openForm = () => {
    const learners = ctx.visibleLearners;
    setForm({
      learnerId: learners[0]?.id || '',
      subjectId: subjects[0]?.id || '',
      strand: '', subStrand: '', term: defaultTerm(), day: todayISO(),
      stage: 'Developing', note: '',
    });
    setFormError('');
    setOpen(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.learnerId || !form.note.trim()) {
      setFormError('Choose a learner and write a progress note.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await api.post('/api/progress', { ...form, note: form.note.trim() });
      setOpen(false);
      await load();
      ctx.toast('Progress note saved');
    } catch (err) {
      setFormError(friendlyError(err, 'Could not save this progress note.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (record: ProgressRecord) => {
    if (!window.confirm('Delete this progress record?')) return;
    try {
      await api.del('/api/progress', { id: record.id });
      await load();
      ctx.toast('Progress record deleted');
    } catch (err) {
      setError(friendlyError(err, 'Could not delete this record.'));
    }
  };

  return (
    <Page
      title="Learner progress"
      subtitle="A running picture of each learner’s growth"
      onBack={ctx.back}
      action={<button className="icon-btn filled" onClick={openForm} aria-label="Add progress note"><Plus size={20} /></button>}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      <div className="progress-summary">
        <span><TrendingUp size={20} /></span>
        <div>
          <strong>{visible.length} progress notes</strong>
          <p>Stage changes across your current class view.</p>
        </div>
        <Button variant="soft" small icon={<Plus size={15} />} onClick={openForm}>Add</Button>
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={5} />
      ) : visible.length === 0 ? (
        <Empty
          title="No progress notes yet"
          hint="Capture a learner’s stage after an activity — Beginning, Developing, Secure or Exceeding."
          icon={<TrendingUp size={26} />}
          action={<Button variant="soft" icon={<Plus size={16} />} onClick={openForm}>Add progress note</Button>}
        />
      ) : (
        <div className="progress-timeline">
          {visible.map((record) => (
            <article key={record.id} className="progress-card">
              <span className={`timeline-dot tone-${STAGE_TONE[(record.stage as Stage)] || 'blue'}`} />
              <div className="progress-card-inner">
                <div className="progress-head">
                  <Avatar name={record.learnerName} size="sm" />
                  <div>
                    <strong>{record.learnerName}</strong>
                    <small>{record.stream} · {subjectName(record.subjectId)}</small>
                  </div>
                  <Badge tone={STAGE_TONE[(record.stage as Stage)] || 'blue'}>{record.stage}</Badge>
                </div>
                {record.strand && <span className="progress-strand">{record.strand}{record.subStrand ? ` · ${record.subStrand}` : ''}</span>}
                <p>{record.note}</p>
                <div className="progress-foot">
                  <span>{shortDate(record.day)} · {record.term || 'No term'}</span>
                  <button onClick={() => void remove(record)} aria-label="Delete progress record"><Trash2 size={15} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Sheet
        open={open}
        title="Progress note"
        subtitle="Where is this learner now?"
        onClose={() => setOpen(false)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          (document.getElementById('progress-form') as HTMLFormElement | null)?.requestSubmit();
        }}>Save progress note</Button>}
      >
        <form id="progress-form" onSubmit={save} className="form-stack">
          {formError && <ErrorNote message={formError} />}
          <Field label="Learner">
            <Select value={form.learnerId} onChange={(e) => setForm({ ...form, learnerId: e.target.value })} required>
              <option value="">Choose a learner…</option>
              {ctx.visibleLearners.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.stream}</option>)}
            </Select>
          </Field>
          <div className="field-row">
            <Field label="Learning area">
              <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Date">
              <Input type="date" value={form.day} max={todayISO()} onChange={(e) => setForm({ ...form, day: e.target.value })} />
            </Field>
          </div>
          <div className="field-row">
            <Field label="Strand"><Input value={form.strand} onChange={(e) => setForm({ ...form, strand: e.target.value })} /></Field>
            <Field label="Sub-strand"><Input value={form.subStrand} onChange={(e) => setForm({ ...form, subStrand: e.target.value })} /></Field>
          </div>
          <Field label="Term"><Input value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} /></Field>
          <div className="stage-picker">
            {STAGES.map((stage) => (
              <button
                type="button"
                key={stage}
                className={`${form.stage === stage ? 'active' : ''} stage-${stage.toLowerCase()}`}
                onClick={() => setForm({ ...form, stage })}
              >
                {stage}
              </button>
            ))}
          </div>
          <Field label="What have you noticed?" hint="Be specific and kind — this is a professional record.">
            <Textarea rows={4} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} required />
          </Field>
        </form>
      </Sheet>
    </Page>
  );
}

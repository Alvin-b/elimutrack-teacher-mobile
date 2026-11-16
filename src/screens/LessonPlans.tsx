import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { LessonPlan } from '../lib/types';
import { defaultTerm, subjectsForStream, subjectName } from '../lib/curriculum';
import { shortDate, todayISO } from '../lib/format';
import {
  Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList, Textarea,
} from '../components/ui';

const SECTIONS = [
  { key: 'sec1', label: 'Specific learning outcomes', rows: 3 },
  { key: 'sec2', label: 'Key inquiry question', rows: 2 },
  { key: 'sec6', label: 'Learning resources', rows: 2 },
  { key: 'sec7', label: 'Introduction', rows: 2 },
  { key: 'sec8', label: 'Lesson development', rows: 4 },
  { key: 'sec9', label: 'Conclusion', rows: 2 },
  { key: 'sec10', label: 'Extended activity', rows: 2 },
  { key: 'sec12', label: 'Reflection', rows: 2 },
];

type Draft = {
  id?: string; stream: string; subjectId: string; lessonDate: string;
  topic: string; subStrand: string; term: string; week: number; lesson: number;
  strand: string; content: Record<string, string>;
};

const blank = (stream: string, subjectId: string): Draft => ({
  stream, subjectId, lessonDate: todayISO(), topic: '', subStrand: '',
  term: defaultTerm(), week: 1, lesson: 1, strand: '',
  content: Object.fromEntries(SECTIONS.map((s) => [s.key, ''])),
});

export default function LessonPlansScreen() {
  const ctx = useApp();
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [detail, setDetail] = useState<LessonPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const stream = ctx.classFilter !== 'All Streams' ? ctx.classFilter : (ctx.streams[0] || '');
  const subjects = useMemo(() => subjectsForStream(stream), [stream]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ plans: LessonPlan[] }>('/api/lesson-plans');
      setPlans(res.plans || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load lesson plans.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const visible = useMemo(
    () => plans.filter((p) => (!stream || p.stream === stream)),
    [plans, stream],
  );

  const openNew = () => {
    setDraft(blank(stream, subjects[0]?.id || ''));
    setFormError('');
  };

  const openEdit = (plan: LessonPlan) => {
    setDraft({
      id: plan.id, stream: plan.stream, subjectId: plan.subjectId, lessonDate: plan.lessonDate,
      topic: plan.topic, subStrand: plan.subStrand, term: plan.term, week: plan.week,
      lesson: plan.lesson, strand: plan.strand,
      content: { ...Object.fromEntries(SECTIONS.map((s) => [s.key, ''])), ...(plan.content || {}) },
    });
    setDetail(null);
    setFormError('');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.topic.trim()) { setFormError('Give this lesson a topic.'); return; }
    const filled = Object.values(draft.content).some((v) => v.trim());
    if (!filled) { setFormError('Fill in at least one lesson-plan section.'); return; }
    setSaving(true);
    setFormError('');
    try {
      if (draft.id) await api.put('/api/lesson-plans', draft);
      else await api.post('/api/lesson-plans', draft);
      setDraft(null);
      await load();
      ctx.toast(draft.id ? 'Lesson plan updated' : 'Lesson plan saved');
    } catch (err) {
      setFormError(friendlyError(err, 'Could not save this lesson plan.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (plan: LessonPlan) => {
    if (!window.confirm(`Delete the lesson plan “${plan.topic}”?`)) return;
    try {
      await api.del('/api/lesson-plans', { id: plan.id });
      setDetail(null);
      await load();
      ctx.toast('Lesson plan deleted');
    } catch (err) {
      setError(friendlyError(err, 'Could not delete this plan.'));
    }
  };

  const print = (plan: LessonPlan) => {
    const rows = SECTIONS.map((s) => {
      const value = plan.content?.[s.key];
      if (!value) return '';
      return `<h3>${s.label}</h3><p>${String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`;
    }).join('');
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>${plan.topic}</title><style>
      body{font-family:Arial,sans-serif;color:#17211b;padding:28px;line-height:1.5}
      h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;color:#5d6b63;margin:0 0 18px}
      h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;margin:16px 0 4px;color:#0d5c45}
      p{font-size:12px;margin:0 0 8px;white-space:normal}
      .meta{font-size:11px;border-bottom:1px solid #ccd5cf;padding-bottom:10px;margin-bottom:12px}
    </style></head><body>
      <h1>${plan.topic}</h1>
      <h2>${subjectName(plan.subjectId)} · ${plan.stream} · ${plan.term || ''}</h2>
      <div class="meta">Date: ${plan.lessonDate} · Week ${plan.week || '—'} · Lesson ${plan.lesson || '—'} · Strand: ${plan.strand || '—'}</div>
      ${rows}
    </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <Page
      title="Lesson plans"
      subtitle={`${visible.length} plan${visible.length === 1 ? '' : 's'} in this view`}
      onBack={ctx.back}
      action={<button className="icon-btn filled" onClick={openNew} aria-label="New lesson plan"><Plus size={20} /></button>}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={5} />
      ) : visible.length === 0 ? (
        <Empty
          title="No lesson plans yet"
          hint="Prepare your first plan here. It stays in your school workspace and is ready to print."
          icon={<BookOpen size={26} />}
          action={<Button variant="soft" icon={<Plus size={16} />} onClick={openNew}>Create lesson plan</Button>}
        />
      ) : (
        <div className="plan-list">
          {visible.map((plan) => (
            <button key={plan.id} className="plan-card" onClick={() => setDetail(plan)}>
              <div className="plan-card-top">
                <span className="plan-subject">{subjectName(plan.subjectId)}</span>
                <Badge tone="neutral">{shortDate(plan.lessonDate)}</Badge>
              </div>
              <strong>{plan.topic}</strong>
              <p>{plan.strand || plan.subStrand || 'Lesson plan'}</p>
              <div className="plan-card-foot">
                <span>{plan.stream}</span>
                <span>{plan.term || 'No term'}{plan.week ? ` · Week ${plan.week}` : ''}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      <Sheet
        open={!!detail}
        title={detail?.topic || 'Lesson plan'}
        subtitle={detail ? `${subjectName(detail.subjectId)} · ${detail.stream} · ${detail.lessonDate}` : ''}
        onClose={() => setDetail(null)}
        footer={detail && (
          <div className="sheet-footer-row">
            <Button variant="ghost" small icon={<Trash2 size={16} />} onClick={() => void remove(detail)}>Delete</Button>
            <Button variant="soft" small icon={<Printer size={16} />} onClick={() => print(detail)}>Print</Button>
            <Button small icon={<Pencil size={16} />} onClick={() => openEdit(detail)}>Edit</Button>
          </div>
        )}
      >
        {detail && (
          <div className="plan-detail">
            <div className="detail-grid">
              <div><span>Class</span><strong>{detail.stream}</strong></div>
              <div><span>Date</span><strong>{detail.lessonDate}</strong></div>
              <div><span>Week / lesson</span><strong>{detail.week || '—'} / {detail.lesson || '—'}</strong></div>
              <div><span>Author</span><strong>{detail.author || 'Teacher'}</strong></div>
            </div>
            {SECTIONS.map((s) => {
              const value = detail.content?.[s.key];
              if (!value) return null;
              return (
                <section key={s.key} className="plan-section">
                  <h4>{s.label}</h4>
                  <p>{value}</p>
                </section>
              );
            })}
          </div>
        )}
      </Sheet>

      <Sheet
        open={!!draft}
        title={draft?.id ? 'Edit lesson plan' : 'New lesson plan'}
        subtitle="Keep it practical — you can edit later"
        onClose={() => setDraft(null)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          (document.getElementById('plan-form') as HTMLFormElement | null)?.requestSubmit();
        }}>{draft?.id ? 'Save changes' : 'Save lesson plan'}</Button>}
      >
        {draft && (
          <form id="plan-form" onSubmit={save} className="form-stack">
            {formError && <ErrorNote message={formError} />}
            <div className="field-row">
              <Field label="Class">
                <Select value={draft.stream} onChange={(e) => {
                  const next = e.target.value;
                  const nextSubjects = subjectsForStream(next);
                  setDraft({ ...draft, stream: next, subjectId: nextSubjects.some((s) => s.id === draft.subjectId) ? draft.subjectId : nextSubjects[0]?.id || '' });
                }}>
                  {ctx.streams.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Learning area">
                <Select value={draft.subjectId} onChange={(e) => setDraft({ ...draft, subjectId: e.target.value })}>
                  {subjectsForStream(draft.stream).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Lesson date"><Input type="date" value={draft.lessonDate} onChange={(e) => setDraft({ ...draft, lessonDate: e.target.value })} required /></Field>
            <Field label="Topic"><Input value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} placeholder="e.g. Comparing fractions" required /></Field>
            <div className="field-row three">
              <Field label="Strand"><Input value={draft.strand} onChange={(e) => setDraft({ ...draft, strand: e.target.value })} /></Field>
              <Field label="Week"><Input type="number" min={1} value={draft.week} onChange={(e) => setDraft({ ...draft, week: Number(e.target.value) })} /></Field>
              <Field label="Lesson"><Input type="number" min={1} value={draft.lesson} onChange={(e) => setDraft({ ...draft, lesson: Number(e.target.value) })} /></Field>
            </div>
            {SECTIONS.map((section) => (
              <Field key={section.key} label={section.label}>
                <Textarea
                  rows={section.rows}
                  value={draft.content[section.key] || ''}
                  onChange={(e) => setDraft({ ...draft, content: { ...draft.content, [section.key]: e.target.value } })}
                />
              </Field>
            ))}
          </form>
        )}
      </Sheet>
    </Page>
  );
}

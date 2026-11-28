import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type {
  LessonPlan, LessonPlanTemplateSection, SchemeRow,
} from '../lib/types';
import { defaultTerm, subjectsForStream, subjectName } from '../lib/curriculum';
import { shortDate, todayISO } from '../lib/format';
import {
  Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList, Textarea,
} from '../components/ui';

type TemplateSection = LessonPlanTemplateSection;

/* Used only until the school's own template arrives from the Worker. */
const FALLBACK_SECTIONS: TemplateSection[] = [
  { key: 'sec1', label: 'Specific Learning Outcomes' },
  { key: 'sec2', label: 'Key Inquiry Question' },
  { key: 'sec3', label: 'Core Competencies' },
  { key: 'sec6', label: 'Learning Resources' },
  { key: 'sec7', label: 'Introduction' },
  { key: 'sec8', label: 'Lesson Development' },
  { key: 'sec9', label: 'Conclusion' },
  { key: 'sec10', label: 'Extended Activity' },
  { key: 'sec12', label: 'Reflection' },
];

const rowsFor = (label: string) =>
  /development|experience|activity|organization|introduction/i.test(label) ? 3 : 2;

const blankContent = (sections: TemplateSection[]) =>
  Object.fromEntries(sections.map((s) => [s.key, '']));

/* The scheme row carries most of a lesson plan already. Fill whichever
 * sections of the school's template map onto it, by heading. */
const fromSchemeRow = (row: SchemeRow, sections: TemplateSection[]) => {
  const content = blankContent(sections);
  for (const section of sections) {
    const label = section.label;
    if (/outcome/i.test(label)) content[section.key] = row.outcomes || '';
    else if (/inquiry/i.test(label)) content[section.key] = row.inquiry || '';
    else if (/resource/i.test(label)) content[section.key] = row.resources || '';
    else if (/development|experience/i.test(label)) content[section.key] = row.experiences || '';
    else if (/assess/i.test(label)) content[section.key] = row.assessment || '';
    else if (/reflect|remark/i.test(label)) content[section.key] = row.remarks || '';
  }
  return content;
};

type Draft = {
  id?: string; stream: string; subjectId: string; lessonDate: string;
  topic: string; subStrand: string; schemeId: string; term: string;
  week: number; lesson: number; strand: string; content: Record<string, string>;
};

const blank = (
  stream: string, subjectId: string, sections: TemplateSection[],
): Draft => ({
  stream, subjectId, lessonDate: todayISO(), topic: '', subStrand: '', schemeId: '',
  term: defaultTerm(), week: 1, lesson: 1, strand: '',
  content: blankContent(sections),
});

export default function LessonPlansScreen() {
  const ctx = useApp();
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [template, setTemplate] = useState<{ name: string; sections: TemplateSection[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [detail, setDetail] = useState<LessonPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const schemeChecked = useRef(false);

  const stream = ctx.classFilter !== 'All Streams' ? ctx.classFilter : (ctx.streams[0] || '');
  const subjects = useMemo(() => subjectsForStream(stream), [stream]);
  const sections = useMemo<TemplateSection[]>(
    () => (template?.sections?.length ? template.sections : FALLBACK_SECTIONS),
    [template],
  );
  const templateName = template?.name || 'Lesson plan';

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ template: { name: string; sections: TemplateSection[] } | null; plans: LessonPlan[] }>(
        '/api/lesson-plans',
      );
      setTemplate(res.template || null);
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

  const openFromScheme = (row: SchemeRow) => {
    setDetail(null);
    setDraft({
      stream: row.stream,
      subjectId: row.subjectId,
      lessonDate: todayISO(),
      topic: row.subStrand || row.strand || `Week ${row.week} lesson ${row.lesson}`,
      subStrand: row.subStrand || '',
      schemeId: row.id,
      term: row.term || defaultTerm(),
      week: row.week || 1,
      lesson: row.lesson || 1,
      strand: row.strand || '',
      content: fromSchemeRow(row, sections),
    });
    setFormError('');
  };

  /* Coming from “Plan” on a scheme row opens that exact lesson. */
  useEffect(() => {
    if (loading || schemeChecked.current) return;
    schemeChecked.current = true;
    const wanted = window.localStorage.getItem('elimutrack:schemeId');
    if (!wanted) return;
    window.localStorage.removeItem('elimutrack:schemeId');
    void (async () => {
      try {
        const res = await api.get<{ rows: SchemeRow[] }>('/api/schemes');
        const row = (res.rows || []).find((r) => r.id === wanted);
        if (row) openFromScheme(row);
      } catch (err) {
        setError(friendlyError(err, 'Could not open that scheme lesson.'));
      }
    })();
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const openNew = () => {
    setDraft(blank(stream, subjects[0]?.id || '', sections));
    setFormError('');
  };

  const openEdit = (plan: LessonPlan) => {
    setDraft({
      id: plan.id, stream: plan.stream, subjectId: plan.subjectId, lessonDate: plan.lessonDate,
      topic: plan.topic, subStrand: plan.subStrand, schemeId: plan.schemeId || '',
      term: plan.term, week: plan.week, lesson: plan.lesson, strand: plan.strand,
      content: { ...blankContent(sections), ...(plan.content || {}) },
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
    const rows = sections.map((s) => {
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
      <h2>${templateName} · ${subjectName(plan.subjectId)} · ${plan.stream} · ${plan.term || ''}</h2>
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
      subtitle={`${visible.length} plan${visible.length === 1 ? '' : 's'} · ${templateName}`}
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
          hint={`Your school's ${templateName} template is ready — prepare a plan here and it is saved to your workspace.`}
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
            {sections.map((s) => {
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
        subtitle={templateName}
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
            {sections.map((section) => (
              <Field key={section.key} label={section.label}>
                <Textarea
                  rows={rowsFor(section.label)}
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

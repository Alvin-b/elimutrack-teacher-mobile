import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type {
  LessonPlan, LessonPlanTemplateSection, SchemeRow,
} from '../lib/types';
import { defaultTerm, gradeLevelForStream, subjectsForStream, subjectName } from '../lib/curriculum';
import { shortDate, todayISO } from '../lib/format';
import { escapeHtml, printDocument, textHtml } from '../lib/print';
import {
  Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList, Textarea,
} from '../components/ui';

type TemplateSection = LessonPlanTemplateSection;

/* The KICD lesson-plan sample in the order the main site uses, including
 * Organization of Learning. Used until the school's own template arrives. */
const FALLBACK_SECTIONS: TemplateSection[] = [
  { key: 'sec1', label: 'Specific Learning Outcomes' },
  { key: 'sec3', label: 'Core Competencies' },
  { key: 'sec2', label: 'Key Inquiry Question' },
  { key: 'sec6', label: 'Learning Resources' },
  { key: 'sec13', label: 'Organization of Learning' },
  { key: 'sec7', label: 'Introduction' },
  { key: 'sec8', label: 'Lesson Development' },
  { key: 'sec9', label: 'Conclusion' },
  { key: 'sec10', label: 'Extended Activity' },
  { key: 'sec12', label: 'Reflection' },
];

const rowsFor = (label: string) =>
  /development|experience|activity|organization|introduction/i.test(label) ? 3 : 2;

const blankContent = (sections: TemplateSection[]) => ({
  ...Object.fromEntries(sections.map((s) => [s.key, ''])),
  metaTime: '',
  metaRoll: '',
});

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

  /* The KICD lesson plan the main site prints: same SCHOOL / LEARNING AREA /
   * GRADE / DATE / TIME / ROLL block, same STRAND and SUB-STRAND lines, same
   * sections in the school template's order. */
  const print = (plan: LessonPlan) => {
    const content = plan.content || {};
    const school = ctx.session.tenant?.name || '';
    const learningArea = subjectName(plan.subjectId);
    const body = `
      <h1>Lesson Plan</h1>
      <table class="meta">
        <tr>
          <td><span class="label">SCHOOL:</span> ${textHtml(school) || '&nbsp;'}</td>
          <td><span class="label">LEARNING AREA:</span> ${textHtml(learningArea) || '&nbsp;'}</td>
        </tr>
        <tr>
          <td><span class="label">GRADE:</span> ${textHtml(gradeLevelForStream(plan.stream)) || '&nbsp;'}</td>
          <td><span class="label">DATE:</span> ${textHtml(plan.lessonDate) || '&nbsp;'}</td>
        </tr>
        <tr>
          <td><span class="label">TIME:</span> ${textHtml(content.metaTime) || '&nbsp;'}</td>
          <td><span class="label">ROLL:</span> ${textHtml(content.metaRoll) || '&nbsp;'}</td>
        </tr>
      </table>
      <div class="line"><span class="label">STRAND:</span> ${textHtml(plan.strand) || '&nbsp;'}</div>
      <div class="line"><span class="label">SUB-STRAND:</span> ${textHtml(plan.subStrand || plan.topic) || '&nbsp;'}</div>
      ${sections.map((section) => `
        <div class="section">
          <div class="heading">${escapeHtml(section.label)}</div>
          <div class="body">${textHtml(content[section.key]) || '&nbsp;'}</div>
        </div>
      `).join('')}
    `;
    if (!printDocument(`Lesson Plan - ${plan.subStrand || plan.topic}`, body)) {
      ctx.toast('Allow pop-ups to print or save this lesson plan', 'err');
    }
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
            {/* The printed form's TIME and ROLL line, same as the web app. */}
            <div className="field-row">
              <Field label="Time">
                <Input
                  value={draft.content.metaTime || ''}
                  placeholder="e.g. 8:00 - 8:40"
                  onChange={(e) => setDraft({ ...draft, content: { ...draft.content, metaTime: e.target.value } })}
                />
              </Field>
              <Field label="Roll">
                <Input
                  value={draft.content.metaRoll || ''}
                  placeholder="e.g. 38"
                  onChange={(e) => setDraft({ ...draft, content: { ...draft.content, metaRoll: e.target.value } })}
                />
              </Field>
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

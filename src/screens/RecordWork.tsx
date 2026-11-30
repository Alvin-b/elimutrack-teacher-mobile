import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, NotebookPen, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { LessonPlan, RecordOfWorkRow, SchemeRow } from '../lib/types';
import {
  defaultTerm, gradeLevelForStream, subjectsForStream, subjectName,
} from '../lib/curriculum';
import { shortDate, todayISO } from '../lib/format';
import { displayDate, escapeHtml, printDocument, termLabel, textHtml } from '../lib/print';
import {
  Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList, Textarea,
} from '../components/ui';

type Draft = {
  id?: string; stream: string; subjectId: string; day: string; topic: string;
  strand: string; subStrand: string; workCovered: string; schemeId: string;
  lessonPlanId: string; week: number; lesson: number; classSize: number;
  absences: string; homework: string; remarks: string; term: string;
};

const blank = (stream: string, subjectId: string): Draft => ({
  stream, subjectId, day: todayISO(), topic: '', strand: '', subStrand: '',
  workCovered: '', schemeId: '', lessonPlanId: '', week: 0, lesson: 0,
  classSize: 0, absences: '', homework: '', remarks: '', term: defaultTerm(),
});

export default function RecordWorkScreen() {
  const ctx = useApp();
  const [rows, setRows] = useState<RecordOfWorkRow[]>([]);
  const [schemes, setSchemes] = useState<SchemeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const schemeChecked = useRef(false);

  const stream = ctx.classFilter !== 'All Streams' ? ctx.classFilter : (ctx.streams[0] || '');
  const subjects = useMemo(() => subjectsForStream(stream), [stream]);
  /* The record book is printed one learning area at a time, like the web app. */
  const [filterSubject, setFilterSubject] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [res, schemeRes] = await Promise.all([
        api.get<{ rows: RecordOfWorkRow[] }>('/api/recordwork'),
        api.get<{ rows: SchemeRow[] }>('/api/schemes').catch(() => ({ rows: [] as SchemeRow[] })),
      ]);
      setRows(res.rows || []);
      setSchemes(schemeRes.rows || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load your record of work.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const visible = useMemo(
    () => rows
      .filter((r) => (!stream || r.stream === stream))
      .filter((r) => (!filterSubject || r.subjectId === filterSubject))
      .sort((a, b) => String(b.day).localeCompare(String(a.day))),
    [rows, stream, filterSubject],
  );

  /* The printed book is the term's scheme lessons in week/lesson order, with
   * the teacher's date, work covered, reflection and signature filled in where
   * the lesson has been recorded. Same rows and order as the web app. */
  const bookRows = useMemo(() => {
    const mine = rows.filter((r) => (!stream || r.stream === stream)
      && (!filterSubject || r.subjectId === filterSubject));
    const used = new Set<string>();
    const result = schemes
      .filter((s) => (!stream || s.stream === stream)
        && (!filterSubject || s.subjectId === filterSubject))
      .sort((a, b) => a.week - b.week || (a.lesson || 1) - (b.lesson || 1))
      .map((scheme) => {
        const record = mine.find((r) => r.schemeId === scheme.id)
          || mine.find((r) => !used.has(r.id)
            && r.week === scheme.week
            && r.lesson === scheme.lesson
            && (!r.strand || r.strand === scheme.strand));
        if (record) used.add(record.id);
        return {
          key: record ? `rec:${record.id}` : `scheme:${scheme.id}`,
          term: scheme.term,
          day: record?.day || '',
          week: scheme.week,
          lesson: scheme.lesson || 1,
          strand: record?.strand || scheme.strand,
          subStrand: record?.subStrand || scheme.subStrand,
          workCovered: record?.workCovered || scheme.outcomes,
          remarks: record?.remarks || '',
          author: record?.author || '',
        };
      });
    for (const record of mine) {
      if (used.has(record.id)) continue;
      result.push({
        key: `rec:${record.id}`,
        term: '',
        day: record.day,
        week: record.week,
        lesson: record.lesson,
        strand: record.strand,
        subStrand: record.subStrand || '',
        workCovered: record.workCovered,
        remarks: record.remarks,
        author: record.author || '',
      });
    }
    return result;
  }, [rows, schemes, stream, filterSubject]);

  const openNew = () => {
    setDraft({ ...blank(stream, subjects[0]?.id || ''), classSize: ctx.visibleLearners.length });
    setFormError('');
  };

  /* Arriving from “Record” on a scheme row fills the lesson in from the plan. */
  useEffect(() => {
    if (loading || schemeChecked.current) return;
    schemeChecked.current = true;
    const wanted = window.localStorage.getItem('elimutrack:schemeId');
    if (!wanted) return;
    window.localStorage.removeItem('elimutrack:schemeId');
    void (async () => {
      try {
        const [schemeRes, planRes] = await Promise.all([
          api.get<{ rows: SchemeRow[] }>('/api/schemes'),
          api.get<{ plans: LessonPlan[] }>('/api/lesson-plans').catch(() => ({ plans: [] as LessonPlan[] })),
        ]);
        const row = (schemeRes.rows || []).find((r) => r.id === wanted);
        if (!row) return;
        const plan = (planRes.plans || []).find((p) => p.schemeId === row.id);
        setDraft({
          ...blank(row.stream, row.subjectId),
          day: todayISO(),
          topic: row.subStrand || row.strand || plan?.topic || `Week ${row.week} lesson ${row.lesson}`,
          strand: row.strand || '',
          subStrand: row.subStrand || '',
          schemeId: row.id,
          lessonPlanId: plan?.id || '',
          week: row.week || 0,
          lesson: row.lesson || 0,
          term: row.term || defaultTerm(),
          classSize: ctx.visibleLearners.length,
          workCovered: plan?.content?.sec8 || row.experiences || '',
        });
        setFormError('');
      } catch (err) {
        setError(friendlyError(err, 'Could not open that scheme lesson.'));
      }
    })();
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const openEdit = (row: RecordOfWorkRow) => {
    setDraft({
      id: row.id, stream: row.stream, subjectId: row.subjectId, day: row.day,
      topic: row.topic, strand: row.strand, subStrand: row.subStrand || '',
      workCovered: row.workCovered, schemeId: row.schemeId, lessonPlanId: row.lessonPlanId,
      week: row.week, lesson: row.lesson, classSize: row.classSize, absences: row.absences,
      homework: row.homework, remarks: row.remarks, term: defaultTerm(),
    });
    setFormError('');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.topic.trim() || !draft.workCovered.trim()) {
      setFormError('Topic and work covered are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload = {
      ...draft,
      classSize: Number(draft.classSize) || 0,
      week: Number(draft.week) || 0,
      lesson: Number(draft.lesson) || 0,
    };
    try {
      if (draft.id) await api.put('/api/recordwork', payload);
      else await api.post('/api/recordwork', payload);
      setDraft(null);
      await load();
      ctx.toast(draft.id ? 'Record updated' : 'Lesson recorded');
    } catch (err) {
      setFormError(friendlyError(err, 'Could not save this record.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: RecordOfWorkRow) => {
    if (!window.confirm('Delete this record of work entry?')) return;
    try {
      await api.del('/api/recordwork', { id: row.id });
      await load();
      ctx.toast('Record deleted');
    } catch (err) {
      setError(friendlyError(err, 'Could not delete this record.'));
    }
  };

  /* The record book the main site prints: the same seven columns (DATE,
   * LESSON, STRAND, SUB-STRAND, WORK COVERED, REFLECTION, SIGN) and the same
   * SCHOOL / TEACHER / GRADE header block, in landscape. */
  const printRecordBook = () => {
    if (!bookRows.length) {
      ctx.toast('Nothing to print for this class yet', 'err');
      return;
    }
    const grade = gradeLevelForStream(stream);
    const learningArea = filterSubject ? subjectName(filterSubject) : 'All learning areas';
    const teacherName = ctx.session.staff?.name || ctx.session.user?.name || '';
    const bookTerm = bookRows[0]?.term || '';
    const body = `
      <h1>${escapeHtml(`${learningArea} ${grade} Records of Work${bookTerm ? ` - ${termLabel(bookTerm)}` : ''}`)}</h1>
      <table class="meta">
        <tr>
          <td><span class="label">SCHOOL:</span> ${textHtml(ctx.session.tenant?.name || '')}</td>
          <td><span class="label">LEARNING AREA:</span> ${textHtml(learningArea)}</td>
        </tr>
        <tr>
          <td><span class="label">NAME OF TEACHER:</span> ${textHtml(teacherName)}</td>
          <td><span class="label">GRADE:</span> ${textHtml(grade)}</td>
        </tr>
        <tr>
          <td><span class="label">TERM:</span> ${textHtml(bookTerm ? termLabel(bookTerm) : 'ALL TERMS')}</td>
          <td></td>
        </tr>
      </table>
      <table class="record-table">
        <colgroup>
          <col style="width:9%"><col style="width:7%"><col style="width:14%">
          <col style="width:16%"><col style="width:24%"><col style="width:20%"><col style="width:10%">
        </colgroup>
        <thead>
          <tr>
            <th>DATE</th><th>LESSON</th><th>STRAND</th><th>SUB-STRAND</th>
            <th>WORK COVERED</th><th>REFLECTION</th><th>SIGN</th>
          </tr>
        </thead>
        <tbody>
          ${bookRows.map((row) => `
            <tr>
              <td>${textHtml(displayDate(row.day)) || '&nbsp;'}</td>
              <td>${row.lesson ? `L${row.lesson}` : ''}${row.week ? `<br><span class="empty">Wk ${row.week}</span>` : ''}</td>
              <td>${textHtml(row.strand) || '&nbsp;'}</td>
              <td>${textHtml(row.subStrand) || '&nbsp;'}</td>
              <td>${textHtml(row.workCovered) || '&nbsp;'}</td>
              <td>${textHtml(row.remarks) || '&nbsp;'}</td>
              <td>${textHtml(row.author || (row.day ? teacherName : '')) || '&nbsp;'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    if (!printDocument(`Records of Work - ${learningArea} ${grade}`, body,
      '@page { size: A4 landscape; margin: 10mm; } body { font-size: 10pt; }')) {
      ctx.toast('Allow pop-ups to print or save this record book', 'err');
    }
  };

  return (
    <Page
      title="Record of work"
      subtitle="What you actually taught, while it is fresh"
      onBack={ctx.back}
      action={(
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="icon-btn" onClick={printRecordBook} aria-label="Print record book"><Printer size={19} /></button>
          <button className="icon-btn filled" onClick={openNew} aria-label="Record a lesson"><Plus size={20} /></button>
        </div>
      )}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      <div className="filter-panel">
        <Field label="Learning area">
          <Select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)}>
            <option value="">All learning areas</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={5} />
      ) : visible.length === 0 ? (
        <Empty
          title="No lessons recorded"
          hint="After a lesson, log the topic and what you covered. It keeps your scheme and records in sync."
          icon={<NotebookPen size={26} />}
          action={<Button variant="soft" icon={<Plus size={16} />} onClick={openNew}>Record a lesson</Button>}
        />
      ) : (
        <div className="record-list">
          {visible.map((row) => (
            <article key={row.id} className="record-card">
              <div className="record-date">
                <strong>{new Date(`${row.day.slice(0, 10)}T00:00:00`).getDate() || '—'}</strong>
                <span>{new Date(`${row.day.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { month: 'short' })}</span>
              </div>
              <div className="record-main">
                <span className="record-subject">{subjectName(row.subjectId)}</span>
                <strong className="record-title">{row.topic}</strong>
                <p>{row.workCovered}</p>
                <div className="record-meta">
                  <span>{row.stream}</span>
                  {row.strand && <span>{row.strand}</span>}
                  {row.classSize > 0 && <span>{row.classSize} {row.classSize === 1 ? 'learner' : 'learners'}</span>}
                  {row.absences && <span>{row.absences} absent</span>}
                </div>
                <div className="record-tags">
                  <Badge tone="neutral">{shortDate(row.day)}</Badge>
                  {row.week > 0 && <Badge tone="blue">Week {row.week}</Badge>}
                  {row.lesson > 0 && <Badge tone="violet">LSN {row.lesson}</Badge>}
                </div>
              </div>
              <div className="record-actions">
                <button onClick={() => openEdit(row)} aria-label="Edit record"><Pencil size={16} /></button>
                <button onClick={() => void remove(row)} aria-label="Delete record"><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Sheet
        open={!!draft}
        title={draft?.id ? 'Edit record' : 'Record a lesson'}
        subtitle="Log the work covered in this lesson"
        onClose={() => setDraft(null)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          (document.getElementById('record-form') as HTMLFormElement | null)?.requestSubmit();
        }}>{draft?.id ? 'Save changes' : 'Save record'}</Button>}
      >
        {draft && (
          <form id="record-form" onSubmit={save} className="form-stack">
            {formError && <ErrorNote message={formError} />}
            <div className="field-row">
              <Field label="Class">
                <Select value={draft.stream} onChange={(e) => {
                  const next = e.target.value;
                  const list = subjectsForStream(next);
                  setDraft({ ...draft, stream: next, subjectId: list.some((s) => s.id === draft.subjectId) ? draft.subjectId : list[0]?.id || '' });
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
            <Field label="Date"><Input type="date" value={draft.day} max={todayISO()} onChange={(e) => setDraft({ ...draft, day: e.target.value })} required /></Field>
            <Field label="Topic"><Input value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} required /></Field>
            <div className="field-row">
              <Field label="Strand"><Input value={draft.strand} onChange={(e) => setDraft({ ...draft, strand: e.target.value })} /></Field>
              <Field label="Sub-strand"><Input value={draft.subStrand} onChange={(e) => setDraft({ ...draft, subStrand: e.target.value })} /></Field>
            </div>
            <Field label="Work covered"><Textarea rows={3} value={draft.workCovered} onChange={(e) => setDraft({ ...draft, workCovered: e.target.value })} required /></Field>
            <div className="field-row three">
              <Field label="Week"><Input type="number" min={0} value={draft.week} onChange={(e) => setDraft({ ...draft, week: Number(e.target.value) })} /></Field>
              <Field label="Lesson"><Input type="number" min={0} value={draft.lesson} onChange={(e) => setDraft({ ...draft, lesson: Number(e.target.value) })} /></Field>
              <Field label="Class size"><Input type="number" min={0} value={draft.classSize} onChange={(e) => setDraft({ ...draft, classSize: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Absences"><Input value={draft.absences} onChange={(e) => setDraft({ ...draft, absences: e.target.value })} placeholder="e.g. 2 learners absent" /></Field>
            <Field label="Homework"><Textarea rows={2} value={draft.homework} onChange={(e) => setDraft({ ...draft, homework: e.target.value })} /></Field>
            <Field label="Remarks"><Textarea rows={2} value={draft.remarks} onChange={(e) => setDraft({ ...draft, remarks: e.target.value })} /></Field>
          </form>
        )}
      </Sheet>
    </Page>
  );
}

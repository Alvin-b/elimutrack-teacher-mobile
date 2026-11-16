import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CalendarRange, Check, ChevronDown, FileText, Pencil, Plus, Sparkles, Trash2,
} from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { KicdDesign, SchemeRow } from '../lib/types';
import {
  defaultTerm, gradeLevelForStream, subjectsForStream, subjectName,
} from '../lib/curriculum';
import {
  Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList, Textarea,
} from '../components/ui';

type Draft = {
  id?: string; stream: string; subjectId: string; term: string;
  week: number; lesson: number; strand: string; subStrand: string;
  outcomes: string; experiences: string; inquiry: string;
  resources: string; assessment: string; remarks: string;
};

const blank = (stream: string, subjectId: string, term: string): Draft => ({
  stream, subjectId, term, week: 1, lesson: 1, strand: '', subStrand: '',
  outcomes: '', experiences: '', inquiry: '', resources: '', assessment: '', remarks: '',
});

const bullets = (items: string[], lead: string) => {
  const lines = items.map((x) => x.trim()).filter(Boolean);
  if (!lines.length) return '';
  return `${lead}\n${lines.map((l) => `• ${l}`).join('\n')}`;
};

export default function SchemesScreen() {
  const ctx = useApp();
  const [rows, setRows] = useState<SchemeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stream, setStream] = useState(ctx.classFilter !== 'All Streams' ? ctx.classFilter : ctx.streams[0] || '');
  const [subjectId, setSubjectId] = useState(subjectsForStream(stream)[0]?.id || '');
  const [term, setTerm] = useState(defaultTerm());

  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [genOpen, setGenOpen] = useState(false);
  const [designs, setDesigns] = useState<KicdDesign[]>([]);
  const [designsLoading, setDesignsLoading] = useState(false);
  const [selectedDesigns, setSelectedDesigns] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const subjects = useMemo(() => subjectsForStream(stream), [stream]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ rows: SchemeRow[] }>('/api/schemes');
      setRows(res.rows || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load your schemes.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    if (!subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0]?.id || '');
  }, [subjects, subjectId]);

  const visible = useMemo(
    () => rows
      .filter((r) => r.stream === stream && r.subjectId === subjectId && r.term === term)
      .sort((a, b) => a.week - b.week || a.lesson - b.lesson),
    [rows, stream, subjectId, term],
  );

  const openNew = () => {
    const nextSlot = (() => {
      const used = new Set(visible.map((r) => `${r.week}:${r.lesson || 1}`));
      for (let w = 1; w <= 40; w++) if (!used.has(`${w}:1`)) return w;
      return 1;
    })();
    setDraft({ ...blank(stream, subjectId, term), week: nextSlot });
    setFormError('');
  };

  const openEdit = (row: SchemeRow) => {
    setDraft({
      id: row.id, stream: row.stream, subjectId: row.subjectId, term: row.term,
      week: row.week, lesson: row.lesson || 1, strand: row.strand,
      subStrand: row.subStrand, outcomes: row.outcomes, experiences: row.experiences,
      inquiry: row.inquiry, resources: row.resources, assessment: row.assessment,
      remarks: row.remarks,
    });
    setFormError('');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.strand.trim() || !draft.subStrand.trim()) {
      setFormError('Strand and sub-strand are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (draft.id) await api.put('/api/schemes', draft);
      else await api.post('/api/schemes', draft);
      setDraft(null);
      await load();
      ctx.toast(draft.id ? 'Scheme row updated' : 'Scheme row added');
    } catch (err) {
      setFormError(friendlyError(err, 'Could not save this scheme row.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: SchemeRow) => {
    if (!window.confirm(`Delete week ${row.week}, lesson ${row.lesson}?`)) return;
    try {
      await api.del('/api/schemes', { id: row.id });
      await load();
      ctx.toast('Scheme row deleted');
    } catch (err) {
      setError(friendlyError(err, 'Could not delete that row.'));
    }
  };

  const openGenerate = async () => {
    setGenOpen(true);
    setSelectedDesigns(new Set());
    setGenError('');
    setDesignsLoading(true);
    try {
      const res = await api.get<{ designs: KicdDesign[] }>(
        `/api/kicd?grade=${encodeURIComponent(gradeLevelForStream(stream))}&subject=${encodeURIComponent(subjectId)}`,
      );
      setDesigns((res.designs || []).filter((d) => d.status !== 'disabled' && d.strand && d.subStrand));
    } catch (err) {
      setGenError(friendlyError(err, 'Could not load KICD designs for this learning area.'));
    } finally {
      setDesignsLoading(false);
    }
  };

  const toggleDesign = (id: string) => {
    setSelectedDesigns((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const generate = async () => {
    const chosen = designs.filter((d) => selectedDesigns.has(d.id));
    if (!chosen.length) { setGenError('Select at least one sub-strand.'); return; }
    setGenerating(true);
    setGenError('');
    const payloadRows = chosen.map((d, i) => ({
      week: Math.floor(i / 3) + 1,
      lesson: (i % 3) + 1,
      strand: d.strand,
      subStrand: d.subStrand,
      outcomes: bullets(d.outcomes, 'By the end of the lesson the learner should be able to:'),
      experiences: bullets(d.experiences, 'The learner is guided to:'),
      inquiry: (d.inquiry || []).join('\n'),
      resources: (d.resources || []).join(', '),
      assessment: (d.assessment || []).join(', '),
      remarks: '',
    }));
    try {
      const res = await api.post<{ created: number; skipped: number; repaired?: number }>('/api/schemes/bulk', {
        stream, subjectId, term, rows: payloadRows,
      });
      const bits = [`${res.created} added`];
      if (res.repaired) bits.push(`${res.repaired} filled`);
      if (res.skipped) bits.push(`${res.skipped} skipped`);
      ctx.toast(`Scheme updated · ${bits.join(' · ')}`);
      setGenOpen(false);
      await load();
    } catch (err) {
      setGenError(friendlyError(err, 'Could not generate the scheme.'));
    } finally {
      setGenerating(false);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<number, SchemeRow[]>();
    for (const row of visible) {
      if (!map.has(row.week)) map.set(row.week, []);
      map.get(row.week)!.push(row);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [visible]);

  return (
    <Page
      title="Schemes of work"
      subtitle={`${subjectName(subjectId)} · ${term}`}
      onBack={ctx.back}
      action={<button className="icon-btn filled" onClick={openNew} aria-label="Add scheme row"><Plus size={20} /></button>}
    >
      <Chips
        options={ctx.streams}
        value={stream}
        onChange={(v) => setStream(v || ctx.streams[0] || '')}
      />

      <div className="filter-panel">
        <Field label="Learning area">
          <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Term">
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Term 1 2026" />
        </Field>
      </div>

      <div className="scheme-actions">
        <Button variant="soft" small icon={<Sparkles size={16} />} onClick={() => void openGenerate()}>Build from KICD</Button>
        <Button variant="ghost" small icon={<Plus size={16} />} onClick={openNew}>Add row</Button>
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={5} />
      ) : visible.length === 0 ? (
        <Empty
          title="This scheme is empty"
          hint="Build it from KICD designs in one tap, or add your first row manually."
          icon={<CalendarRange size={26} />}
          action={<Button variant="soft" icon={<Sparkles size={16} />} onClick={() => void openGenerate()}>Build from KICD</Button>}
        />
      ) : (
        <div className="scheme-list">
          {grouped.map(([week, list]) => (
            <section key={week} className="scheme-week">
              <div className="scheme-week-head">
                <span>Week {week}</span>
                <small>{list.length} {list.length === 1 ? 'lesson' : 'lessons'}</small>
              </div>
              {list.map((row) => (
                <article key={row.id} className="scheme-card">
                  <div className="scheme-card-head">
                    <span className="scheme-lsn">LSN {row.lesson || 1}</span>
                    <div>
                      <strong>{row.subStrand || 'Untitled sub-strand'}</strong>
                      <small>{row.strand}</small>
                    </div>
                    <div className="scheme-card-actions">
                      <button onClick={() => openEdit(row)} aria-label="Edit"><Pencil size={16} /></button>
                      <button onClick={() => void remove(row)} aria-label="Delete"><Trash2 size={16} /></button>
                    </div>
                  </div>
                  {row.outcomes && <p className="scheme-outcomes">{row.outcomes.replace(/\n+/g, ' ').slice(0, 160)}</p>}
                  <div className="scheme-tags">
                    {row.lessonPlanId && <Badge tone="violet">Lesson planned</Badge>}
                    {row.recordOfWorkId && <Badge tone="green">Taught</Badge>}
                    {row.resources && <Badge tone="neutral">{row.resources.split(',').length} resources</Badge>}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      )}

      <Sheet
        open={!!draft}
        title={draft?.id ? 'Edit scheme row' : 'New scheme row'}
        subtitle={`${stream} · ${subjectName(subjectId)}`}
        onClose={() => setDraft(null)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          (document.getElementById('scheme-form') as HTMLFormElement | null)?.requestSubmit();
        }}>{draft?.id ? 'Save changes' : 'Add to scheme'}</Button>}
      >
        {draft && (
          <form id="scheme-form" onSubmit={save} className="form-stack">
            {formError && <ErrorNote message={formError} />}
            <div className="field-row three">
              <Field label="Week"><Input type="number" min={1} max={40} value={draft.week} onChange={(e) => setDraft({ ...draft, week: Number(e.target.value) })} /></Field>
              <Field label="Lesson"><Input type="number" min={1} max={20} value={draft.lesson} onChange={(e) => setDraft({ ...draft, lesson: Number(e.target.value) })} /></Field>
              <Field label="Term"><Input value={draft.term} onChange={(e) => setDraft({ ...draft, term: e.target.value })} /></Field>
            </div>
            <Field label="Strand"><Input value={draft.strand} onChange={(e) => setDraft({ ...draft, strand: e.target.value })} placeholder="e.g. Numbers" required /></Field>
            <Field label="Sub-strand"><Input value={draft.subStrand} onChange={(e) => setDraft({ ...draft, subStrand: e.target.value })} placeholder="e.g. Whole numbers" required /></Field>
            <Field label="Specific learning outcomes"><Textarea rows={3} value={draft.outcomes} onChange={(e) => setDraft({ ...draft, outcomes: e.target.value })} /></Field>
            <Field label="Learning experiences"><Textarea rows={3} value={draft.experiences} onChange={(e) => setDraft({ ...draft, experiences: e.target.value })} /></Field>
            <Field label="Key inquiry question"><Textarea rows={2} value={draft.inquiry} onChange={(e) => setDraft({ ...draft, inquiry: e.target.value })} /></Field>
            <Field label="Resources"><Textarea rows={2} value={draft.resources} onChange={(e) => setDraft({ ...draft, resources: e.target.value })} /></Field>
            <Field label="Assessment"><Textarea rows={2} value={draft.assessment} onChange={(e) => setDraft({ ...draft, assessment: e.target.value })} /></Field>
            <Field label="Reflection"><Textarea rows={2} value={draft.remarks} onChange={(e) => setDraft({ ...draft, remarks: e.target.value })} /></Field>
          </form>
        )}
      </Sheet>

      <Sheet
        open={genOpen}
        title="Build from KICD"
        subtitle={`${gradeLevelForStream(stream)} · ${subjectName(subjectId)} · ${term}`}
        onClose={() => setGenOpen(false)}
        footer={<Button full loading={generating} disabled={!selectedDesigns.size || designsLoading} onClick={() => void generate()}>
          {selectedDesigns.size ? `Create ${selectedDesigns.size} scheme rows` : 'Select sub-strands'}
        </Button>}
      >
        <div className="gen-note">
          <Sparkles size={17} />
          <p>Choose the sub-strands you will cover. Outcomes, experiences and resources come from the official KICD design.</p>
        </div>
        {genError && <ErrorNote message={genError} />}
        {designsLoading ? <SkeletonList rows={4} /> : designs.length === 0 ? (
          <Empty title="No KICD designs found" hint="Your school may not have imported designs for this grade and learning area yet." icon={<FileText size={24} />} />
        ) : (
          <div className="design-picker">
            {designs.map((d) => {
              const checked = selectedDesigns.has(d.id);
              return (
                <button key={d.id} className={`design-row ${checked ? 'checked' : ''}`} onClick={() => toggleDesign(d.id)}>
                  <span className="design-check">{checked ? <Check size={14} /> : <ChevronDown size={14} />}</span>
                  <span>
                    <strong>{d.subStrand}</strong>
                    <small>{d.strand} · {d.outcomes.length} outcomes</small>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Sheet>
    </Page>
  );
}

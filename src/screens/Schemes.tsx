import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen, CalendarRange, ChevronDown, FileText, NotebookPen, Pencil, Plus,
  Printer, Sparkles, Trash2,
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

const OUTCOME_STEM = 'By the end of the lesson the learner should be able to:';
const EXPERIENCE_STEM = 'The learner is guided to:';

const bullets = (items: string[] | undefined, lead: string, stem: RegExp) => {
  const lines = (items || []).map((x) => x.trim()).filter(Boolean);
  if (!lines.length) return '';
  const hasStem = lines.some((l) => stem.test(l));
  return `${hasStem ? '' : `${lead}\n`}${lines.map((l) => `• ${l}`).join('\n')}`;
};

const canonicalStrand = (value: string) => {
  const label = String(value || '').trim().replace(/\s+/g, ' ');
  return label.toLowerCase() === 'measurements' ? 'Measurement' : label;
};

const designKey = (d: { strand: string; subStrand: string }) =>
  `${canonicalStrand(d.strand).toLowerCase()}::${String(d.subStrand || '').trim().toLowerCase()}`;

/* Never offer a sub-strand that would create empty outcome or learning
 * experience cells; the same rule the main site applies. */
const hasSchemeContent = (d: KicdDesign) =>
  (d.outcomes || []).some((x) => String(x).trim().length > 0) ||
  (d.experiences || []).some((x) => String(x).trim().length > 0);

const detailScore = (d: KicdDesign) =>
  (d.outcomes || []).length * 3 + (d.experiences || []).length * 2 + (d.inquiry || []).length;

const lessonCount = (d: KicdDesign) => Math.max(1, Math.min(20, Number(d.suggestedLessons) || 1));

/** " · 4 resources", or nothing when the design lists none. */
const resourceLabel = (value: string) => {
  const count = value ? value.split(',').filter((item) => item.trim()).length : 0;
  if (!count) return '';
  return ` · ${count} ${count === 1 ? 'resource' : 'resources'}`;
};

const rowHasDetail = (row: SchemeRow) =>
  [row.outcomes, row.experiences, row.inquiry].some((value) => String(value || '').trim().length > 0);

export default function SchemesScreen() {
  const ctx = useApp();
  const [rows, setRows] = useState<SchemeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  /* Step 1 – scope */
  const [stream, setStream] = useState(
    ctx.classFilter !== 'All Streams' ? ctx.classFilter : ctx.streams[0] || '',
  );
  const [subjectId, setSubjectId] = useState(subjectsForStream(stream)[0]?.id || '');
  const [term, setTerm] = useState(defaultTerm());
  const [lessonsPerWeek, setLessonsPerWeek] = useState(3);
  const [startWeek, setStartWeek] = useState(1);

  /* Step 2 – strands */
  const [designs, setDesigns] = useState<KicdDesign[]>([]);
  const [designsLoading, setDesignsLoading] = useState(true);
  const [designsError, setDesignsError] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);

  /* Step 3 – manual rows */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const subjects = useMemo(() => subjectsForStream(stream), [stream]);
  const grade = gradeLevelForStream(stream);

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

  /* Strand list for the exact grade + learning area, straight from the
   * curriculum designs the school has imported. */
  useEffect(() => {
    let cancelled = false;
    if (!grade || !subjectId) {
      setDesigns([]);
      setDesignsLoading(false);
      return;
    }
    setDesignsLoading(true);
    setDesignsError('');
    api
      .get<{ designs: KicdDesign[] }>(
        `/api/kicd?grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(subjectId)}`,
      )
      .then((res) => {
        if (cancelled) return;
        /* One record per strand/sub-strand: an empty skeleton must never hide
         * the complete record for the same sub-strand. */
        const map = new Map<string, KicdDesign>();
        for (const raw of res.designs || []) {
          if (!raw?.strand || !raw.subStrand || raw.status === 'disabled') continue;
          const d = { ...raw, strand: canonicalStrand(raw.strand) };
          const key = designKey(d);
          const existing = map.get(key);
          if (!existing || detailScore(d) > detailScore(existing)) map.set(key, d);
        }
        setDesigns([...map.values()]);
      })
      .catch((err) => {
        if (cancelled) return;
        setDesigns([]);
        setDesignsError(friendlyError(err, 'Could not load the strands for this learning area.'));
      })
      .finally(() => { if (!cancelled) setDesignsLoading(false); });
    return () => { cancelled = true; };
  }, [grade, subjectId]);

  useEffect(() => { setSelectedKeys(new Set()); }, [stream, subjectId, term]);

  const terms = useMemo(() => {
    const year = new Date().getFullYear();
    const standard = [1, 2, 3].flatMap((n) => [`Term ${n} ${year}`, `Term ${n} ${year + 1}`]);
    return [...new Set([defaultTerm(), ...standard, ...rows.map((r) => r.term)])]
      .filter(Boolean)
      .sort();
  }, [rows]);

  const usable = useMemo(() => designs.filter(hasSchemeContent), [designs]);
  const skeletons = useMemo(() => designs.filter((d) => !hasSchemeContent(d)), [designs]);

  const strandGroups = useMemo(() => {
    const map = new Map<string, KicdDesign[]>();
    for (const d of usable) {
      if (!map.has(d.strand)) map.set(d.strand, []);
      map.get(d.strand)!.push(d);
    }
    return [...map.entries()]
      .map(([strand, items]) => ({
        strand,
        items: [...items].sort((a, b) => a.subStrand.localeCompare(b.subStrand)),
      }))
      .sort((a, b) => a.strand.localeCompare(b.strand));
  }, [usable]);

  const selectedDesigns = useMemo(
    () => usable.filter((d) => selectedKeys.has(designKey(d))),
    [usable, selectedKeys],
  );

  const totalLessons = useMemo(
    () => selectedDesigns.reduce((n, d) => n + lessonCount(d), 0),
    [selectedDesigns],
  );

  const visible = useMemo(
    () => rows
      .filter((r) => r.stream === stream && r.subjectId === subjectId && r.term === term)
      .sort((a, b) => a.week - b.week || (a.lesson || 1) - (b.lesson || 1)),
    [rows, stream, subjectId, term],
  );

  const existingFilledKeys = useMemo(
    () => new Set(visible.filter(rowHasDetail).map((r) => designKey(r))),
    [visible],
  );
  const existingBlankKeys = useMemo(
    () => new Set(visible.filter((r) => !rowHasDetail(r)).map((r) => designKey(r))),
    [visible],
  );

  const toggleKeys = (keys: string[], select: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (select) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  };

  const toggleExpanded = (strand: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(strand)) next.delete(strand);
      else next.add(strand);
      return next;
    });
  };

  const toggleDesign = (d: KicdDesign) => {
    const key = designKey(d);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const generate = async () => {
    if (!selectedDesigns.length) {
      ctx.toast('Select at least one strand first', 'err');
      return;
    }
    const fresh = selectedDesigns.filter((d) => !existingFilledKeys.has(designKey(d)));
    if (!fresh.length) {
      ctx.toast('Those sub-strands are already in this scheme', 'err');
      return;
    }

    const payload: Array<Record<string, string | number>> = [];
    let week = Math.max(1, startWeek);
    let lesson = 1;
    let overflow = false;
    for (const d of fresh) {
      const count = lessonCount(d);
      for (let i = 0; i < count; i++) {
        if (week > 40) { overflow = true; break; }
        payload.push({
          week,
          lesson,
          strand: d.strand,
          subStrand: d.subStrand,
          outcomes: bullets(d.outcomes, OUTCOME_STEM, /^by the end/i),
          experiences: bullets(d.experiences, EXPERIENCE_STEM, /^the learner is guided/i),
          inquiry: (d.inquiry || []).filter(Boolean).join('\n'),
          resources: (d.resources || []).filter(Boolean).join(', '),
          assessment: (d.assessment || []).filter(Boolean).join(', '),
          remarks: '',
        });
        lesson += 1;
        if (lesson > lessonsPerWeek) { lesson = 1; week += 1; }
      }
      if (overflow) break;
    }

    if (!payload.length) {
      ctx.toast('No free weeks left from that start week', 'err');
      return;
    }

    setGenerating(true);
    setError('');
    try {
      const res = await api.post<{ created: number; skipped: number; repaired?: number }>(
        '/api/schemes/bulk',
        { stream, subjectId, term, rows: payload },
      );
      const bits: string[] = [];
      if (res.created) bits.push(`${res.created} added`);
      if (res.repaired) bits.push(`${res.repaired} blank row${res.repaired === 1 ? '' : 's'} filled`);
      if (res.skipped) bits.push(`${res.skipped} slot${res.skipped === 1 ? '' : 's'} skipped`);
      if (!bits.length) bits.push('nothing new to add');
      if (overflow) bits.push('some content did not fit before week 40');
      ctx.toast(`Scheme built · ${bits.join(' · ')}`);
      setSelectedKeys(new Set());
      await load();
    } catch (err) {
      setError(friendlyError(err, 'Could not build the scheme.'));
    } finally {
      setGenerating(false);
    }
  };

  const openNew = () => {
    const used = new Set(visible.map((r) => `${r.week}:${r.lesson || 1}`));
    let week = 1;
    for (let w = 1; w <= 40; w++) {
      let free = false;
      for (let l = 1; l <= lessonsPerWeek; l++) if (!used.has(`${w}:${l}`)) { free = true; break; }
      if (free) { week = w; break; }
    }
    setDraft({ ...blank(stream, subjectId, term), week });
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
    if (!window.confirm(`Delete week ${row.week}, lesson ${row.lesson || 1}?`)) return;
    try {
      await api.del('/api/schemes', { id: row.id });
      await load();
      ctx.toast('Scheme row deleted');
    } catch (err) {
      setError(friendlyError(err, 'Could not delete that row.'));
    }
  };

  /* The term scheme as a printable document, the same table the main site
   * downloads, so a teacher can file it or hand it in. */
  const printScheme = () => {
    if (!visible.length) {
      ctx.toast('Nothing in this scheme to print yet', 'err');
      return;
    }
    const esc = (value: unknown) => String(value ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    const head = [
      'WK', 'LSN', 'STRAND', 'SUB-STRAND', 'SPECIFIC LEARNING OUTCOME',
      'LEARNING EXPERIENCES', 'KEY INQUIRY QUESTION', 'LEARNING RESOURCES',
      'ASSESSMENT', 'REFL.',
    ];
    const rows = visible.map((r) => `<tr>${[
      r.week, r.lesson || 1, r.strand, r.subStrand, r.outcomes,
      r.experiences, r.inquiry, r.resources, r.assessment, r.remarks,
    ].map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('');
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>${esc(schemeTitle)}</title><style>
      @page{size:A4 landscape;margin:10mm}
      body{font-family:Arial,sans-serif;color:#17211b;font-size:9px}
      h1{font-size:14px;margin:0 0 2px}h2{font-size:10px;color:#5d6b63;margin:0 0 10px}
      table{width:100%;border-collapse:collapse}
      th,td{border:1px solid #8a978f;padding:3px 4px;vertical-align:top;text-align:left}
      th{background:#e8efe9;font-size:8px;text-transform:uppercase;letter-spacing:.04em}
    </style></head><body>
      <h1>${esc(schemeTitle)}</h1>
      <h2>${esc(ctx.session.tenant?.name || '')} · ${esc(ctx.session.staff?.name || '')} · ${esc(term)}</h2>
      <table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  /* Same handshake the web app uses: the target screen picks the lesson up
   * by id and opens it filled in. */
  const handOff = (row: SchemeRow, screen: string) => {
    try { window.localStorage.setItem('elimutrack:schemeId', row.id); } catch { /* private mode */ }
    ctx.navigate(screen);
  };

  const grouped = useMemo(() => {
    const map = new Map<number, SchemeRow[]>();
    for (const row of visible) {
      if (!map.has(row.week)) map.set(row.week, []);
      map.get(row.week)!.push(row);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [visible]);

  const schemeTitle = `${grade} ${subjectName(subjectId)} schemes of work`;
  const allSelected = usable.length > 0 && selectedDesigns.length === usable.length;

  return (
    <Page
      title="Schemes of work"
      subtitle={`${grade} · ${subjectName(subjectId)} · ${term}`}
      onBack={ctx.back}
    >
      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {/* 1. Scope ------------------------------------------------------- */}
      <section className="builder-panel">
        <div className="builder-step-head">
          <span className="builder-step-num">1</span>
          <h2>Choose grade, learning area and term</h2>
        </div>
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
            <Select value={term} onChange={(e) => setTerm(e.target.value)}>
              {terms.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Lessons per week">
            <Select
              value={lessonsPerWeek}
              onChange={(e) => setLessonsPerWeek(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
          <Field label="Start week">
            <Input
              type="number"
              min={1}
              max={40}
              value={startWeek}
              onChange={(e) => setStartWeek(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
            />
          </Field>
        </div>
        <p className="builder-hint">
          These choices define the scheme. Lessons per week decides how the sub-strands you pick are spread across WK/LSN.
        </p>
      </section>

      {/* 2. Strands ----------------------------------------------------- */}
      <section className="builder-panel">
        <div className="builder-step-head">
          <span className="builder-step-num">2</span>
          <h2>Select the strands you will cover</h2>
        </div>

        {designsError ? (
          <ErrorNote message={designsError} />
        ) : designsLoading ? (
          <SkeletonList rows={4} />
        ) : strandGroups.length === 0 ? (
          <Empty
            title="No curriculum strands found"
            hint={`There is no strand data for ${grade} ${subjectName(subjectId)}. You can still add a row manually.`}
            icon={<FileText size={24} />}
          />
        ) : (
          <>
            <div className="builder-meta">
              <span>{strandGroups.length} strand{strandGroups.length === 1 ? '' : 's'} · {usable.length} sub-strand{usable.length === 1 ? '' : 's'}</span>
              <div className="builder-meta-actions">
                <button type="button" onClick={() => toggleKeys(usable.map(designKey), !allSelected)}>
                  {allSelected ? 'Clear' : 'Select all'}
                </button>
              </div>
            </div>

            {skeletons.length > 0 && (
              <p className="builder-note">
                {skeletons.length} curriculum entr{skeletons.length === 1 ? 'y has' : 'ies have'} incomplete outcomes or
                learning experiences, so {skeletons.length === 1 ? 'it is' : 'they are'} hidden here to avoid blank columns:{' '}
                {skeletons.slice(0, 3).map((d) => d.subStrand).join(', ')}
                {skeletons.length > 3 ? ` and ${skeletons.length - 3} more` : ''}.
              </p>
            )}

            <div className="strand-groups">
              {strandGroups.map((group) => {
                const keys = group.items.map(designKey);
                const chosen = keys.filter((k) => selectedKeys.has(k)).length;
                const every = chosen === keys.length;
                return (
                  <div key={group.strand} className={`strand-group ${expanded.has(group.strand) ? 'open' : ''}`}>
                    <div className="strand-group-head">
                      <input
                        type="checkbox"
                        checked={every}
                        ref={(el) => { if (el) el.indeterminate = chosen > 0 && !every; }}
                        onChange={() => toggleKeys(keys, !every)}
                        aria-label={`Select all of ${group.strand}`}
                      />
                      <button
                        type="button"
                        className="strand-toggle"
                        onClick={() => toggleExpanded(group.strand)}
                        aria-expanded={expanded.has(group.strand)}
                      >
                        <span className="strand-text">
                          <span className="name">{group.strand}</span>
                          <span className="strand-meta">
                            {chosen
                              ? `${chosen} of ${keys.length} chosen`
                              : `${keys.length} sub-strand${keys.length === 1 ? '' : 's'}`}
                          </span>
                        </span>
                        <ChevronDown size={16} className="strand-chevron" />
                      </button>
                    </div>
                    {expanded.has(group.strand) && (
                    <div className="strand-items">
                      {group.items.map((d) => {
                        const key = designKey(d);
                        const checked = selectedKeys.has(key);
                        const state = existingFilledKeys.has(key)
                          ? 'already in this scheme'
                          : existingBlankKeys.has(key)
                            ? 'will fill an existing blank row'
                            : '';
                        return (
                          <label key={key} className={`sub-strand ${checked ? 'checked' : ''}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDesign(d)}
                            />
                            <span className="text">
                              <strong>{d.subStrand}</strong>
                              <small>
                                {lessonCount(d)} lesson{lessonCount(d) === 1 ? '' : 's'} suggested
                                {state ? ` · ${state}` : ''}
                              </small>
                              {d.outcomes?.length > 0 && <em>{d.outcomes.slice(0, 2).join('; ')}</em>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="builder-summary builder-sticky">
              <p>
                <strong>{selectedDesigns.length}</strong> sub-strand{selectedDesigns.length === 1 ? '' : 's'} selected
                {' · '}
                <strong>{totalLessons}</strong> lesson{totalLessons === 1 ? '' : 's'}
                {selectedDesigns.some((d) => existingFilledKeys.has(designKey(d))) && (
                  <> · {selectedDesigns.filter((d) => existingFilledKeys.has(designKey(d))).length} already in the scheme</>
                )}
                {selectedDesigns.some((d) => existingBlankKeys.has(designKey(d))) && (
                  <> · {selectedDesigns.filter((d) => existingBlankKeys.has(designKey(d))).length} will fill blank rows</>
                )}
              </p>
              <Button
                full
                icon={<Sparkles size={16} />}
                loading={generating}
                disabled={!selectedDesigns.length}
                onClick={() => void generate()}
              >
                {generating ? 'Building scheme…' : 'Build schemes of work'}
              </Button>
            </div>
          </>
        )}
      </section>

      {/* 3. The scheme -------------------------------------------------- */}
      <section className="builder-panel">
        <div className="builder-step-head">
          <span className="builder-step-num">3</span>
          <h2>{schemeTitle}</h2>
          <button className="builder-add" onClick={printScheme} aria-label="Print scheme">
            <Printer size={16} />
          </button>
          <button className="builder-add" onClick={openNew} aria-label="Add scheme row">
            <Plus size={16} />
          </button>
        </div>

        {loading ? (
          <SkeletonList rows={4} />
        ) : visible.length === 0 ? (
          <Empty
            title="Nothing in this scheme yet"
            hint="Pick the strands above and build the scheme, or add one row by hand."
            icon={<CalendarRange size={26} />}
          />
        ) : (
          <>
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
                          <small>{row.strand}{resourceLabel(row.resources)}</small>
                        </div>
                      </div>
                      {row.outcomes && <p className="scheme-outcomes">{row.outcomes.replace(/\n+/g, ' ').slice(0, 160)}</p>}
                      <div className="scheme-card-foot">
                        <div className="scheme-tags">
                          {row.lessonPlanId && <Badge tone="violet">Lesson planned</Badge>}
                          {row.recordOfWorkId && <Badge tone="green">Taught</Badge>}
                        </div>
                        <div className="scheme-card-actions">
                          <button onClick={() => handOff(row, 'lessonplans')} aria-label="Prepare lesson plan"><BookOpen size={16} /></button>
                          <button onClick={() => handOff(row, 'recordwork')} aria-label="Record this lesson"><NotebookPen size={16} /></button>
                          <button onClick={() => openEdit(row)} aria-label="Edit"><Pencil size={16} /></button>
                          <button onClick={() => void remove(row)} aria-label="Delete"><Trash2 size={16} /></button>
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              ))}
            </div>
            <p className="builder-hint">
              Tap <BookOpen size={12} /> on a lesson to prepare its plan, or <NotebookPen size={12} /> to record it.
            </p>
            <p className="builder-foot">
              {visible.length} row{visible.length === 1 ? '' : 's'}
              {' · '}{visible.filter((r) => r.lessonPlanId).length} with lesson plans
              {' · '}{visible.filter((r) => r.recordOfWorkId).length} taught
            </p>
          </>
        )}
      </section>

      <Sheet
        open={!!draft}
        title={draft?.id ? 'Edit scheme row' : 'New scheme row'}
        subtitle={`${stream} · ${subjectName(subjectId)} · ${term}`}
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
    </Page>
  );
}

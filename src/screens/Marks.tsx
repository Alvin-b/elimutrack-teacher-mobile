import { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardCheck, Info, Save } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { MarkRow } from '../lib/types';
import { subjectsForStream, rubricFor, RUBRIC_LABELS } from '../lib/curriculum';
import { initials } from '../lib/format';
import {
  Avatar, Badge, Button, Chips, Empty, ErrorNote, Page, SkeletonList,
} from '../components/ui';

export default function MarksScreen() {
  const ctx = useApp();
  const classStream = ctx.classFilter === 'All Streams'
    ? (ctx.streams[0] || 'Grade 7 Eta')
    : ctx.classFilter;
  const subjects = useMemo(() => subjectsForStream(classStream), [classStream]);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [rows, setRows] = useState<MarkRow[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0]?.id || '');
  }, [subjects, subjectId]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const stream = ctx.classFilter === 'All Streams' ? '' : ctx.classFilter;
      const res = await api.get<{ marks: MarkRow[] }>(`/api/marks?stream=${encodeURIComponent(stream)}`);
      setRows(res.marks || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load the marksbook.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [ctx.classFilter]);
  useEffect(() => { setEdits({}); }, [subjectId]);

  const subject = subjects.find((s) => s.id === subjectId) || subjects[0];
  const marksByLearner = useMemo(() => {
    const map: Record<string, MarkRow> = {};
    for (const r of rows) if (r.subjectId === subjectId) map[r.learnerId] = r;
    return map;
  }, [rows, subjectId]);

  const valueFor = (learnerId: string) => {
    if (edits[learnerId] !== undefined) return edits[learnerId];
    const row = marksByLearner[learnerId];
    return row ? String(row.score) : '';
  };

  const dirty = Object.keys(edits).length;
  const invalid = Object.values(edits).some((v) => {
    const n = Number(v);
    return v.trim() === '' || Number.isNaN(n) || n < 0 || n > 100 || !Number.isInteger(n);
  });

  const save = async () => {
    if (!dirty || invalid) return;
    setSaving(true);
    setError('');
    try {
      const items = Object.entries(edits).map(([learnerId, raw]) => ({
        learnerId, subjectId, score: Number(raw),
      }));
      await api.put('/api/marks', { items });
      setEdits({});
      await load();
      ctx.toast(`${items.length} ${items.length === 1 ? 'mark' : 'marks'} saved · ${subject?.name || 'Learning area'}`);
    } catch (err) {
      setError(friendlyError(err, 'Could not save these marks.'));
    } finally {
      setSaving(false);
    }
  };

  const entered = ctx.visibleLearners.map((l) => valueFor(l.id)).filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));
  const mean = entered.length ? Math.round((entered.reduce((a, b) => a + b, 0) / entered.length) * 10) / 10 : null;

  return (
    <Page
      title="Marksbook"
      subtitle="Tap a score, enter the mark, then save once"
      onBack={ctx.back}
      action={dirty ? <span className="header-chip amber">{dirty} unsaved</span> : <span className="header-chip"><Check size={13} /> Saved</span>}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      <div className="subject-strip">
        {subjects.map((s) => (
          <button
            key={s.id}
            className={`subject-chip ${subjectId === s.id ? 'active' : ''}`}
            onClick={() => setSubjectId(s.id)}
          >
            <span>{s.code}</span>
            {s.name}
          </button>
        ))}
      </div>

      <div className="marks-summary">
        <div>
          <strong>{mean ?? '—'}</strong>
          <span>class mean</span>
        </div>
        <div>
          <strong>{ctx.visibleLearners.length}</strong>
          <span>learners</span>
        </div>
        <div>
          <strong>{entered.length}</strong>
          <span>scores</span>
        </div>
        <Badge tone="blue">{subject?.name}</Badge>
      </div>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? (
        <SkeletonList rows={6} />
      ) : ctx.visibleLearners.length === 0 ? (
        <Empty
          title="No learners in this class"
          hint="Your class roster may not be enabled, or this class has no learners yet."
          icon={<ClipboardCheck size={25} />}
        />
      ) : (
        <div className="mark-list">
          {ctx.visibleLearners.map((learner) => {
            const raw = valueFor(learner.id);
            const n = Number(raw);
            const band = raw === '' || Number.isNaN(n) ? null : rubricFor(n);
            const row = marksByLearner[learner.id];
            const changed = edits[learner.id] !== undefined;
            return (
              <div key={learner.id} className={`mark-row ${changed ? 'changed' : ''}`}>
                <Avatar name={learner.name} size="sm" />
                <div className="mark-name">
                  <strong>{learner.name}</strong>
                  <small>{learner.admissionNo}</small>
                  {row && <span className="saved-score">previous {row.score}</span>}
                </div>
                <div className="mark-entry">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    step={1}
                    value={raw}
                    placeholder="—"
                    onChange={(e) => {
                      const value = e.target.value;
                      setEdits((prev) => {
                        const next = { ...prev };
                        if (value === '') delete next[learner.id];
                        else next[learner.id] = value;
                        return next;
                      });
                    }}
                    aria-label={`Score for ${learner.name}`}
                    className={band ? `band-${band.rubric.toLowerCase()}` : ''}
                  />
                  {band ? (
                    <span className={`rubric rubric-${band.rubric.toLowerCase()}`} title={RUBRIC_LABELS[band.rubric]}>{band.rubric}</span>
                  ) : <span className="rubric empty">—</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="info-note">
        <Info size={16} />
        <p>Scores are whole numbers 0–100. The rubric updates automatically: 80+ EE, 60+ ME, 40+ AE, below 40 BE.</p>
      </div>

      {dirty > 0 && (
        <div className="sticky-save">
          <div>
            <strong>{dirty} {dirty === 1 ? 'change' : 'changes'}</strong>
            <span>{invalid ? 'Enter a whole number 0–100' : subject?.name}</span>
          </div>
          <Button onClick={() => void save()} loading={saving} disabled={invalid} icon={<Save size={17} />}>Save</Button>
        </div>
      )}
    </Page>
  );
}

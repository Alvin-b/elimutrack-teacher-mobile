import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Medal, Trophy } from 'lucide-react';
import { API_BASE, api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { Learner, MarkRow } from '../lib/types';
import { subjectsForStream, rubricFor, RUBRIC_LABELS } from '../lib/curriculum';
import { Avatar, Badge, Button, Chips, Empty, ErrorNote, Page, SkeletonList } from '../components/ui';

type Ranked = {
  learner: Learner;
  average: number | null;
  scored: number;
  total: number;
  rank: number;
};

export default function BroadsheetScreen() {
  const ctx = useApp();
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [sort, setSort] = useState<'rank' | 'name'>('rank');

  const stream = ctx.classFilter === 'All Streams' ? '' : ctx.classFilter;
  const subjects = useMemo(
    () => subjectsForStream(ctx.classFilter === 'All Streams' ? (ctx.streams[0] || 'Grade 7 Eta') : ctx.classFilter),
    [ctx.classFilter, ctx.streams],
  );

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ marks: MarkRow[] }>(`/api/marks?stream=${encodeURIComponent(stream)}`);
      setMarks(res.marks || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load the broadsheet.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [stream]);

  const ranked = useMemo<Ranked[]>(() => {
    const byLearner: Record<string, MarkRow[]> = {};
    for (const mark of marks) (byLearner[mark.learnerId] ||= []).push(mark);
    const list = ctx.visibleLearners.map((learner) => {
      const learnerMarks = byLearner[learner.id] || [];
      const scores = subjects
        .map((s) => learnerMarks.find((m) => m.subjectId === s.id)?.score)
        .filter((v): v is number => typeof v === 'number');
      return {
        learner,
        average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
        scored: scores.length,
        total: scores.reduce((a, b) => a + b, 0),
        rank: 0,
      };
    });
    const sorted = [...list].sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
    const withRank = sorted.map((r, i) => ({ ...r, rank: i + 1 }));
    return sort === 'name' ? withRank.sort((a, b) => a.learner.name.localeCompare(b.learner.name)) : withRank;
  }, [marks, ctx.visibleLearners, subjects, sort]);

  const subjectMeans = useMemo(() => subjects.map((subject) => {
    const scores = marks.filter((m) => m.subjectId === subject.id).map((m) => m.score);
    return {
      ...subject,
      mean: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
      count: scores.length,
    };
  }), [marks, subjects]);

  const classMean = useMemo(() => {
    const values = ranked.map((r) => r.average).filter((v): v is number => v !== null);
    return values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;
  }, [ranked]);

  const exportCsv = async () => {
    setExporting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/broadsheet/csv?stream=${encodeURIComponent(stream)}`, { credentials: 'include' });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || body?.error || `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `elimutrack-broadsheet-${stream || 'all-streams'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      ctx.toast('Broadsheet CSV downloaded');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export the broadsheet.');
    } finally {
      setExporting(false);
    }
  };

  const top = ranked.filter((r) => r.average !== null).slice(0, 3);

  return (
    <Page
      title="Broadsheet"
      subtitle={`${ctx.classFilter === 'All Streams' ? 'All classes' : ctx.classFilter} · ${ranked.length} learners`}
      onBack={ctx.back}
      action={<Button variant="soft" small loading={exporting} onClick={() => void exportCsv()} icon={<Download size={15} />}>CSV</Button>}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? <SkeletonList rows={5} /> : (
        <>
          <div className="broadsheet-hero">
            <div>
              <span>Class average</span>
              <strong>{classMean ?? '—'}</strong>
              <small>{ranked.filter((r) => r.average !== null).length} learners assessed</small>
            </div>
            <div className="broadsheet-medal"><Trophy size={26} /></div>
          </div>

          {top.length > 0 && (
            <div className="podium">
              {top.map((r, i) => (
                <div key={r.learner.id} className={`podium-item podium-${i + 1}`}>
                  <div className="podium-avatar">
                    <Avatar name={r.learner.name} size={i === 0 ? 'lg' : 'md'} />
                    {i === 0 && <Medal size={17} />}
                  </div>
                  <strong>{r.learner.name.split(' ')[0]}</strong>
                  <span>{r.average}</span>
                  <small>#{r.rank}</small>
                </div>
              ))}
            </div>
          )}

          <div className="section-head">
            <h2>Subject means</h2>
            <span className="muted-count">{subjects.length} areas</span>
          </div>
          <div className="subject-means">
            {subjectMeans.map((s) => (
              <div key={s.id}>
                <div className="subject-mean-head">
                  <span>{s.code}</span>
                  <strong>{s.mean ?? '—'}</strong>
                </div>
                <div className="mean-bar"><span style={{ width: `${s.mean || 0}%` }} /></div>
                <small>{s.name}</small>
              </div>
            ))}
          </div>

          <div className="section-head">
            <h2>Ranked learners</h2>
            <button className="link-btn" onClick={() => setSort(sort === 'rank' ? 'name' : 'rank')}>
              {sort === 'rank' ? 'Sort A–Z' : 'Sort by rank'}
            </button>
          </div>

          {ranked.length === 0 ? (
            <Empty title="No learners in this view" hint="Choose another class or check your class allocation." icon={<FileSpreadsheet size={25} />} />
          ) : (
            <div className="rank-list">
              {ranked.map((row) => {
                const band = row.average !== null ? rubricFor(Math.round(row.average)) : null;
                return (
                  <div key={row.learner.id} className="rank-row">
                    <span className={`rank-number ${row.rank <= 3 && sort === 'rank' ? `top-${row.rank}` : ''}`}>{sort === 'rank' ? row.rank : '—'}</span>
                    <Avatar name={row.learner.name} size="sm" />
                    <span className="rank-main">
                      <strong>{row.learner.name}</strong>
                      <small>{row.learner.admissionNo} · {row.scored}/{subjects.length} subjects</small>
                    </span>
                    <span className="rank-score">
                      <strong>{row.average ?? '—'}</strong>
                      {band && <small className={`rubric-text rubric-${band.rubric.toLowerCase()}`} title={RUBRIC_LABELS[band.rubric]}>{band.rubric}</small>}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="info-note">
            <FileSpreadsheet size={16} />
            <p>Ranking is based on the current continuous-assessment scores available to your account.</p>
          </div>
        </>
      )}
    </Page>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Award, ChevronDown, Printer, TrendingUp } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { Learner, MarkRow } from '../lib/types';
import {
  PATHWAY_RULES, RUBRIC_LABELS, rubricFor, subjectsForGrade,
} from '../lib/curriculum';
import { money } from '../lib/format';
import { Avatar, Badge, Button, Empty, ErrorNote, Page, Sheet } from '../components/ui';

export default function ReportCardsScreen() {
  const ctx = useApp();
  const [learnerId, setLearnerId] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!learnerId && ctx.visibleLearners[0]) setLearnerId(ctx.visibleLearners[0].id);
  }, [ctx.visibleLearners, learnerId]);

  const learner: Learner | undefined = ctx.visibleLearners.find((l) => l.id === learnerId) || ctx.visibleLearners[0];

  useEffect(() => {
    if (!learner) { setMarks([]); return; }
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get<{ marks: MarkRow[] }>(`/api/marks?learner=${encodeURIComponent(learner.id)}`)
      .then((res) => { if (!cancelled) setMarks(res.marks || []); })
      .catch((err) => { if (!cancelled) setError(friendlyError(err, 'Could not load this learner’s marks.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [learner?.id]);

  const subjects = useMemo(() => (learner ? subjectsForGrade(learner.gradeLevel) : []), [learner]);
  const byId = useMemo(() => {
    const map: Record<string, MarkRow> = {};
    for (const m of marks) map[m.subjectId] = m;
    return map;
  }, [marks]);

  const scored = subjects.filter((s) => byId[s.id]);
  const average = scored.length
    ? Math.round((scored.reduce((a, s) => a + byId[s.id].score, 0) / scored.length) * 10) / 10
    : null;
  const totalPoints = scored.reduce((a, s) => a + (byId[s.id].points || 0), 0);

  const bestPathway = useMemo(() => {
    if (!scored.length) return null;
    return PATHWAY_RULES.map((rule) => {
      const matched = scored.filter((s) => rule.subjects.includes(s.id));
      const avg = matched.length
        ? matched.reduce((a, s) => a + byId[s.id].score, 0) / matched.length
        : 0;
      return { ...rule, match: Math.round(avg) };
    }).sort((a, b) => b.match - a.match)[0];
  }, [scored, byId]);

  if (!learner) {
    return (
      <Page title="Report cards" onBack={ctx.back}>
        <Empty title="No learner selected" hint="Your roster is empty or not enabled for your account." icon={<Award size={26} />} />
      </Page>
    );
  }

  return (
    <Page
      title="Report card"
      subtitle={`${learner.name} · ${learner.stream}`}
      onBack={ctx.back}
      action={<Button variant="soft" small icon={<Printer size={15} />} onClick={() => window.print()}>Print</Button>}
    >
      <button className="learner-picker" onClick={() => setPickerOpen(true)}>
        <Avatar name={learner.name} size="sm" />
        <span><strong>{learner.name}</strong><small>{learner.stream} · {learner.admissionNo}</small></span>
        <ChevronDown size={18} />
      </button>

      {error && <ErrorNote message={error} />}

      <article className="report-card" id="printable-report">
        <header className="report-head">
          <span className="report-logo">ET</span>
          <div>
            <h2>{ctx.session.tenant?.name || 'School'}</h2>
            <span>Competency Evaluation Report</span>
          </div>
          <Badge tone="green">{learner.gradeLevel}</Badge>
        </header>

        <div className="report-learner">
          <div><span>Learner</span><strong>{learner.name}</strong></div>
          <div><span>Admission</span><strong>{learner.admissionNo}</strong></div>
          <div><span>Stream</span><strong>{learner.stream}</strong></div>
          <div><span>Attendance</span><strong>{learner.attendancePct}%</strong></div>
          <div><span>NEMIS UPI</span><strong>{learner.nemisUpi || '—'}</strong></div>
          <div><span>Fee balance</span><strong>{money(learner.feeBalance)}</strong></div>
        </div>

        <div className="report-table-head">
          <span>Learning area</span>
          <span>Score</span>
          <span>Rubric</span>
          <span>Points</span>
        </div>
        <div className="report-table">
          {subjects.map((subject) => {
            const mark = byId[subject.id];
            return (
              <div key={subject.id} className="report-row">
                <span>{subject.name}</span>
                <strong className={mark ? `score-${rubricFor(mark.score).rubric.toLowerCase()}` : ''}>{mark?.score ?? '—'}</strong>
                <span>{mark?.rubric ?? '—'}</span>
                <span>{mark?.points ?? '—'}</span>
              </div>
            );
          })}
        </div>

        <div className="report-total">
          <div><span>Average</span><strong>{average ?? '—'}</strong></div>
          <div><span>Total points</span><strong>{totalPoints} / {scored.length * 4 || 0}</strong></div>
          <div><span>Areas assessed</span><strong>{scored.length} / {subjects.length}</strong></div>
        </div>

        <div className="report-pathway">
          <span><TrendingUp size={16} /> Pathway outlook</span>
          {bestPathway ? (
            <p><strong>{bestPathway.name}</strong> · {bestPathway.match}% match</p>
          ) : (
            <p>Capture marks to generate a pathway recommendation.</p>
          )}
        </div>

        <div className="report-key">
          {Object.entries(RUBRIC_LABELS).map(([band, label]) => (
            <span key={band}><strong>{band}</strong> {label}</span>
          ))}
        </div>

        <footer className="report-sign">
          <div><span />Class teacher</div>
          <div><span />Head teacher</div>
          <div><strong>{new Date().toISOString().slice(0, 10)}</strong>Date issued</div>
        </footer>
      </article>

      {loading && <p className="muted-center">Updating marks…</p>}
      {!loading && scored.length === 0 && (
        <div className="info-note"><Award size={16} /><p>No marks are recorded for this learner yet.</p></div>
      )}

      <Sheet open={pickerOpen} title="Choose a learner" subtitle="Report cards are generated from live marks" onClose={() => setPickerOpen(false)}>
        <div className="picker-list">
          {ctx.visibleLearners.map((l) => (
            <button key={l.id} className={`picker-row ${l.id === learner.id ? 'active' : ''}`} onClick={() => { setLearnerId(l.id); setPickerOpen(false); }}>
              <Avatar name={l.name} size="sm" />
              <span><strong>{l.name}</strong><small>{l.stream} · {l.admissionNo}</small></span>
            </button>
          ))}
        </div>
      </Sheet>
    </Page>
  );
}

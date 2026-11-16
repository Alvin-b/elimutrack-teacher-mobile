import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Sparkles, TrendingUp } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { MarkRow } from '../lib/types';
import { PATHWAY_RULES, subjectsForGrade } from '../lib/curriculum';
import { Avatar, Badge, Chips, Empty, ErrorNote, Page, SkeletonList } from '../components/ui';

export default function PathwaysScreen() {
  const ctx = useApp();
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const stream = ctx.classFilter === 'All Streams' ? '' : ctx.classFilter;

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ marks: MarkRow[] }>(`/api/marks?stream=${encodeURIComponent(stream)}`);
      setMarks(res.marks || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load pathway data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [stream]);

  const byLearner = useMemo(() => {
    const map: Record<string, MarkRow[]> = {};
    for (const m of marks) (map[m.learnerId] ||= []).push(m);
    return map;
  }, [marks]);

  const cohort = useMemo(() => PATHWAY_RULES.map((rule) => {
    let sum = 0;
    let count = 0;
    for (const learner of ctx.visibleLearners) {
      const learnerMarks = byLearner[learner.id];
      if (!learnerMarks) continue;
      const areas = subjectsForGrade(learner.gradeLevel).filter((s) => rule.subjects.includes(s.id));
      for (const area of areas) {
        const mark = learnerMarks.find((m) => m.subjectId === area.id);
        if (mark) { sum += mark.score; count++; }
      }
    }
    return {
      ...rule,
      match: count ? Math.round((sum / count) * 10) / 10 : 0,
      sample: count,
    };
  }).sort((a, b) => b.match - a.match), [ctx.visibleLearners, byLearner]);

  const recommendations = useMemo(() => {
    return ctx.visibleLearners
      .filter((l) => byLearner[l.id])
      .map((learner) => {
        const learnerMarks = byLearner[learner.id];
        const areas = subjectsForGrade(learner.gradeLevel);
        const scores = PATHWAY_RULES.map((rule) => {
          const matched = areas.filter((s) => rule.subjects.includes(s.id));
          const values = matched
            .map((s) => learnerMarks.find((m) => m.subjectId === s.id)?.score)
            .filter((v): v is number => typeof v === 'number');
          return {
            name: rule.name,
            id: rule.id,
            match: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0,
          };
        }).sort((a, b) => b.match - a.match);
        return { learner, top: scores[0], runnerUp: scores[1] };
      })
      .sort((a, b) => b.top.match - a.top.match)
      .slice(0, 30);
  }, [ctx.visibleLearners, byLearner]);

  const leading = cohort[0];

  return (
    <Page
      title="Pathway guidance"
      subtitle="Senior school recommendations from real class performance"
      onBack={ctx.back}
    >
      <Chips
        options={ctx.streams}
        value={ctx.classFilter === 'All Streams' ? 'All Streams' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      {loading ? <SkeletonList rows={5} /> : marks.length === 0 ? (
        <Empty
          title="No assessment data yet"
          hint="Pathway matching is calculated from marks. Record scores in the marksbook first."
          icon={<Sparkles size={26} />}
        />
      ) : (
        <>
          <div className="pathway-hero">
            <span className="pathway-hero-icon"><GraduationCap size={28} /></span>
            <div>
              <span>Cohort leading pathway</span>
              <strong>{leading?.name || '—'}</strong>
              <p>{leading?.blurb}</p>
            </div>
            <div className="pathway-match">
              <strong>{leading?.match || 0}%</strong>
              <span>match</span>
            </div>
          </div>

          <div className="pathway-cards">
            {cohort.map((pathway, i) => (
              <div key={pathway.id} className={`pathway-card ${i === 0 ? 'leading' : ''}`}>
                <div>
                  <span>{pathway.name}</span>
                  {i === 0 && <Badge tone="green">Top fit</Badge>}
                </div>
                <strong>{pathway.match}%</strong>
                <div className="mean-bar"><span style={{ width: `${pathway.match}%` }} /></div>
                <small>{pathway.sample} subject scores</small>
              </div>
            ))}
          </div>

          <div className="section-head">
            <h2>Learner recommendations</h2>
            <span className="muted-count">{recommendations.length}</span>
          </div>

          <div className="recommendation-list">
            {recommendations.map(({ learner, top, runnerUp }) => (
              <div key={learner.id} className="recommendation-row">
                <Avatar name={learner.name} size="sm" />
                <span className="recommendation-main">
                  <strong>{learner.name}</strong>
                  <small>{learner.stream} · {learner.gradeLevel}</small>
                  <span className="recommendation-path">{top.name.replace(' Pathway', '')} · {runnerUp.name.replace(' Pathway', '')}</span>
                </span>
                <span className="recommendation-score">
                  <strong>{top.match}%</strong>
                  <small>match</small>
                </span>
              </div>
            ))}
          </div>

          <div className="info-note">
            <TrendingUp size={16} />
            <p>Recommendations update automatically whenever marks change. They support — not replace — professional guidance.</p>
          </div>
        </>
      )}
    </Page>
  );
}

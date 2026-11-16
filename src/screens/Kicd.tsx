import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronRight, ExternalLink, LibraryBig, Search } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { KicdDesign } from '../lib/types';
import { GRADES, subjectName, subjectsForGrade } from '../lib/curriculum';
import {
  Badge, Empty, ErrorNote, Field, Page, SearchInput, Select, Sheet,
  SkeletonList,
} from '../components/ui';

export default function KicdScreen() {
  const ctx = useApp();
  const [grade, setGrade] = useState(ctx.classFilter !== 'All Streams'
    ? ctx.classFilter.split(' ').slice(0, 2).join(' ')
    : 'Grade 7');
  const [subject, setSubject] = useState(subjectsForGrade(grade)[0]?.id || '');
  const [designs, setDesigns] = useState<KicdDesign[]>([]);
  const [sources, setSources] = useState<{ key: string; label: string; url: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<KicdDesign | null>(null);

  const subjects = useMemo(() => subjectsForGrade(grade), [grade]);

  useEffect(() => {
    if (!subjects.some((s) => s.id === subject)) setSubject(subjects[0]?.id || '');
  }, [subjects, subject]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get<{ designs: KicdDesign[]; sources: { key: string; label: string; url: string }[] }>(
      `/api/kicd?grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(subject)}`,
    )
      .then((res) => {
        if (cancelled) return;
        setDesigns((res.designs || []).filter((d) => d.status !== 'disabled'));
        setSources(res.sources || []);
      })
      .catch((err) => { if (!cancelled) setError(friendlyError(err, 'Could not load KICD designs.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [grade, subject]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return designs;
    return designs.filter((d) =>
      d.strand.toLowerCase().includes(q) ||
      d.subStrand.toLowerCase().includes(q) ||
      d.outcomes.some((o) => o.toLowerCase().includes(q)),
    );
  }, [designs, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, KicdDesign[]>();
    for (const d of filtered) {
      const key = d.strand || 'General';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(d);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  return (
    <Page
      title="KICD designs"
      subtitle="Official curriculum designs, ready to reference"
      onBack={ctx.back}
      action={<Badge tone="blue">{designs.length} designs</Badge>}
    >
      <div className="filter-panel">
        <Field label="Grade">
          <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
            {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
          </Select>
        </Field>
        <Field label="Learning area">
          <Select value={subject} onChange={(e) => setSubject(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
      </div>

      <SearchInput value={query} onChange={setQuery} placeholder="Search strand, sub-strand or outcome…" />

      {error && <ErrorNote message={error} />}

      {loading ? <SkeletonList rows={5} /> : filtered.length === 0 ? (
        <Empty
          title="No designs for this selection"
          hint="Your school may not have imported curriculum data for this grade and learning area yet. Ask your administrator."
          icon={<LibraryBig size={26} />}
        />
      ) : (
        <div className="kicd-groups">
          {grouped.map(([strand, list]) => (
            <section key={strand} className="kicd-group">
              <div className="kicd-group-head">
                <h2>{strand}</h2>
                <span>{list.length}</span>
              </div>
              {list.map((design) => (
                <button key={design.id} className="kicd-card" onClick={() => setDetail(design)}>
                  <span className="kicd-icon"><BookOpen size={19} /></span>
                  <span className="kicd-main">
                    <strong>{design.subStrand}</strong>
                    <small>{design.outcomes.length} outcomes · {design.experiences.length} experiences</small>
                    <span className="kicd-tags">
                      <Badge tone={design.origin === 'kicd' ? 'green' : design.origin === 'sample' ? 'amber' : 'neutral'}>
                        {design.origin === 'kicd' ? 'KICD' : design.origin === 'sample' ? 'Sample' : 'School'}
                      </Badge>
                      <Badge tone="neutral">{design.category === 'sne' ? 'SNE' : 'Regular'}</Badge>
                      {design.suggestedLessons ? <Badge tone="blue">{design.suggestedLessons} lessons</Badge> : null}
                    </span>
                  </span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </section>
          ))}
        </div>
      )}

      {sources.length > 0 && (
        <div className="source-links">
          <span>Official sources</span>
          {sources.slice(0, 4).map((s) => (
            <a key={s.key} href={s.url} target="_blank" rel="noreferrer">
              {s.label} <ExternalLink size={13} />
            </a>
          ))}
        </div>
      )}

      <Sheet
        open={!!detail}
        title={detail?.subStrand || 'Curriculum design'}
        subtitle={detail ? `${detail.grade} · ${subjectName(detail.subjectId)} · ${detail.strand}` : ''}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <div className="kicd-detail">
            <div className="kicd-detail-tags">
              <Badge tone={detail.origin === 'kicd' ? 'green' : 'amber'}>{detail.origin.toUpperCase()}</Badge>
              <Badge tone="neutral">{detail.category === 'sne' ? 'SNE' : 'Regular'}</Badge>
              {detail.versionLabel && <Badge tone="blue">{detail.versionLabel}</Badge>}
            </div>
            {[
              { label: 'Specific learning outcomes', items: detail.outcomes },
              { label: 'Learning experiences', items: detail.experiences },
              { label: 'Key inquiry questions', items: detail.inquiry },
              { label: 'Core competencies', items: detail.competencies },
              { label: 'Learning resources', items: detail.resources },
              { label: 'Assessment', items: detail.assessment || [] },
            ].filter((s) => s.items.length).map((section) => (
              <section key={section.label} className="kicd-section">
                <h4>{section.label}</h4>
                <ul>{section.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
              </section>
            ))}
            {detail.inclusive && (
              <section className="kicd-section">
                <h4>Inclusive learning</h4>
                <p>{detail.inclusive}</p>
              </section>
            )}
            {detail.sourceUrl && (
              <a className="btn btn-soft btn-full" href={detail.sourceUrl} target="_blank" rel="noreferrer">
                <ExternalLink size={16} /> Open source
              </a>
            )}
          </div>
        )}
      </Sheet>
    </Page>
  );
}

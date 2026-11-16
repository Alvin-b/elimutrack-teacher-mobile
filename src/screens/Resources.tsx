import { useEffect, useMemo, useState } from 'react';
import { BookMarked, ExternalLink, LibraryBig } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { CurriculumResource } from '../lib/types';
import {
  Badge, Chips, Empty, ErrorNote, Page, SearchInput, SkeletonList,
} from '../components/ui';

const CATEGORY_LABELS: Record<string, string> = {
  curriculum_design: 'Curriculum designs',
  course_book: 'Course books',
  complementary: 'Complementary',
  teacher: 'Teacher guides',
  parent: 'Parent guides',
};

export default function ResourcesScreen() {
  const ctx = useApp();
  const [resources, setResources] = useState<CurriculumResource[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [checkedOn, setCheckedOn] = useState('');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.get<{ resources: CurriculumResource[]; categories: string[]; checkedOn: string }>('/api/resources')
      .then((res) => {
        if (cancelled) return;
        setResources(res.resources || []);
        setCategories(res.categories || []);
        setCheckedOn(res.checkedOn || '');
      })
      .catch((err) => { if (!cancelled) setError(friendlyError(err, 'Could not load approved resources.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (category && r.category !== category) return false;
      if (!q) return true;
      return [r.title, r.publisher, r.learningArea, r.grade, r.approvalNote]
        .join(' ').toLowerCase().includes(q);
    });
  }, [resources, category, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, CurriculumResource[]>();
    for (const r of filtered) {
      if (!map.has(r.category)) map.set(r.category, []);
      map.get(r.category)!.push(r);
    }
    return [...map.entries()];
  }, [filtered]);

  return (
    <Page
      title="Approved resources"
      subtitle="KICD-approved books and teaching materials"
      onBack={ctx.back}
      action={<Badge tone="green">{resources.length}</Badge>}
    >
      <SearchInput value={query} onChange={setQuery} placeholder="Search title, publisher or learning area…" />
      <Chips
        options={categories}
        value={category}
        onChange={setCategory}
        allLabel="All resources"
      />

      {error && <ErrorNote message={error} />}

      {loading ? <SkeletonList rows={6} /> : filtered.length === 0 ? (
        <Empty
          title="No resources match"
          hint="Try another category or clear the search. Your admin maintains the approved list."
          icon={<LibraryBig size={26} />}
        />
      ) : (
        <div className="resource-groups">
          {grouped.map(([cat, list]) => (
            <section key={cat} className="resource-group">
              <div className="resource-group-head">
                <h2>{CATEGORY_LABELS[cat] || cat.replace(/_/g, ' ')}</h2>
                <span>{list.length}</span>
              </div>
              {list.map((resource) => (
                <article key={resource.id} className="resource-card">
                  <span className="resource-icon"><BookMarked size={19} /></span>
                  <div className="resource-main">
                    <strong>{resource.title}</strong>
                    <small>{resource.publisher}</small>
                    <div className="resource-tags">
                      {resource.grade && <Badge tone="blue">{resource.grade}</Badge>}
                      {resource.learningArea && <Badge tone="neutral">{resource.learningArea}</Badge>}
                      {resource.versionDate && <Badge tone="neutral">{resource.versionDate}</Badge>}
                    </div>
                    {resource.approvalNote && <p>{resource.approvalNote}</p>}
                    {resource.sourceUrl && (
                      <a href={resource.sourceUrl} target="_blank" rel="noreferrer">
                        View source <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      )}

      {checkedOn && <p className="muted-center">Source list checked {checkedOn}</p>}
    </Page>
  );
}

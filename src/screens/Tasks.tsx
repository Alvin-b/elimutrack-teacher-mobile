import { useMemo } from 'react';
import { Check, ChevronRight, ShieldCheck, Sparkles } from 'lucide-react';
import { MODULES } from '../App';
import { useApp } from '../lib/context';
import { Empty, Page } from '../components/ui';

const GROUPS = ['Teaching', 'Assessment', 'Learners & school'] as const;

export default function TasksScreen() {
  const ctx = useApp();
  const available = useMemo(() => MODULES.filter((m) => ctx.has(m.service)), [ctx]);

  return (
    <Page
      title="My tasks"
      subtitle="Everything your school has allocated to you"
      action={<span className="header-chip"><ShieldCheck size={13} /> Admin controlled</span>}
    >
      {available.length === 0 ? (
        <Empty
          title="Nothing allocated yet"
          hint="Your administrator chooses which tasks appear here. Once they grant access, your tools will show up automatically."
          icon={<Sparkles size={26} />}
        />
      ) : (
        <>
          <div className="task-summary">
            <div>
              <strong>{available.length}</strong>
              <span>tasks enabled</span>
            </div>
            <p>Tap any task to begin. Unavailable tasks stay hidden until your admin grants them.</p>
          </div>

          {GROUPS.map((group) => {
            const items = available.filter((m) => m.group === group);
            if (!items.length) return null;
            return (
              <section key={group} className="task-group">
                <div className="task-group-head">
                  <h2>{group}</h2>
                  <span>{items.length}</span>
                </div>
                <div className="task-list">
                  {items.map((m) => {
                    const Icon = m.icon;
                    return (
                      <button key={m.key} className="task-row" onClick={() => ctx.navigate(m.key)}>
                        <span className={`task-icon task-${m.accent}`}><Icon size={21} /></span>
                        <span className="task-copy">
                          <strong>{m.label}</strong>
                          <small>{m.hint}</small>
                        </span>
                        <ChevronRight size={18} className="task-chevron" />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <div className="allocated-note">
            <span><Check size={15} /></span>
            <p>These tasks are allocated by your school administrator. Ask them if something you need is missing.</p>
          </div>
        </>
      )}
    </Page>
  );
}

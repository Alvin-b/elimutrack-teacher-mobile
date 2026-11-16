import { useMemo, useState, type FormEvent } from 'react';
import {
  Award, CalendarCheck, CreditCard, Eye, MessageSquare, Search, TrendingUp,
  UserPlus, Users, Wallet,
} from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { Learner } from '../lib/types';
import { gradeLevelForStream } from '../lib/curriculum';
import { initials, money } from '../lib/format';
import {
  Avatar, Badge, Button, Chips, Empty, ErrorNote, Field, Input, Page,
  SearchInput, Select, Sheet, SkeletonList,
} from '../components/ui';

const EMPTY = {
  name: '', gender: 'Female', stream: '', admissionNo: '', nemisUpi: '',
  knecNo: '', guardianPhone: '',
};

export default function LearnersScreen() {
  const ctx = useApp();
  const { has, visibleLearners, streams } = ctx;
  const canAdd = has('learners');
  const [selected, setSelected] = useState<Learner | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY, stream: streams[0] || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const groups = useMemo(() => {
    const map = new Map<string, Learner[]>();
    for (const l of visibleLearners) {
      if (!map.has(l.stream)) map.set(l.stream, []);
      map.get(l.stream)!.push(l);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [visibleLearners]);

  const enrolled = visibleLearners.length;
  const withBalance = visibleLearners.filter((l) => l.feeBalance > 0).length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.admissionNo.trim() || !form.stream) {
      setError('Name, admission number and class are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post('/api/learners', {
        ...form,
        name: form.name.trim(),
        admissionNo: form.admissionNo.trim(),
        gradeLevel: gradeLevelForStream(form.stream),
      });
      await ctx.refreshLearners();
      setAddOpen(false);
      setForm({ ...EMPTY, stream: streams[0] || '' });
      ctx.toast(`${form.name.trim()} added to ${form.stream}`);
    } catch (err) {
      setError(friendlyError(err, 'Could not enrol this learner.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page
      title="Learners"
      subtitle={`${enrolled} in view · ${withBalance} with a fee balance`}
      action={canAdd ? (
        <button className="icon-btn filled" onClick={() => { setError(''); setAddOpen(true); }} aria-label="Add learner">
          <UserPlus size={20} />
        </button>
      ) : undefined}
    >
      <SearchInput value={ctx.query} onChange={ctx.setQuery} placeholder="Search name, admission or NEMIS…" />
      <Chips
        options={streams}
        value={ctx.classFilter === 'All Streams' ? '' : ctx.classFilter}
        onChange={(v) => ctx.setClassFilter(v || 'All Streams')}
        allLabel="All classes"
      />

      {enrolled === 0 ? (
        <Empty
          title={ctx.learners.length ? 'No learners match this view' : 'No learners yet'}
          hint={ctx.learners.length ? 'Try another class or clear your search.' : 'Learners enrolled by your school will appear here.'}
          icon={<Users size={27} />}
          action={canAdd && !ctx.learners.length ? (
            <Button variant="soft" icon={<UserPlus size={17} />} onClick={() => setAddOpen(true)}>Add a learner</Button>
          ) : undefined}
        />
      ) : (
        <div className="roster">
          {groups.map(([stream, list]) => (
            <section key={stream} className="roster-group">
              <div className="roster-head">
                <h2>{stream}</h2>
                <span>{list.length}</span>
              </div>
              {list.map((learner) => (
                <button key={learner.id} className="learner-row" onClick={() => setSelected(learner)}>
                  <Avatar name={learner.name} />
                  <span className="learner-main">
                    <strong>{learner.name}</strong>
                    <small>{learner.admissionNo}{learner.nemisUpi ? ` · ${learner.nemisUpi}` : ''}</small>
                  </span>
                  <span className="learner-side">
                    {learner.feeBalance > 0 ? <Badge tone="amber">{money(learner.feeBalance).replace('KES ', '')}</Badge> : <Badge tone="green">Clear</Badge>}
                    <small>{learner.attendancePct}% present</small>
                  </span>
                </button>
              ))}
            </section>
          ))}
        </div>
      )}

      <Sheet
        open={!!selected}
        title={selected?.name || 'Learner'}
        subtitle={selected ? `${selected.stream} · ${selected.admissionNo}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="learner-profile">
            <div className="profile-banner">
              <Avatar name={selected.name} size="lg" />
              <div>
                <strong>{selected.name}</strong>
                <span>{selected.gender} · {selected.gradeLevel}</span>
                <div className="profile-badges">
                  {selected.feeBalance > 0
                    ? <Badge tone="amber">Balance {money(selected.feeBalance)}</Badge>
                    : <Badge tone="green">Fees clear</Badge>}
                  <Badge tone="blue">{selected.attendancePct}% attendance</Badge>
                </div>
              </div>
            </div>

            <div className="detail-grid">
              <div><span>Admission</span><strong>{selected.admissionNo || '—'}</strong></div>
              <div><span>NEMIS UPI</span><strong>{selected.nemisUpi || '—'}</strong></div>
              <div><span>KNEC no.</span><strong>{selected.knecNo || '—'}</strong></div>
              <div><span>Guardian</span><strong>{selected.guardianPhone || '—'}</strong></div>
              <div><span>Fee paid</span><strong>{money(selected.feePaid)}</strong></div>
              <div><span>Fee total</span><strong>{money(selected.feeTotal)}</strong></div>
            </div>

            <div className="profile-actions">
              {has('reportcards') && (
                <button onClick={() => { setSelected(null); ctx.navigate('reportcards'); }}>
                  <span><Award size={20} /></span>Report card
                </button>
              )}
              {has('progress') && (
                <button onClick={() => { setSelected(null); ctx.navigate('progress'); }}>
                  <span><TrendingUp size={20} /></span>Progress
                </button>
              )}
              {has('attendance') && (
                <button onClick={() => { setSelected(null); ctx.navigate('attendance'); }}>
                  <span><CalendarCheck size={20} /></span>Attendance
                </button>
              )}
              {has('fees') && (
                <button onClick={() => { setSelected(null); ctx.navigate('fees'); }}>
                  <span><CreditCard size={20} /></span>Fees
                </button>
              )}
              {has('whatsapp') && (
                <button onClick={() => { setSelected(null); ctx.navigate('whatsapp'); }}>
                  <span><MessageSquare size={20} /></span>Message guardian
                </button>
              )}
              {has('observations') && (
                <button onClick={() => { setSelected(null); ctx.navigate('observations'); }}>
                  <span><Eye size={20} /></span>Observe
                </button>
              )}
            </div>

            <button className="btn btn-soft btn-full" onClick={() => { setSelected(null); ctx.navigate('learners'); }}>
              Back to roster
            </button>
          </div>
        )}
      </Sheet>

      <Sheet
        open={addOpen}
        title="Add a learner"
        subtitle="Enrol a learner into one of your classes"
        onClose={() => setAddOpen(false)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          const formEl = document.getElementById('add-learner-form') as HTMLFormElement | null;
          formEl?.requestSubmit();
        }}>Add learner</Button>}
      >
        <form id="add-learner-form" onSubmit={submit} className="form-stack">
          {error && <ErrorNote message={error} />}
          <Field label="Full name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Amina Wanjiku" required />
          </Field>
          <div className="field-row">
            <Field label="Class">
              <Select value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })} required>
                <option value="">Choose class…</option>
                {streams.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Gender">
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option>Female</option>
                <option>Male</option>
              </Select>
            </Field>
          </div>
          <Field label="Admission number">
            <Input value={form.admissionNo} onChange={(e) => setForm({ ...form, admissionNo: e.target.value })} placeholder="e.g. 7051" required />
          </Field>
          <Field label="NEMIS UPI" hint="Optional, from the NEMIS register.">
            <Input value={form.nemisUpi} onChange={(e) => setForm({ ...form, nemisUpi: e.target.value })} placeholder="NEM-…" />
          </Field>
          <Field label="KNEC assessment number" hint="Optional.">
            <Input value={form.knecNo} onChange={(e) => setForm({ ...form, knecNo: e.target.value })} placeholder="KNC-…" />
          </Field>
          <Field label="Guardian phone" hint="Used for WhatsApp updates.">
            <Input type="tel" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} placeholder="+2547…" />
          </Field>
        </form>
      </Sheet>
    </Page>
  );
}

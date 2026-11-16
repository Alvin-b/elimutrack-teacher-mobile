import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CreditCard, Plus, Receipt, Smartphone, Wallet } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { Payment } from '../lib/types';
import { money, shortDate } from '../lib/format';
import {
  Avatar, Badge, Button, Empty, ErrorNote, Field, Input, Page, Select,
  Sheet, SkeletonList,
} from '../components/ui';

export default function FeesScreen() {
  const ctx = useApp();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [learnerId, setLearnerId] = useState('');
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ payments: Payment[] }>('/api/payments');
      setPayments(res.payments || []);
    } catch (err) {
      setError(friendlyError(err, 'Could not load fee payments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const learner = ctx.visibleLearners.find((l) => l.id === learnerId) || ctx.visibleLearners[0];
  const outstanding = useMemo(
    () => ctx.visibleLearners.reduce((n, l) => n + l.feeBalance, 0),
    [ctx.visibleLearners],
  );
  const collected = useMemo(
    () => payments.reduce((n, p) => n + Number(p.amount || 0), 0),
    [payments],
  );

  const openForm = () => {
    setLearnerId(ctx.visibleLearners[0]?.id || '');
    setAmount('');
    setPhone('');
    setFormError('');
    setOpen(true);
  };

  const post = async (e: FormEvent) => {
    e.preventDefault();
    if (!learnerId) { setFormError('Choose a learner.'); return; }
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      setFormError('Enter a whole-shilling amount greater than zero.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const res = await api.post<{ reference: string; feeBalance: number }>('/api/payments', {
        learnerId, amount: value, phone,
      });
      await ctx.refreshLearners();
      await load();
      setOpen(false);
      ctx.toast(`Receipt ${res.reference} posted`);
    } catch (err) {
      setFormError(friendlyError(err, 'Could not post this payment.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page
      title="Fee payments"
      subtitle="Balances and M-PESA receipts"
      onBack={ctx.back}
      action={<button className="icon-btn filled" onClick={openForm} aria-label="Post a payment"><Plus size={20} /></button>}
    >
      <div className="fee-stats">
        <div className="fee-stat primary">
          <span><Wallet size={17} /> Outstanding</span>
          <strong>{money(outstanding)}</strong>
          <small>{ctx.visibleLearners.filter((l) => l.feeBalance > 0).length} learners with a balance</small>
        </div>
        <div className="fee-stat">
          <span><Receipt size={17} /> Collected</span>
          <strong>{money(collected)}</strong>
          <small>{payments.length} receipts logged</small>
        </div>
      </div>

      <Button full variant="soft" icon={<Smartphone size={17} />} onClick={openForm}>Post an M-PESA receipt</Button>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      <div className="section-head">
        <h2>Balances in this view</h2>
        <span className="muted-count">{ctx.visibleLearners.length}</span>
      </div>

      {ctx.visibleLearners.length === 0 ? (
        <Empty title="No learners in this view" hint="Choose a class to see balances." icon={<Wallet size={25} />} />
      ) : (
        <div className="balance-list">
          {ctx.visibleLearners.slice()
            .sort((a, b) => b.feeBalance - a.feeBalance)
            .slice(0, 15)
            .map((l) => (
              <div key={l.id} className="balance-row">
                <Avatar name={l.name} size="sm" />
                <span className="balance-main">
                  <strong>{l.name}</strong>
                  <small>{l.stream} · {l.admissionNo}</small>
                </span>
                <span className={`balance-amount ${l.feeBalance > 0 ? 'owing' : 'clear'}`}>
                  {l.feeBalance > 0 ? money(l.feeBalance) : 'Clear'}
                </span>
              </div>
            ))}
        </div>
      )}

      <div className="section-head">
        <h2>Recent receipts</h2>
        <Badge tone="neutral">{payments.length}</Badge>
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : payments.length === 0 ? (
        <Empty title="No receipts yet" hint="Payments you post will appear here with their reference." icon={<CreditCard size={25} />} />
      ) : (
        <div className="payment-list">
          {payments.map((payment) => (
            <article key={payment.id} className="payment-card">
              <span className="payment-icon"><Receipt size={18} /></span>
              <div className="payment-main">
                <div>
                  <strong>{payment.learnerName || 'Learner'}</strong>
                  <Badge tone="green">{payment.reference}</Badge>
                </div>
                <small>{payment.phone || 'No phone'} · {shortDate(payment.createdAt)}</small>
              </div>
              <strong className="payment-amount">{money(payment.amount)}</strong>
            </article>
          ))}
        </div>
      )}

      <Sheet
        open={open}
        title="Post M-PESA receipt"
        subtitle="Record a fee payment against a learner"
        onClose={() => setOpen(false)}
        footer={<Button type="submit" full loading={saving} onClick={() => {
          (document.getElementById('payment-form') as HTMLFormElement | null)?.requestSubmit();
        }}>Post receipt</Button>}
      >
        <form id="payment-form" onSubmit={post} className="form-stack">
          {formError && <ErrorNote message={formError} />}
          <Field label="Learner">
            <Select value={learnerId} onChange={(e) => setLearnerId(e.target.value)} required>
              <option value="">Choose a learner…</option>
              {ctx.visibleLearners.map((l) => (
                <option key={l.id} value={l.id}>{l.name} · {l.stream} · {money(l.feeBalance)} balance</option>
              ))}
            </Select>
          </Field>
          {learner && (
            <div className="payment-summary-line">
              <span>Current balance</span>
              <strong>{money(learner.feeBalance)}</strong>
            </div>
          )}
          <Field label="Amount received (KES)">
            <Input type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 15000" required />
          </Field>
          <Field label="Payer phone" hint="Optional. Recorded with the receipt.">
            <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+2547…" />
          </Field>
          <p className="form-note">No M-PESA gateway is connected: the receipt is recorded in the school ledger with a generated reference.</p>
        </form>
      </Sheet>
    </Page>
  );
}

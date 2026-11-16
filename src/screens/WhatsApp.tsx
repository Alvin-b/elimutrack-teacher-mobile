import { useEffect, useState, type FormEvent } from 'react';
import { Inbox, MessageSquare, Plus, Send, ShieldAlert, Smartphone } from 'lucide-react';
import { api, friendlyError } from '../lib/api';
import { useApp } from '../lib/context';
import type { MessageLog } from '../lib/types';
import { shortDate } from '../lib/format';
import {
  Badge, Button, Empty, ErrorNote, Field, Page, Select, Sheet, SkeletonList, Textarea,
} from '../components/ui';

const DEFAULT_MESSAGE = 'Dear Parent, your child’s continuous assessment progress is now available. Please contact the class teacher if you would like to discuss it.';

export default function WhatsAppScreen() {
  const ctx = useApp();
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [learnerId, setLearnerId] = useState('');
  const [text, setText] = useState(DEFAULT_MESSAGE);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<{ messages: MessageLog[]; configured: boolean }>('/api/whatsapp');
      setMessages(res.messages || []);
      setConfigured(res.configured);
    } catch (err) {
      setError(friendlyError(err, 'Could not load guardian messages.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const recipient = ctx.learners.find((l) => l.id === learnerId);

  const openForm = () => {
    setLearnerId(ctx.learners[0]?.id || '');
    setText(DEFAULT_MESSAGE);
    setFormError('');
    setOpen(true);
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!learnerId) { setFormError('Choose a learner’s guardian.'); return; }
    if (!text.trim()) { setFormError('Write a message first.'); return; }
    setSending(true);
    setFormError('');
    try {
      await api.post('/api/whatsapp', { learnerId, message: text.trim() });
      setOpen(false);
      await load();
      ctx.toast('Message sent to the guardian');
    } catch (err) {
      const message = friendlyError(err, 'Could not send this message.');
      if (message.toLowerCase().includes('configured')) setConfigured(false);
      setFormError(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Page
      title="Guardian messages"
      subtitle="Keep families close to the classroom"
      onBack={ctx.back}
      action={<button className="icon-btn filled" onClick={openForm} aria-label="Send a message"><Plus size={20} /></button>}
    >
      <div className={`wa-status ${configured ? 'ready' : 'setup'}`}>
        <span><Smartphone size={20} /></span>
        <div>
          <strong>{configured ? 'WhatsApp sender connected' : 'WhatsApp sender not connected'}</strong>
          <p>{configured ? 'Messages go through your school’s Evolution API instance.' : 'Your administrator needs to connect the school WhatsApp sender before messages can leave.'}</p>
        </div>
        <Badge tone={configured ? 'green' : 'amber'}>{configured ? 'Ready' : 'Setup'}</Badge>
      </div>

      <Button full icon={<Send size={17} />} onClick={openForm}>Compose a message</Button>

      {error && <ErrorNote message={error} onRetry={() => void load()} />}

      <div className="section-head">
        <h2>Outbox</h2>
        <Badge tone="neutral">{messages.length}</Badge>
      </div>

      {loading ? (
        <SkeletonList rows={5} />
      ) : messages.length === 0 ? (
        <Empty
          title="No messages yet"
          hint="Send a note about progress, attendance or a school event. Every attempt is logged here."
          icon={<MessageSquare size={26} />}
          action={<Button variant="soft" icon={<Send size={16} />} onClick={openForm}>Send a message</Button>}
        />
      ) : (
        <div className="message-list">
          {messages.map((message) => (
            <article key={message.id} className="message-card">
              <div className="message-head">
                <span className="message-icon"><MessageSquare size={17} /></span>
                <div>
                  <strong>{message.learnerName || 'Learner'}</strong>
                  <small>{message.phone} · {shortDate(message.createdAt)}</small>
                </div>
                <Badge tone={message.status === 'SENT' ? 'green' : message.status === 'FAILED' ? 'rose' : 'amber'}>
                  {message.status}
                </Badge>
              </div>
              <p>{message.message}</p>
              {message.status === 'FAILED' && message.error && (
                <span className="message-error"><ShieldAlert size={13} /> {message.error}</span>
              )}
            </article>
          ))}
        </div>
      )}

      <div className="info-note">
        <Inbox size={16} />
        <p>Only send messages you would be happy for a parent to read. Delivery attempts are auditable.</p>
      </div>

      <Sheet
        open={open}
        title="Message a guardian"
        subtitle="Message the phone number on the learner’s record"
        onClose={() => setOpen(false)}
        footer={<Button type="submit" full loading={sending} onClick={() => {
          (document.getElementById('wa-form') as HTMLFormElement | null)?.requestSubmit();
        }}>Send on WhatsApp</Button>}
      >
        <form id="wa-form" onSubmit={send} className="form-stack">
          {formError && <ErrorNote message={formError} />}
          <Field label="Learner’s guardian">
            <Select value={learnerId} onChange={(e) => setLearnerId(e.target.value)}>
              <option value="">Choose a learner…</option>
              {ctx.learners.map((l) => (
                <option key={l.id} value={l.id}>{l.name} · {l.guardianPhone || 'no phone on file'}</option>
              ))}
            </Select>
          </Field>
          {recipient && (
            <div className="payment-summary-line">
              <span>Recipient number</span>
              <strong>{recipient.guardianPhone || 'Not on file'}</strong>
            </div>
          )}
          <Field label="Message" hint={`${text.length} characters`}>
            <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} required />
          </Field>
        </form>
      </Sheet>
    </Page>
  );
}

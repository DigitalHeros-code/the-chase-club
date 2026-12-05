'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Save, Trash2 } from 'lucide-react';
import { DEFAULT_CONDUCT, DEFAULT_PHOTO_RULE, EMPTY_SITE } from '../lib/siteFacts';

// Control → Site facts: the things only Club Admin knows, which the public
// site shows once they are filled in (founder story, member quotes, hunt
// prize, contact details, ground rules). Blank fields stay hidden on the
// site; nothing is made up in their place.
const EMPTY_QUOTE = { quote: '', name: '', label: '', consent: false };

export default function SiteFactsAdmin({ token, onSaved }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch('/api/settings', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const site = { ...EMPTY_SITE, ...(data.settings?.site || {}) };
        setForm({
          ...site,
          conduct: (site.conduct?.length ? site.conduct : DEFAULT_CONDUCT).join('\n'),
          photoRule: site.photoRule || DEFAULT_PHOTO_RULE,
          testimonials: site.testimonials?.length ? site.testimonials : [{ ...EMPTY_QUOTE }]
        });
      })
      .catch(() => setError('Could not load the site facts.'));
  }, [token]);

  if (!form) {
    return (
      <section className="admin-card neu-card" id="site-facts">
        <div className="card-title-row"><div className="badge-ink"><BookOpen size={17} /></div><h2>Site facts</h2></div>
        <p className="card-hint">{error || 'Loading…'}</p>
      </section>
    );
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setQuote = (i, key, value) => setForm({
    ...form,
    testimonials: form.testimonials.map((t, j) => (j === i ? { ...t, [key]: value } : t))
  });

  const save = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ site: { ...form, conduct: form.conduct.split('\n') } })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not save.');
      const saved = data.settings.site;
      setForm({
        ...saved,
        conduct: (saved.conduct?.length ? saved.conduct : DEFAULT_CONDUCT).join('\n'),
        photoRule: saved.photoRule || DEFAULT_PHOTO_RULE,
        testimonials: saved.testimonials.length ? saved.testimonials : [{ ...EMPTY_QUOTE }]
      });
      onSaved?.('Site facts saved. The website shows them within a minute.');
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  };

  const droppedQuotes = form.testimonials.filter((t) => (t.quote || t.name) && !(t.quote && t.name && t.consent)).length;

  return (
    <section className="admin-card neu-card" id="site-facts">
      <div className="card-title-row">
        <div className="badge-ink"><BookOpen size={17} /></div>
        <h2>Site facts</h2>
      </div>
      <p className="card-hint">
        Real facts only: the website shows each one as soon as it is filled in and hides it while it is blank. Club numbers (runs held, runners,
        women, repeat runners) are counted automatically from runs, approvals and each run&apos;s &ldquo;How many came&rdquo;.
      </p>
      <form onSubmit={save}>
        <div className="form-grid-2">
          <div className="form-group span-all">
            <label htmlFor="sf-story">Why the club started (4–5 lines, in the founder&apos;s words)</label>
            <textarea id="sf-story" className="input-field" rows={5} value={form.founderStory} onChange={set('founderStory')} placeholder="One real moment: the morning it started, who was there, what happened. Then one line on where the club is going." style={{ resize: 'vertical' }} />
          </div>
          <div className="form-group">
            <label htmlFor="sf-founder">Founder name</label>
            <input id="sf-founder" type="text" className="input-field" value={form.founderName} onChange={set('founderName')} />
          </div>
          <div className="form-group">
            <label htmlFor="sf-area">Area you run in</label>
            <input id="sf-area" type="text" className="input-field" placeholder="Nehru Park, Chanakyapuri" value={form.area} onChange={set('area')} />
          </div>
          <div className="form-group">
            <label htmlFor="sf-wa">WhatsApp Business number</label>
            <input id="sf-wa" type="tel" inputMode="numeric" className="input-field" placeholder="98765 43210" value={form.whatsappNumber} onChange={set('whatsappNumber')} />
          </div>
          <div className="form-group">
            <label htmlFor="sf-email">Club email</label>
            <input id="sf-email" type="email" className="input-field" placeholder="hello@thechaseclub.in" value={form.email} onChange={set('email')} />
          </div>
          <div className="form-group">
            <label htmlFor="sf-prize">Treasure hunt prize</label>
            <input id="sf-prize" type="text" className="input-field" placeholder="₹5,000" value={form.huntPrize} onChange={set('huntPrize')} />
          </div>
          <div className="form-group">
            <label htmlFor="sf-entry">Treasure hunt entry price</label>
            <input id="sf-entry" type="text" className="input-field" placeholder="₹199 per person" value={form.huntEntry} onChange={set('huntEntry')} />
          </div>

          <div className="form-group span-all">
            <label htmlFor="sf-conduct">Ground rules (one per line, the ones you actually enforce)</label>
            <textarea id="sf-conduct" className="input-field" rows={6} value={form.conduct} onChange={set('conduct')} style={{ resize: 'vertical' }} />
          </div>
          <div className="form-group span-all">
            <label htmlFor="sf-photo">Photo rule</label>
            <textarea id="sf-photo" className="input-field" rows={3} value={form.photoRule} onChange={set('photoRule')} style={{ resize: 'vertical' }} />
          </div>

          <div className="form-group span-all">
            <span className="group-label">Member quotes (only with the member&apos;s OK)</span>
            {form.testimonials.map((t, i) => (
              <div key={i} className="sf-quote">
                <textarea className="input-field" rows={2} placeholder="Their exact words, e.g. from a WhatsApp message" value={t.quote} onChange={(e) => setQuote(i, 'quote', e.target.value)} style={{ resize: 'vertical' }} />
                <div className="form-grid-2">
                  <input type="text" className="input-field" placeholder="Name" value={t.name} onChange={(e) => setQuote(i, 'name', e.target.value)} />
                  <input type="text" className="input-field" placeholder="e.g. First-timer, came solo" value={t.label} onChange={(e) => setQuote(i, 'label', e.target.value)} />
                </div>
                <div className="sf-quote-foot">
                  <label className="sf-check">
                    <input type="checkbox" checked={t.consent} onChange={(e) => setQuote(i, 'consent', e.target.checked)} />
                    <span>They agreed to be quoted with their name</span>
                  </label>
                  <button type="button" className="btn btn-secondary btn-sm btn-danger-soft" onClick={() => setForm({ ...form, testimonials: form.testimonials.filter((_, j) => j !== i) })}>
                    <Trash2 size={14} /><span>Remove</span>
                  </button>
                </div>
              </div>
            ))}
            {form.testimonials.length < 6 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ ...form, testimonials: [...form.testimonials, { ...EMPTY_QUOTE }] })}>
                <Plus size={14} /><span>Add a quote</span>
              </button>
            )}
            {droppedQuotes > 0 && <p className="card-hint" style={{ marginTop: 8 }}>A quote needs the words, a name and the tick before it is saved.</p>}
          </div>
        </div>
        {error && <p className="ticket-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}><Save size={14} /><span>{saving ? 'Saving…' : 'Save Site Facts'}</span></button>
        </div>
      </form>
    </section>
  );
}

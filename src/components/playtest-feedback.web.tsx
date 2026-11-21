import { useRef, useState } from 'react';
import { Link } from 'expo-router';
import { AnalyticsChoice } from './analytics-choice';
import { isPlaytest, sendPlaytestFeedback, useAnalyticsPreference } from '../data/analytics';
import { playtestFeedbackAreas, playtestFeedbackMoods, type PlaytestFeedback as FeedbackSubmission } from '../domain/playtest';
import { useTheme } from './ui';

export default function PlaytestFeedback() {
  const { status } = useAnalyticsPreference();
  const { colors } = useTheme();
  const [area, setArea] = useState<FeedbackSubmission['area']>('onboarding');
  const [mood, setMood] = useState<FeedbackSubmission['mood']>('mixed');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  // Keep the submitted payload stable if a response is lost and the user retries.
  const pending = useRef<Omit<FeedbackSubmission, 'version'> | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    pending.current ??= { id: crypto.randomUUID(), area, mood, message: message.trim() };
    setBusy(true);
    setError('');
    try { await sendPlaytestFeedback(pending.current); setSent(true); pending.current = null; }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save. Please retry.'); }
    finally { setBusy(false); }
  }

  return <main className="playtest-feedback-page" style={{
    background: colors.background, color: colors.text, '--feedback-accent': colors.accent,
    '--feedback-surface': colors.glass, '--feedback-border': colors.divider,
  } as React.CSSProperties}>
    <style>{`
      .playtest-feedback-page{box-sizing:border-box;overflow:auto;flex:1;padding:32px 24px 72px;font:16px/1.55 system-ui,sans-serif}
      .playtest-feedback-page>div{max-width:560px;margin:0 auto}
      .playtest-feedback-page h1{font-size:38px;line-height:1.1;letter-spacing:-1px;margin:30px 0 16px}
      .playtest-feedback-page a{color:inherit;text-underline-offset:4px}
      .playtest-feedback-page label{display:block;font-weight:650;margin:24px 0 8px}
      .playtest-feedback-page select,.playtest-feedback-page textarea{box-sizing:border-box;width:100%;border:1px solid var(--feedback-border);
        border-radius:10px;background:var(--feedback-surface);color:inherit;font:inherit;padding:12px;min-height:48px}
      .playtest-feedback-page option{color:#101a2d;background:#fffbf3}
      .playtest-feedback-page textarea{min-height:160px;resize:vertical}
      .playtest-feedback-page button[type=submit]{display:block;width:100%;margin:24px 0 12px;padding:14px 20px;background:var(--feedback-accent);
        color:var(--feedback-button-text);font:650 16px system-ui,sans-serif;border:0;border-radius:12px;cursor:pointer}
      .playtest-feedback-page :focus-visible{outline:3px solid var(--feedback-accent);outline-offset:3px}
      .playtest-feedback-page button:disabled{opacity:.55;cursor:default}
      .playtest-feedback-page small{display:block;margin-top:8px}
    `}</style>
    <div style={{ '--feedback-button-text': colors.background } as React.CSSProperties}>
      <Link href="/">Back to Habit Cash</Link>
      <h1>Playtest feedback</h1>
      {!isPlaytest ? <p>Open this page from your playtest invitation.</p> : sent ? <div role="status">
        <h2>Thanks, your feedback is saved.</h2>
        <p>It will help me decide what to improve next.</p>
        <Link href="/">Continue your playtest</Link>
      </div> : <>
        <p>Hi, I’m Luc. Tell me what helped, confused you, or made you stop. You can send feedback at any point.</p>
        {status !== 'on' ? <>
          <p>The form uses the playtest’s optional sharing choice to link your feedback to your invite source and tested version.</p>
          <AnalyticsChoice />
        </> : <form onSubmit={event => { void submit(event); }} onChange={() => { pending.current = null; }}>
          <label htmlFor="feedback-area">Which part did you try?</label>
          <select id="feedback-area" value={area} disabled={busy} onChange={event => setArea(event.target.value as FeedbackSubmission['area'])}>
            {Object.entries(playtestFeedbackAreas).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label htmlFor="feedback-mood">How did it feel?</label>
          <select id="feedback-mood" value={mood} disabled={busy} onChange={event => setMood(event.target.value as FeedbackSubmission['mood'])}>
            {Object.entries(playtestFeedbackMoods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label htmlFor="feedback-message">What happened, and what would you change?</label>
          <textarea id="feedback-message" value={message} required minLength={10} maxLength={2000} disabled={busy}
            aria-describedby="feedback-help" onChange={event => setMessage(event.target.value)} />
          <small id="feedback-help">10–2000 characters. Please leave out names, passwords, private habit details and photos.</small>
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={busy || message.trim().length < 10}>{busy ? 'Saving…' : 'Send feedback'}</button>
          <small>Visible to the playtest owner. To stop sharing and remove your feedback and analytics, open Safety and privacy from Account.</small>
        </form>}
      </>}
    </div>
  </main>;
}

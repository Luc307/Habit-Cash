import { useEffect, useRef, useState } from 'react';
import { isPlaytest, playtestSurvey, rememberPlaytestSource, setAnalyticsConsent, useAnalyticsPreference } from '../data/analytics';
import { playtestQuestionKeys, playtestQuestions, playtestThoughtsLimit } from '../domain/playtest';
import { usePathname } from 'expo-router';
import { Button, Screen } from './ui';

export function Playtest() {
  const pathname = usePathname();
  return isPlaytest && pathname !== '/playtest-feedback' && pathname !== '/playtest-preview' ? <PlaytestExperience /> : null;
}

export function PlaytestPreview() {
  return isPlaytest ? <PlaytestExperience preview /> : null;
}

function PlaytestExperience({ preview = false }: { preview?: boolean } = {}) {
  const { status } = useAnalyticsPreference();
  const dialog = useRef<HTMLDialogElement>(null);
  const [due, setDue] = useState(false);
  const [surveyClosed, setSurveyClosed] = useState(false);
  const [surveyStep, setSurveyStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [thoughts, setThoughts] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [thanks, setThanks] = useState(false);
  const enrollment = !preview && status === 'ask';
  const show = (preview && !surveyClosed) || enrollment || (status === 'on' && due && !surveyClosed) || thanks;

  useEffect(() => { if (!preview) rememberPlaytestSource(); }, [preview]);
  useEffect(() => {
    if (preview || status !== 'on') return;
    let active = true;
    async function refresh() {
      try {
        const result = await playtestSurvey();
        if (active && result) setDue(!result.answered && Date.now() >= result.dueAt);
      } catch { /* Retry on focus or while the page is open. */ }
    }
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 60_000);
    window.addEventListener('focus', refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [preview, status]);
  useEffect(() => {
    const element = dialog.current;
    if (show && element && !element.open) element.showModal();
    if (!show && element?.open) element.close();
  }, [show]);

  async function enroll(share: boolean) {
    setBusy(true);
    setError(false);
    setError(!await setAnalyticsConsent(share));
    setBusy(false);
  }

  function answer(value: string) {
    setAnswers({ ...answers, [playtestQuestionKeys[surveyStep - 1]]: value });
    setSurveyStep(surveyStep + 1);
  }

  async function submitSurvey() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try { if (!preview) await playtestSurvey({ ...answers, thoughts: thoughts.trim() }); setDue(false); setThanks(true); }
    catch { setError(true); }
    finally { setBusy(false); }
  }

  const totalSteps = playtestQuestionKeys.length + 1;
  const isThoughtsStep = surveyStep === totalSteps;
  const question = playtestQuestions[playtestQuestionKeys[surveyStep - 1]];
  const title = isThoughtsStep ? 'Any other thoughts?' : question?.prompt ?? 'The closing bell';
  return <>
    {preview && <Screen title="Playtest preview" back><Button onPress={() => {
      setSurveyClosed(false); setSurveyStep(0); setAnswers({}); setThoughts(''); setThanks(false);
    }}>Preview day-14 survey</Button></Screen>}
    <style>{`
      .habit-playtest { width:min(32rem,calc(100% - 3rem));max-height:90dvh;border:1px solid #446653;border-radius:1.15rem;
        background:#14251e;color:#effaf2;padding:clamp(1rem,5vw,2rem);font:1rem/1.5 system-ui,sans-serif;box-sizing:border-box }
      .habit-playtest::backdrop { background:#07110ddd }
      .habit-playtest h1 { line-height:1.1;margin:0 0 1.1rem;font-size:clamp(1.5rem,5vw,2.2rem) }
      .habit-playtest button,.habit-playtest-survey { display:block;width:100%;text-align:left;background:#b8f5c8;color:#152a20;
        border:0;border-radius:.6rem;margin:.55rem 0;padding:.7rem .9rem;min-height:44px;font:inherit;font-weight:650;cursor:pointer }
      .habit-playtest textarea { display:block;width:100%;min-height:8rem;box-sizing:border-box;resize:vertical;
        background:#1d3329;color:inherit;border:1px solid #789283;border-radius:.6rem;padding:.7rem .9rem;margin:.55rem 0 1rem;font:inherit }
      .habit-playtest textarea:focus-visible { outline:3px solid #ffd88a;outline-offset:2px }
      .habit-playtest button.secondary { background:#274439;color:#effaf2 }
      .habit-playtest button:focus-visible,.habit-playtest-survey:focus-visible { outline:3px solid #ffd88a;outline-offset:2px }
      .habit-playtest-survey { position:fixed;z-index:10;bottom:calc(6rem + env(safe-area-inset-bottom));right:1rem;width:auto;font:600 1rem system-ui }
      @media(prefers-reduced-motion:no-preference){ .habit-playtest[open] { animation:habit-playtest-in .35s ease-out }
        @keyframes habit-playtest-in { from { opacity:0;transform:translateY(12px) } } }
    `}</style>
    {status === 'on' && due && surveyClosed && <button className="habit-playtest-survey" onClick={() => setSurveyClosed(false)}>Day 14 survey</button>}
    <dialog ref={dialog} className="habit-playtest" aria-labelledby="playtest-title" onCancel={event => {
      event.preventDefault();
      if (busy) return;
      if (enrollment) void enroll(false);
      else { setSurveyClosed(true); setThanks(false); }
    }}>
      {enrollment ? <>
        <h1 id="playtest-title">The Habit Cash Playtest</h1>
        <p>Pick one habit. Try it for 14 days. See how your actions move your personal stock.</p>
        <p>Adults 18+ can share playtest activity, including this invite’s source, steps reached, failed actions and optional survey answers. Habit names, account details and photos are excluded from these measurements.</p>
        <p>Share optional written feedback at any time. To change your choice and remove analytics, feedback and survey answers, open Safety and privacy from Account.</p>
        <button disabled={busy} onClick={() => void enroll(true)}>I’m 18+ and agree to share</button>
        <button className="secondary" disabled={busy} onClick={() => void enroll(false)}>Continue without sharing</button>
      </> : thanks ? <>
        <h1 id="playtest-title">Thanks for playing.</h1>
        <p>{preview ? 'Preview complete. No answers were sent.' : 'Your answers will help shape the next build.'}</p>
        <button onClick={() => { if (preview) setSurveyClosed(true); setThanks(false); }}>Close</button>
      </> : <>
        <h1 id="playtest-title" aria-live="polite">{title}</h1>
        {isThoughtsStep ? <>
          <p>{surveyStep} of {totalSteps}</p>
          <label htmlFor="playtest-thoughts">Anything you liked, found confusing, or want to share? (Optional)</label>
          <textarea id="playtest-thoughts" value={thoughts} maxLength={playtestThoughtsLimit}
            disabled={busy} onChange={event => setThoughts(event.target.value)} />
          <button disabled={busy} onClick={() => void submitSurvey()}>{busy ? 'Sending…' : 'Submit feedback'}</button>
        </> : question ? <>
          <p>{surveyStep} of {totalSteps}</p>
          {Object.entries(question.answers).map(([value, label]) =>
            <button key={value} disabled={busy} onClick={() => answer(value)}>{label}</button>)}
        </> : <>
          <p>Fourteen days ago, your playtest began. Take a moment to look back at what made it into your routine.</p>
          <button onClick={() => setSurveyStep(1)}>Start survey</button>
        </>}
        <button className="secondary" disabled={busy} onClick={() => setSurveyClosed(true)}>Later</button>
      </>}
      {error && <p role="alert">Couldn’t save. Check your connection and try again.</p>}
    </dialog>
  </>;
}

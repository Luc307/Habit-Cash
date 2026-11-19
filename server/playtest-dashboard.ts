import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { simulatedName, simulatedRankedMovements } from './playtest-opponents';
import type { createAnalytics } from './analytics';
import { playtestQuestions, playtestFeedbackAreas, playtestFeedbackMoods } from '../src/domain/playtest';

const digest = (value: string) => createHash('sha256').update(value).digest();
const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

function table(headers: string[], rows: unknown[][]) {
  if (!rows.length) return '<p>No data yet.</p>';
  return `<div class="scroll"><table><thead><tr>${headers.map(header => `<th scope="col">${escape(header)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function showPlaytestDashboard(
  request: IncomingMessage, response: ServerResponse, analytics: ReturnType<typeof createAnalytics>, credentialDigest: string,
) {
  const credentials = /^Basic ([A-Za-z0-9+/=]+)$/.exec(request.headers.authorization ?? '')?.[1];
  if (!credentials || !timingSafeEqual(digest(Buffer.from(credentials, 'base64').toString()), Buffer.from(credentialDigest, 'hex'))) {
    response.setHeader('WWW-Authenticate', 'Basic realm="Habit Cash Playtest", charset="UTF-8"');
    response.writeHead(401).end(JSON.stringify({ error: 'Playtest owner sign-in required.' }));
    return;
  }
  const parameters = new URL(request.url ?? '/', 'http://localhost').searchParams;
  const matureOnly = parameters.get('cohort') === 'complete';
  const refresh = parameters.get('refresh') !== 'off';
  const sampleDay = 86_400_000;
  const botPreview = [0, 1].flatMap(index => {
    const user = `simulation:preview:${index}`;
    return simulatedRankedMovements(user, 0, sampleDay, sampleDay).map(event => [
      simulatedName(user), new Date(event.at).toISOString().slice(11, 16), '+' + event.amount,
    ]);
  });
  const { cohorts, steps, lastSteps, survey, surveyThoughts, feedback, releases } = analytics.playtestReport(matureOnly);
  const percent = (count: unknown, total: unknown) => `${count} (${Math.round(Number(count) / Number(total) * 100)}%)`;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  response.setHeader('X-Robots-Tag', 'noindex, nofollow');
  response.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    ${refresh ? '<meta http-equiv="refresh" content="60">' : ''}
    <title>Habit Cash Playtest</title><style>
    body{font:1rem/1.5 system-ui,sans-serif;background:#101a2d;color:#f8f0e1;max-width:74rem;margin:auto;padding:2rem 1rem}
    h1{font-size:2.4rem;letter-spacing:-.04em;margin-bottom:0} h2{margin-top:2.2rem}
    .scroll{overflow-x:auto;border:1px solid #415576;border-radius:.75rem}
    table{border-collapse:collapse;width:100%;background:#182741} th,td{text-align:left;padding:.7rem .85rem;border-bottom:1px solid #415576}
    td{max-width:34rem;overflow-wrap:anywhere;white-space:pre-wrap}th{color:#88acff}a{color:#88acff}
    .funnel{display:grid;gap:.85rem;max-width:40rem;padding:0;list-style:none}
    .funnel li{display:grid;grid-template-columns:minmax(9rem,1fr) auto;gap:.25rem 1rem}
    meter{grid-column:1/-1;width:100%;height:1rem;accent-color:#88acff}
    article{border-top:1px solid #415576;padding:1rem 0}article p{white-space:pre-wrap;overflow-wrap:anywhere}
    </style></head><body><main><h1>Habit Cash Playtest</h1>
    <p><a href="/playtest-preview">Preview the day-14 survey</a> · <a href="?preview=bots&amp;refresh=off#bot-preview">Preview simulated opponents</a></p>
    <p>Updated ${new Date().toISOString()} · <a href="">Refresh data</a> ·
      <a href="?cohort=${matureOnly ? 'complete' : 'all'}&amp;refresh=${refresh ? 'off' : 'on'}">${refresh ? 'Pause automatic refresh' : 'Refresh every minute'}</a></p>
    <nav aria-label="Cohorts"><a href="?cohort=all&amp;refresh=${refresh ? 'on' : 'off'}" ${matureOnly ? '' : 'aria-current="page"'}>All enrollments</a>
    · <a href="?cohort=complete&amp;refresh=${refresh ? 'on' : 'off'}" ${matureOnly ? 'aria-current="page"' : ''}>Completed 14-day windows</a></nav>
    <h2>Participation</h2>
    <ul class="funnel">${['enrolled','intro','objectives','check_ins','week_two'].map((key, index) => {
      const total = cohorts.reduce((sum, cohort) => sum + Number(cohort.enrolled), 0);
      const count = cohorts.reduce((sum, cohort) => sum + Number(cohort[key]), 0);
      const label = ['Enrolled','Finished introduction','Created a habit or task','Saved a check-in','Active in week two'][index];
      return `<li><span>${label}</span><strong>${count} / ${total}</strong><meter aria-label="${label}" value="${count}" max="${total || 1}"></meter></li>`;
    }).join('')}</ul>
    <h2>First 14 days by source</h2>
    <p>Counts use opt-in browser installations. Recent cohorts are still in progress. Return means recorded activity after 24 hours. Week two starts after seven days.</p>
    ${table(['Source', 'Enrolled', 'Reached day 14', 'Intro completed', 'Habit or task created', 'First check-in', 'Returned', 'Week two', 'Surveys'],
      cohorts.map(c => [c.source, c.enrolled, c.matured, percent(c.intro, c.enrolled), percent(c.objectives, c.enrolled), percent(c.check_ins, c.enrolled), percent(c.returned, c.enrolled), percent(c.week_two, c.enrolled), c.surveys]))}
    <h2>Steps reached</h2><p>A drop between steps can point to friction. Survey responses describe reported reasons.</p>
    ${table(['Source', 'Step', 'Installations'], steps.map(s => [s.source, String(s.name).replaceAll('_', ' '), s.people]))}
    <h2>Last recorded step</h2><p>Each installation appears once. This is the last tracked action in its test window.</p>
    ${table(['Source', 'Step', 'Installations'], lastSteps.map(s => [s.source, String(s.step).replaceAll('_', ' '), s.people]))}
    <h2>Day 14 responses</h2>
    ${table(['Source', 'Question', 'Answer', 'Responses'], survey.map(s => {
      const question = playtestQuestions[s.question];
      return [s.source, question.prompt, (question.answers as Record<string, string>)[String(s.answer)], s.people];
    }))}
    <h3>General thoughts</h3>
    ${table(['Source', 'Submitted', 'Thoughts'], surveyThoughts.map(item => [
      item.source, new Date(Number(item.submitted_at)).toISOString(), item.thoughts,
    ]))}
    <h2>Tested versions</h2><p>Activity and error counts include all recorded days for the selected participants. Updates can change the experience during a test.</p>
    ${table(['Version', 'Installations', 'Events', 'Errors', 'Last activity'], releases.map(release => [
      release.version, release.people, release.events, release.errors, new Date(Number(release.last_seen)).toISOString(),
    ]))}
    <h2>Written feedback</h2><p>The latest 100 submissions. Text is private to this dashboard.</p>
    ${feedback.length ? feedback.map(item => `<article>
      <h3>${escape(playtestFeedbackAreas[item.area as keyof typeof playtestFeedbackAreas])}
        · ${escape(playtestFeedbackMoods[item.mood as keyof typeof playtestFeedbackMoods])}</h3>
      <small>${escape(item.source)} · ${escape(item.version)} · ${new Date(Number(item.submitted_at)).toISOString()}</small>
      <p>${escape(item.message)}</p></article>`).join('') : '<p>No feedback yet.</p>'}
    <details id="bot-preview"${parameters.get('preview') === 'bots' ? ' open' : ''}>
      <summary>Simulated opponent preview</summary>
      <p>Example Competitive round. An empty ranked queue adds opponents after about 23–27 minutes. Solo Community lobbies get a simulated player after about 22–27 minutes.</p>
      ${table(['Opponent', 'Time since start', 'Points'], botPreview)}
    </details>
    </main></body></html>`);
}

import { writeFileSync } from 'node:fs';
import { automaticLossPercent } from '../src/domain/auto-loss.ts';

// Node.js 24 reads this shared TypeScript formula without a build or dependency.
const x = rewards => 90 + rewards / 60 * 800;
const y = percent => 450 - percent * 3;
const path = calculate => Array.from({ length: 121 }, (_, i) => {
  const rewards = i / 2;
  return `${i ? 'L' : 'M'}${x(rewards).toFixed(2)} ${y(calculate(rewards)).toFixed(2)}`;
}).join(' ');
const loss = automaticLossPercent(60).toFixed(2);
const net = (60 - automaticLossPercent(60)).toFixed(2);
const full = (160 - automaticLossPercent(60)).toFixed(2);
const half = (130 - automaticLossPercent(60)).toFixed(2);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="760" viewBox="0 0 960 760" role="img" aria-labelledby="title description">
  <title id="title">How daily automatic loss works</title>
  <desc id="description">Balanced square-root loss keeps a 5 percent minimum and charges 75 percent of additional loss above it. Completing a larger reward plan gives more net growth with diminishing increases. At a 60 percent plan, automatic loss is ${loss} percent and full completion nets ${net} percent. Starting at 100 dollars ends at ${full} dollars with full completion, or ${half} dollars with half the reward plan completed. The chart excludes rank boosts, Quit and competition effects.</desc>
  <rect width="960" height="760" fill="#eff6ff"/>
  <g font-family="Arial, Helvetica, sans-serif" fill="#172b40">
    <text x="48" y="57" font-size="30" font-weight="700">How automatic loss works</text>
    <text x="48" y="88" font-size="16" fill="#495e7b">Your daily plan sets the loss. Completed objectives earn rewards.</text>
    <rect x="48" y="111" width="864" height="86" rx="8" fill="#e8eff8"/>
    <text x="68" y="138" font-size="15">R = scheduled habits and due, overdue or undated tasks, as a % of starting stock</text>
    <text x="68" y="174" font-size="20" font-weight="700">Loss % = 5 + 0.75 × max(0, R − 15 × √(R / 20) − 5)</text>
    <g font-size="14">
      <path d="M48 225H78" stroke="#2563eb" stroke-width="3" stroke-dasharray="6 5"/>
      <text x="87" y="230">Rewards if all complete</text>
      <path d="M349 225H379" stroke="#b4233a" stroke-width="3"/>
      <text x="388" y="230">Automatic loss</text>
      <path d="M610 225H640" stroke="#6212ce" stroke-width="4"/>
      <text x="649" y="230">Net if all complete</text>
    </g>
    <text x="90" y="258" font-size="13" fill="#475569">Stock change (% of the day's starting stock)</text>
    <g stroke="#dce3ed" stroke-width="1">
      ${[-40, -20, 0, 20, 40, 60].map(percent => `<path d="M90 ${y(percent)}H890"/>`).join('\n      ')}
      ${[0, 10, 20, 30, 40, 50, 60].map(rewards => `<path d="M${x(rewards).toFixed(2)} 270V570"/>`).join('\n      ')}
    </g>
    <path d="M90 270V570H890 M90 450H890" fill="none" stroke="#64748b" stroke-width="1.2"/>
    <g font-size="13" fill="#475569" text-anchor="end">
      ${[-40, -20, 0, 20, 40, 60].map(percent => `<text x="76" y="${y(percent) + 5}">${percent > 0 ? '+' : percent < 0 ? '−' : ''}${Math.abs(percent)}%</text>`).join('\n      ')}
    </g>
    <g font-size="13" fill="#475569" text-anchor="middle">
      ${[0, 10, 20, 30, 40, 50, 60].map(rewards => `<text x="${x(rewards).toFixed(2)}" y="593">${rewards}%</text>`).join('\n      ')}
      <text x="490" y="620" font-size="15">Available task + habit rewards in the daily plan</text>
    </g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${path(rewards => rewards)}" stroke="#2563eb" stroke-width="3" stroke-dasharray="6 5"/>
      <path d="${path(rewards => -automaticLossPercent(rewards))}" stroke="#b4233a" stroke-width="3"/>
      <path d="${path(rewards => rewards - automaticLossPercent(rewards))}" stroke="#6212ce" stroke-width="4"/>
    </g>
    <text x="665" y="341" font-size="15" fill="#6212ce" font-weight="700">60% plan: +${net}% net</text>
    <text x="111" y="491" font-size="14" fill="#b4233a">Minimum daily loss: 5%</text>
    <path d="M48 646H912" stroke="#dce3ed"/>
    <text x="48" y="678" font-size="21" font-weight="700">60% plan: $100 + $60 rewards − $${loss} loss = $${full}</text>
    <text x="48" y="705" font-size="15" fill="#475569">Half completed: $100 + $30 rewards − $${loss} loss = $${half}.</text>
    <text x="48" y="733" font-size="13" fill="#475569">Fixed plan; run stays active. Rank boosts, Quit effects and competition effects are separate.</text>
  </g>
</svg>
`;
writeFileSync(new URL('../assets/auto-loss.svg', import.meta.url), svg);
console.log('Updated assets/auto-loss.svg from the application formula.');

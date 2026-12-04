import { Complexity, LLMConfig } from './types';

export interface Msg { role: 'system' | 'user'; content: string }

export async function callLive(cfg: LLMConfig, msgs: Msg[]): Promise<string> {
  const sys = msgs.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
  const rest = msgs.filter(m => m.role !== 'system');
  if (cfg.provider === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: cfg.model, max_tokens: 1500, system: sys, messages: rest }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
    return (j.content || []).map((c: any) => c.text || '').join('');
  }
  const r = await fetch(cfg.baseUrl.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({ model: cfg.model, messages: msgs, temperature: 0.6 }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
  return j.choices?.[0]?.message?.content ?? '';
}

export function parseJSON<T>(s: string): T | null {
  try {
    const m = s.replace(/```json|```/g, '').match(/[\[{][\s\S]*[\]}]/);
    return m ? JSON.parse(m[0]) : null;
  } catch { return null; }
}

// ---------- Demo mode: realistic simulated responses ----------
const topic = (goal: string) => goal.replace(/^(please\s+)?(build|create|launch|make|write|design|develop|plan)\s+(a|an|the)?\s*/i, '').replace(/[.!?]+$/, '').trim() || goal;

export interface PlanTask { title: string; description: string; role: string; complexity: Complexity; say: string }

export function mockPlan(goal: string, roles: string[]): PlanTask[] {
  const t = topic(goal);
  const has = (r: string) => roles.some(x => x.toLowerCase() === r.toLowerCase());
  const out: PlanTask[] = [];
  if (has('Researcher')) out.push({ title: `Market and competitor research: ${t}`, description: `Survey the landscape for "${t}": audience, 3 competitors, opportunities and risks.`, role: 'Researcher', complexity: 'standard', say: `Start with the landscape for ${t}. I want audience, three competitors and the biggest risk.` });
  if (has('Analyst')) out.push({ title: `Success metrics and budget model`, description: `Define KPIs, a simple cost and impact estimate for "${t}".`, role: 'Analyst', complexity: 'standard', say: `Build me a KPI set and a rough cost model so we know what good looks like.` });
  if (has('Developer')) out.push({ title: `Prototype implementation`, description: `Produce a working prototype outline with code for the core of "${t}".`, role: 'Developer', complexity: 'advanced', say: `You own the prototype. Ship the core flow as code, keep it small and runnable.` });
  if (has('Copywriter')) out.push({ title: `Launch messaging and copy`, description: `Write the headline, tagline, short pitch and a launch post for "${t}".`, role: 'Copywriter', complexity: 'basic', say: `I need a headline, a tagline and a launch post. Keep the tone warm and clear.` });
  if (/design|brand|logo|ui|ux|visual/i.test(goal)) out.push({ title: `Visual identity brief`, description: `Create a visual identity and layout brief for "${t}".`, role: 'Designer', complexity: 'standard', say: `Define the look: palette, type and a layout brief the team can follow.` });
  for (const r of roles) if (!['Researcher', 'Analyst', 'Developer', 'Copywriter', 'Designer', 'CEO'].includes(r)) out.push({ title: `${r} contribution`, description: `Deliver the ${r} part of "${t}" with a clear written output.`, role: r, complexity: 'standard', say: `Take the ${r} workstream for ${t} and report back with something concrete.` });
  return out;
}

export function mockWork(role: string, title: string, goal: string, level: number, feedback?: string): string {
  const t = topic(goal); const L = ['Junior', 'Mid', 'Senior'][level];
  const fb = feedback ? `> Revision note addressed: ${feedback}\n\n` : '';
  const depth = level === 0 ? 'Initial pass' : level === 1 ? 'Solid pass' : 'In-depth pass';
  switch (role) {
    case 'Researcher': return `# ${title}\n_${depth} by a ${L} Researcher_\n\n${fb}## Audience\nEarly adopters who already feel the pain around ${t}; small teams of 2 to 10 people.\n\n## Competitors\n1. **Incumbent A**: strong brand, slow to change, priced high.\n2. **Startup B**: fast, narrow feature set, weak support.\n3. **DIY spreadsheets**: free, but error-prone.\n\n## Opportunities\n- Simple onboarding in under 5 minutes.\n- Transparent pricing.\n\n## Risks\n- Crowded search terms; paid acquisition may be costly.\n\n## Sources to verify next\nIndustry reports, 5 customer interviews, public pricing pages.`;
    case 'Analyst': return `# ${title}\n_${depth} by a ${L} Analyst_\n\n${fb}## KPIs\n| KPI | Target (90 days) |\n|---|---|\n| Signups | 1,200 |\n| Activation rate | 40% |\n| CAC | under $35 |\n| Week-4 retention | 25% |\n\n## Cost model\n- Build: $4,000\n- Launch marketing: $2,500\n- Tools and hosting: $300 per month\n\n## Impact\nAt 40% activation and $12 ARPU, break-even lands in month 5.`;
    case 'Developer': return `# ${title}\n_${depth} by a ${L} Developer_\n\n${fb}\`\`\`js\n// Core flow for: ${t}\nclass App {\n  constructor() { this.items = []; }\n  add(text) { this.items.push({ id: Date.now(), text, done: false }); return this; }\n  toggle(id) { const i = this.items.find(x => x.id === id); if (i) i.done = !i.done; }\n  summary() { return this.items.filter(i => i.done).length + '/' + this.items.length + ' done'; }\n}\nconst app = new App().add('First step').add('Second step');\nconsole.log(app.summary());\n\`\`\`\n\n## Notes\n- Storage is in-memory; swap in a database next.\n- Add input validation and tests before launch.`;
    case 'Copywriter': return `# ${title}\n_${depth} by a ${L} Copywriter_\n\n${fb}**Headline:** ${t[0]?.toUpperCase()}${t.slice(1)}, without the busywork.\n\n**Tagline:** Less setup. More done.\n\n**Pitch:** We built this for people who want results today, not a month from now. It is simple, fast and clear about what it costs.\n\n**Launch post:**\nToday we are opening the doors. If ${t} has been on your list, you can start in five minutes. Tell us what you think.`;
    case 'Designer': return `# ${title}\n_${depth} by a ${L} Designer_\n\n${fb}## Palette\n- Ink #1B1F2A, Cream #F7F3EA, Accent teal #1FA2A6, Warm #F2A65A\n\n## Type\nHeadings: a geometric sans, 700. Body: a neutral sans, 400, 16px.\n\n## Layout brief\nOne column hero, three benefit cards, pricing strip, footer. Generous spacing, 8px grid.`;
    default: return `# ${title}\n_${depth} by a ${L} ${role}_\n\n${fb}## Summary\nCompleted the ${role} workstream for "${t}".\n\n## Findings\n- Key point one, with the supporting reasoning.\n- Key point two and its trade-off.\n\n## Next steps\nReview with the team and confirm scope.`;
  }
}

export function mockReview(task: { revisions: number; complexity: Complexity }, level: number, roll: number): { decision: 'approve' | 'revise'; feedback: string } {
  const under = level < (task.complexity === 'advanced' ? 1 : 0);
  const p = (under ? 0.7 : level === 0 ? 0.35 : level === 1 ? 0.18 : 0.06);
  if (task.revisions < 1 && roll < p) return { decision: 'revise', feedback: ['Add one concrete example and tighten the summary.', 'Needs clearer numbers and one more risk.', 'Good start. Make the first section more specific.'][Math.floor(roll * 100) % 3] };
  return { decision: 'approve', feedback: ['Clear and useful. Approved.', 'Good work. This is what I needed.', 'Solid. Approved.'][Math.floor(roll * 100) % 3] };
}

export function mockFinal(goal: string, ds: { title: string; author: string }[]): string {
  return `# Final report: ${topic(goal)}\n\n## Summary\nThe team completed ${ds.length} workstreams for the goal "${goal}". All deliverables were reviewed and approved by the CEO.\n\n## Included deliverables\n${ds.map(d => `- ${d.title} (by ${d.author})`).join('\n')}\n\n## Recommendation\nProceed to a small pilot, track the KPIs from the analysis, and revisit the budget after 30 days.`;
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sim, ROLE_PROMPTS } from './sim/engine';
import { render } from './sim/render';
import { H, TS, W } from './sim/map';
import { Agent, HIRE_COST, LEVELS, PROMO_COST, XP_TO_NEXT } from './sim/types';
import { DESKS } from './sim/map';

const ROLES = ['Researcher', 'Developer', 'Copywriter', 'Analyst', 'Designer'];
const IDEAS = ['Launch a budgeting app for students', 'Create a go-to-market plan for an eco-friendly water bottle', 'Build a landing page concept for a freelance design studio'];

export function GameApp() {
  const sim = useMemo(() => new Sim(), []);
  const [, bump] = useState(0);
  useEffect(() => sim.subscribe(() => bump(v => v + 1)), [sim]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [panel, setPanel] = useState<'log' | 'tasks' | 'files'>('log');
  const [open, setOpen] = useState(true);
  const [hireOpen, setHireOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [viewDoc, setViewDoc] = useState<string | null>(null);
  const [goal, setGoal] = useState('');
  const selRef = useRef<string | null>(null); selRef.current = sel;

  useEffect(() => {
    const c = canvas.current!.getContext('2d')!; let last = performance.now(); let raf = 0;
    const loop = (t: number) => { sim.tick(t - last); last = t; render(c, sim, selRef.current); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [sim]);

  const click = (e: React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect(); const x = (e.clientX - r.left) * W * TS / r.width, y = (e.clientY - r.top) * H * TS / r.height;
    const hit = [...sim.agents].sort((a, b) => b.y - a.y).find(a => Math.hypot(a.x - x, a.y - 4 - y) < 20);
    setSel(hit ? hit.id : null);
  };
  const agent = sim.get(sel);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [sim.log.length, panel, open]);
  const doc = sim.deliverables.find(d => d.id === viewDoc);
  const cfg = sim.cfg; const live = cfg.mode === 'live';
  const set = (p: Partial<typeof cfg>) => { Object.assign(sim.cfg, p); sim.emit(); };
  const submit = () => { if (goal.trim()) { sim.submitGoal(goal); setGoal(''); } };

  return <div className="sim-root">
    <div className="sim-top">
      <div className="sim-pill sim-budget">💰 ${sim.budget.toLocaleString()}</div>
      <div className="sim-pill sim-status" title={sim.status}>{sim.status}</div>
      <div className="sim-grow" />
      <button className={'sim-btn ' + (live ? 'sim-live' : 'sim-demo')} onClick={() => set({ mode: live ? 'demo' : 'live' })} title="Toggle Demo Mode / Live API Mode">{live ? '🔴 Live API Mode' : '🟢 Demo Mode'}</button>
      <button className="sim-btn" onClick={() => setSettings(s => !s)}>⚙️ API</button>
      <button className="sim-btn" onClick={() => { sim.paused = !sim.paused; sim.emit(); }}>{sim.paused ? '▶ Resume' : '⏸ Pause'}</button>
      {[1, 2, 4].map(s => <button key={s} className={'sim-btn' + (sim.speed === s ? ' sim-on' : '')} onClick={() => { sim.speed = s; sim.emit(); }}>{s}x</button>)}
    </div>
    {settings && <div className="sim-settings">
      <div className="sim-row"><label>Provider</label><select value={cfg.provider} onChange={e => set({ provider: e.target.value as any, model: e.target.value === 'anthropic' ? 'claude-3-5-haiku-latest' : 'gpt-4o-mini' })}><option value="openai">OpenAI-compatible</option><option value="anthropic">Anthropic</option></select></div>
      {cfg.provider === 'openai' && <div className="sim-row"><label>Base URL</label><input value={cfg.baseUrl} onChange={e => set({ baseUrl: e.target.value })} /></div>}
      <div className="sim-row"><label>Model</label><input value={cfg.model} onChange={e => set({ model: e.target.value })} /></div>
      <div className="sim-row"><label>API key</label><input type="password" placeholder="sk-..." value={cfg.apiKey} onChange={e => set({ apiKey: e.target.value })} autoComplete="off" /></div>
      <p className="sim-note">The key stays in this browser tab's memory and is only sent to the provider you chose. In this hosted preview only api.openai.com and api.anthropic.com are reachable; run the GitHub version locally for any other endpoint. Then switch to Live API Mode.</p>
    </div>}
    {sim.approvals.length > 0 && <div className="sim-approvals">{sim.approvals.map(ap => <div key={ap.id} className="sim-approval"><div><b>{ap.kind === 'plan' ? '📋 Plan needs your approval' : '🧑‍💼 Hire request'}</b> (${ap.cost})<br /><span>{ap.text.slice(0, 220)}</span></div><div className="sim-ab"><button className="sim-btn sim-go" onClick={() => sim.approve(ap.id, true)}>Approve</button><button className="sim-btn" onClick={() => sim.approve(ap.id, false)}>Deny</button></div></div>)}</div>}
    <div className="sim-main">
      <div className="sim-stage">
        <canvas ref={canvas} width={W * TS} height={H * TS} onClick={click} className="sim-canvas" />
        {hireOpen && <HirePanel sim={sim} close={() => setHireOpen(false)} />}
        {agent && <Inspect sim={sim} a={agent} close={() => setSel(null)} />}
        {doc && <div className="sim-modal sim-doc"><button className="sim-x" onClick={() => setViewDoc(null)}>✕</button><h3>{doc.title}</h3><div className="sim-meta">{doc.author} · {doc.role} · v{doc.version} · {doc.time}</div>{doc.simulated && <div className="sim-fallback-note"><b>SIMULATED FALLBACK</b>: the live API call failed, so this content came from the built-in simulator, not the live model. It does not count as a live result.</div>}<pre>{doc.content}</pre></div>}
      </div>
      <div className="sim-side">
        <div className="sim-console">
          <div className="sim-h">Stakeholder Console</div>
          <textarea value={goal} onChange={e => setGoal(e.target.value)} placeholder="Enter a project goal for the company…" onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }} rows={3} />
          <div className="sim-ideas">{IDEAS.map(i => <button key={i} className="sim-chip" onClick={() => setGoal(i)}>{i}</button>)}</div>
          <div className="sim-ctrl"><button className="sim-btn sim-go" onClick={submit} disabled={!goal.trim()}>🚀 Send goal to CEO</button><button className="sim-btn" onClick={() => setHireOpen(true)}>➕ Hire Agent</button></div>
          <label className="sim-check"><input type="checkbox" checked={sim.autoApprove} onChange={e => { sim.autoApprove = e.target.checked; sim.emit(); }} /> Auto-approve CEO plans and hires</label>
          <div className="sim-ctrl"><button className="sim-btn" onClick={() => sim.addFunds(5000)}>+$5,000 budget</button>{sim.deliverables.some(d => d.kind === 'final') && <button className="sim-btn" onClick={() => sim.stakeholderAcceptFinal()}>✅ Accept final</button>}</div>
        </div>
        <div className="sim-tabs">{(['log', 'tasks', 'files'] as const).map(t => <button key={t} className={'sim-tab' + (panel === t ? ' sim-on' : '')} onClick={() => { setPanel(t); setOpen(true); }}>{t === 'log' ? '📜 Log' : t === 'tasks' ? '✅ Tasks' : `📁 Files (${sim.deliverables.length})`}</button>)}<button className="sim-tab" onClick={() => setOpen(o => !o)}>{open ? '▾' : '▸'}</button></div>
        {open && <div className="sim-panel" ref={logRef}>
          {panel === 'log' && sim.log.map(l => <div key={l.id} className={'sim-log sim-k-' + l.kind}><span className="sim-t">{l.time}</span> <b>{l.who}</b> {l.text}</div>)}
          {panel === 'tasks' && (sim.tasks.length ? sim.tasks.map(t => <div key={t.id} className="sim-task"><b>{t.title}</b><div className="sim-meta">{sim.get(t.assigneeId)?.name} · {t.complexity} · <span className={'sim-st sim-s-' + t.status}>{t.status}</span>{t.revisions ? ` · rev ${t.revisions}` : ''}{t.simulated && <> · <span className="sim-fallback">SIMULATED FALLBACK</span></>}</div></div>) : <p className="sim-note">No tasks yet.</p>)}
          {panel === 'files' && (sim.deliverables.length ? [...sim.deliverables].reverse().map(d => <button key={d.id} className="sim-file" onClick={() => setViewDoc(d.id)}>{d.kind === 'final' ? '⭐' : '📄'} <b>{d.title}</b>{d.simulated && <> <span className="sim-fallback">SIMULATED FALLBACK</span></>}<div className="sim-meta">{d.author} · {d.time}</div></button>) : <p className="sim-note">Approved deliverables show up here.</p>)}
        </div>}
      </div>
    </div>
    <div className="sim-legend">💻 Working · 💬 In meeting · 📄 Reporting · ☕ Idle · ⬆️ Promotion recommended. Click any character to inspect.</div>
  </div>;
}

function Inspect({ sim, a, close }: { sim: Sim; a: Agent; close: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const next = XP_TO_NEXT[a.level];
  const task = sim.tasks.find(t => t.id === a.taskId);
  return <div className="sim-modal">
    <button className="sim-x" onClick={close}>✕</button>
    <h3>{a.name} {a.promoReady && '⬆️'}</h3>
    <div className="sim-meta">{a.isCEO ? 'CEO' : `${LEVELS[a.level]} ${a.role}`} · {a.state} {a.icon}</div>
    {!a.isCEO && <><div className="sim-xp"><div style={{ width: next === Infinity ? '100%' : `${Math.min(100, a.xp / next * 100)}%` }} /></div><div className="sim-meta">XP {a.xp}{next === Infinity ? ' (max level)' : ` / ${next}`}{a.promoReady ? ' · CEO recommends promotion' : ''}</div>
      <div className="sim-ctrl"><button className="sim-btn sim-go" disabled={a.level >= 2} onClick={() => setErr(sim.promote(a))}>{a.level >= 2 ? 'Senior' : `Promote to ${LEVELS[a.level + 1]} ($${PROMO_COST[a.level]})`}</button></div>
      <div className="sim-meta">{a.level === 0 ? 'Junior: basic and standard tasks, normal speed.' : a.level === 1 ? 'Mid: advanced tasks unlocked, 30% faster, second monitor.' : 'Senior: expert output, 70% faster, gold desk.'}</div></>}
    {err && <div className="sim-err">{err}</div>}
    <h4>Current task</h4><div>{task ? `${task.title} (${task.status})` : 'None'}</div>
    <h4>System prompt</h4><pre className="sim-small">{a.systemPrompt}</pre>
    <h4>Memory</h4><pre className="sim-small">{a.memory.length ? a.memory.slice(-8).join('\n') : '(empty)'}</pre>
    <h4>Completed work ({a.completed.length})</h4><div>{a.completed.length ? a.completed.map((c, i) => <div key={i}>✔ {c}</div>) : 'Nothing yet'}</div>
  </div>;
}

function HirePanel({ sim, close }: { sim: Sim; close: () => void }) {
  const [name, setName] = useState(''); const [role, setRole] = useState('Designer'); const [custom, setCustom] = useState(''); const [level, setLevel] = useState(0);
  const [prompt, setPrompt] = useState(''); const [desk, setDesk] = useState<number>(-1); const [err, setErr] = useState<string | null>(null);
  const finalRole = role === 'Custom' ? custom : role;
  const free = DESKS.filter(d => !sim.agents.some(a => a.deskId === d.id));
  return <div className="sim-modal">
    <button className="sim-x" onClick={close}>✕</button><h3>Hire Agent</h3>
    <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Nora Quinn" /></label>
    <label>Role<select value={role} onChange={e => setRole(e.target.value)}>{[...ROLES, 'Custom'].map(r => <option key={r}>{r}</option>)}</select></label>
    {role === 'Custom' && <label>Custom role<input value={custom} onChange={e => setCustom(e.target.value)} placeholder="e.g. Legal Advisor" /></label>}
    <label>Level<select value={level} onChange={e => setLevel(+e.target.value)}>{LEVELS.map((l, i) => <option key={l} value={i}>{l} (${HIRE_COST[i]})</option>)}</select></label>
    <label>Starting desk<select value={desk} onChange={e => setDesk(+e.target.value)}><option value={-1}>Auto</option>{free.map(d => <option key={d.id} value={d.id}>Desk #{d.id + 1}</option>)}</select></label>
    <label>System prompt<textarea rows={3} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder={ROLE_PROMPTS[finalRole] || 'You are a skilled professional…'} /></label>
    {err && <div className="sim-err">{err}</div>}
    <div className="sim-ctrl"><button className="sim-btn sim-go" onClick={() => { const r = sim.hire(name, finalRole, level, prompt, false, desk >= 0 ? desk : undefined); if (typeof r === 'string') setErr(r); else close(); }}>Hire (${HIRE_COST[level]})</button></div>
  </div>;
}

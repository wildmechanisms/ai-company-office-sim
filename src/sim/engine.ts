import { BREAK_SPOTS, CEO_MEETING_SEAT, CEO_SEAT, CEO_VISIT, DESKS, MEETING_SEATS, P, TS, findPath } from './map';
import { callLive, mockFinal, mockPlan, mockReview, mockWork, parseJSON, PlanTask } from './llm';
import { Agent, AgentState, Approval, COMPLEXITY_LEVEL, Complexity, Deliverable, HIRE_COST, LEVELS, LLMConfig, LogEntry, PROMO_COST, SPEED_MULT, TASK_PAY, Task, XP_TO_NEXT } from './types';

const COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#6d6ce0', '#f4a261', '#4ea8de', '#c77dff', '#80b918', '#ff7aa2', '#06d6a0'];
const HAIR = ['#2b1d12', '#5b3a1e', '#111', '#a05a2c', '#d9b26f', '#6a2c70'];
const CEO_PROMPT = 'You are the CEO of a small AI company. You break stakeholder goals into concrete tasks, delegate them to employees by role, review reports critically but fairly, and decide whether to approve, request a revision, or assign something new.';
export const ROLE_PROMPTS: Record<string, string> = {
  Researcher: 'You are a careful Researcher. You gather facts, compare options and flag uncertainty. Write structured markdown.',
  Analyst: 'You are a sharp Analyst. You build metrics, models and estimates with explicit assumptions. Write structured markdown with tables where useful.',
  Developer: 'You are a pragmatic Developer. You write clean, runnable code with short explanations. Use fenced code blocks.',
  Copywriter: 'You are a clear, warm Copywriter. You write headlines, pitches and posts that are specific and human.',
  Designer: 'You are a thoughtful Designer. You define palette, type, layout and rationale in a concise brief.',
};

type Listener = () => void;
let uid = 0; const nid = (p: string) => `${p}${++uid}`;

export class Sim {
  agents: Agent[] = []; tasks: Task[] = []; deliverables: Deliverable[] = []; log: LogEntry[] = [];
  approvals: Approval[] = []; goals: string[] = []; currentGoal: string | null = null;
  budget = 20000; speed = 1; paused = false; time = 0; version = 0; autoApprove = false;
  status = 'Waiting for a goal from the stakeholder'; projectsDone = 0;
  cfg: LLMConfig = { mode: 'demo', provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' };
  private timers: { at: number; resolve: () => void }[] = [];
  private walkWaits = new Map<string, () => void>();
  private listeners = new Set<Listener>();
  private ceoLock: Promise<void> = Promise.resolve();
  private warnedKey = false;
  private running = false; private logId = 0;
  ceo!: Agent;

  constructor() {
    this.ceo = this.makeAgent('Morgan Hale', 'CEO', 2, CEO_PROMPT, true);
    this.ceo.x = (CEO_SEAT.x + 0.5) * TS; this.ceo.y = (CEO_SEAT.y + 0.5) * TS; this.ceo.sitting = true;
    this.agents.push(this.ceo);
    this.hire('Ava Chen', 'Researcher', 1, undefined, true);
    this.hire('Ben Ortiz', 'Developer', 1, undefined, true);
    this.hire('Cleo Park', 'Copywriter', 0, undefined, true);
    this.hire('Dan Reyes', 'Analyst', 0, undefined, true);
    this.say('system', 'System', 'Office open. Enter a goal in the Stakeholder Console. Demo Mode needs no API key.');
  }

  // ---- store ----
  subscribe(l: Listener) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  emit() { this.version++; this.listeners.forEach(l => l()); }
  clock() { const s = Math.floor(this.time / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  say(kind: LogEntry['kind'], who: string, text: string) { this.log.push({ id: ++this.logId, time: this.clock(), kind, who, text }); if (this.log.length > 600) this.log.shift(); this.emit(); }
  bubble(a: Agent, text: string, ms = 3500) { a.bubble = { text: text.length > 90 ? text.slice(0, 88) + '…' : text, until: this.time + ms }; }
  get(id: string | null) { return this.agents.find(a => a.id === id); }
  employees() { return this.agents.filter(a => !a.isCEO); }

  private makeAgent(name: string, role: string, level: number, prompt: string, isCEO = false): Agent {
    const i = this.agents.length;
    return { id: nid('a'), name, role, level, xp: 0, systemPrompt: prompt, isCEO, deskId: null, x: 0, y: 0, path: [], state: 'IDLE', icon: '☕', bubble: null, memory: [], completed: [], progress: 0, taskId: null, queue: [], color: COLORS[i % COLORS.length], hair: HAIR[i % HAIR.length], phase: Math.random() * 6, facing: 1, promoReady: false, sitting: false };
  }

  // ---- hiring & promotion ----
  freeDesk() { return DESKS.find(d => !this.agents.some(a => a.deskId === d.id)); }
  hire(name: string, role: string, level: number, prompt?: string, free = false, deskId?: number): Agent | string {
    const desk = deskId != null && !this.agents.some(a => a.deskId === deskId) ? DESKS[deskId] : this.freeDesk();
    if (!desk) return 'No free desks left (14 max).';
    if (!name.trim() || !role.trim()) return 'Name and role are required.';
    const cost = free ? 0 : HIRE_COST[level];
    if (cost > this.budget) return `Not enough budget (need $${cost}).`;
    const a = this.makeAgent(name.trim(), role.trim(), level, prompt?.trim() || ROLE_PROMPTS[role.trim()] || `You are a skilled ${role}. Produce clear, concrete, well-structured work.`);
    a.deskId = desk.id; this.budget -= cost;
    const door = BREAK_SPOTS[this.agents.length % BREAK_SPOTS.length];
    a.x = (door.x + 0.5) * TS; a.y = (door.y + 0.5) * TS;
    this.agents.push(a);
    this.say('system', 'HR', `${a.name} joined as ${LEVELS[level]} ${a.role}${cost ? ` (hiring cost $${cost})` : ''}. Desk #${desk.id + 1}.`);
    this.bubble(a, 'Hi team! 👋');
    void this.sendToBreak(a);
    return a;
  }
  promote(a: Agent): string | null {
    if (a.level >= 2) return 'Already Senior.';
    const cost = PROMO_COST[a.level]; if (cost > this.budget) return `Not enough budget (need $${cost}).`;
    this.budget -= cost; a.level++; a.promoReady = false; this.bubble(a, `Promoted to ${LEVELS[a.level]}! 🎉`, 4500);
    a.memory.push(`Promoted to ${LEVELS[a.level]}.`);
    this.say('system', 'HR', `${a.name} was promoted to ${LEVELS[a.level]} ${a.role} (cost $${cost}). Faster work, better desk and access to harder tasks.`); return null;
  }
  addFunds(n: number) { this.budget += n; this.say('system', 'Stakeholder', `Added $${n} to the budget.`); }

  // ---- time & movement ----
  tick(dtReal: number) {
    if (this.paused) return;
    const dt = Math.min(dtReal, 100) * this.speed; this.time += dt;
    for (const t of [...this.timers]) if (this.time >= t.at) { this.timers.splice(this.timers.indexOf(t), 1); t.resolve(); }
    for (const a of this.agents) {
      if (a.path.length) {
        const target = a.path[0]; const tx = (target.x + 0.5) * TS, ty = (target.y + 0.5) * TS;
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        const step = 95 * SPEED_MULT[a.level] * dt / 1000; a.phase += dt / 90; a.sitting = false;
        if (dx) a.facing = dx > 0 ? 1 : -1;
        if (d <= step) { a.x = tx; a.y = ty; a.path.shift(); if (!a.path.length) { const w = this.walkWaits.get(a.id); if (w) { this.walkWaits.delete(a.id); w(); } } }
        else { a.x += dx / d * step; a.y += dy / d * step; }
      }
      if (a.bubble && this.time > a.bubble.until) a.bubble = null;
    }
    this.version++;
  }
  sleep(ms: number) { return new Promise<void>(res => { this.timers.push({ at: this.time + ms, resolve: res }); }); }
  tileOf(a: Agent): P { return { x: Math.floor(a.x / TS), y: Math.floor(a.y / TS) }; }
  setState(a: Agent, s: AgentState, icon: string) { a.state = s; a.icon = icon; this.emit(); }
  walkTo(a: Agent, to: P, state: AgentState = 'WALKING', icon = '🚶'): Promise<void> {
    a.state = state === 'WALKING' ? 'WALKING' : state; a.icon = icon;
    const path = findPath(this.tileOf(a), to);
    return new Promise<void>(res => {
      if (!path.length) { a.x = (to.x + 0.5) * TS; a.y = (to.y + 0.5) * TS; res(); return; }
      a.path = path; this.walkWaits.set(a.id, res);
    });
  }
  async sendToBreak(a: Agent) {
    const spot = BREAK_SPOTS[(this.agents.indexOf(a) * 3) % BREAK_SPOTS.length];
    await this.walkTo(a, spot, 'IDLE', '☕'); a.state = 'IDLE'; a.icon = '☕'; a.sitting = false; this.emit();
  }
  async sitAt(a: Agent, p: P, state: AgentState, icon: string) { await this.walkTo(a, p, state, icon); a.state = state; a.icon = icon; a.sitting = true; this.emit(); }

  // ---- LLM ----
  async ask(a: Agent, system: string, user: string, mock: () => string): Promise<{ text: string; simulated: boolean }> {
    if (this.cfg.mode === 'live' && !this.cfg.apiKey && !this.warnedKey) { this.warnedKey = true; this.say('error', 'System', 'Live API Mode is on but no API key is set (open the API panel). Using simulated answers.'); }
    if (this.cfg.mode === 'demo' || !this.cfg.apiKey) {
      await this.sleep(2500 + Math.random() * 3500 / SPEED_MULT[a.level]);
      return { text: mock(), simulated: this.cfg.mode === 'live' };
    }
    try {
      return { text: await callLive(this.cfg, [{ role: 'system', content: system }, { role: 'user', content: user }]), simulated: false };
    } catch (e: any) {
      this.say('error', a.name, `API error: ${e?.message || e}${/fetch/i.test(String(e?.message)) ? ' (network or CORS blocked, or the key format is invalid)' : ''}. Using a simulated answer for this step so the project can continue. It is marked SIMULATED FALLBACK and does not count as a live result.`);
      return { text: mock(), simulated: true };
    }
  }
  private memText(a: Agent) { return a.memory.length ? `\n\nYour memory notes:\n- ${a.memory.slice(-6).join('\n- ')}` : ''; }
  private ceoLockRun<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.ceoLock.then(fn, fn); this.ceoLock = run.then(() => undefined, () => undefined); return run;
  }
  approve(id: string, ok: boolean) { const ap = this.approvals.find(x => x.id === id); if (!ap) return; this.approvals = this.approvals.filter(x => x !== ap); ap.resolve(ok); this.emit(); }
  private requestApproval(kind: 'plan' | 'hire', text: string, cost: number, role?: string): Promise<boolean> {
    if (this.autoApprove) return Promise.resolve(true);
    return new Promise(res => { this.approvals.push({ id: nid('ap'), kind, text, cost, role, resolve: res }); this.emit(); });
  }

  // ---- project workflow ----
  submitGoal(goal: string) {
    if (!goal.trim()) return;
    this.goals.push(goal.trim()); this.say('system', 'Stakeholder', `New goal: ${goal.trim()}`);
    if (!this.running) void this.loop();
    else this.say('system', 'CEO', 'Goal queued. I will start it once the current project is complete.');
  }
  private async loop() {
    this.running = true;
    while (this.goals.length) {
      const g = this.goals.shift()!; this.currentGoal = g;
      try { await this.runProject(g); } catch (e: any) { this.say('error', 'System', `Project failed: ${e?.message || e}`); this.status = 'Project failed'; }
    }
    this.currentGoal = null; this.running = false; this.emit();
  }
  private async runProject(goal: string) {
    const ceo = this.ceo; this.tasks = this.tasks.filter(t => t.status === 'done');
    this.status = 'CEO is planning'; this.setState(ceo, 'WORKING', '🧠'); this.bubble(ceo, 'Let me think about this goal…', 6000);
    this.say('ceo', ceo.name, `Received goal. Planning the work: "${goal}"`);
    const roster = this.employees().map(e => ({ name: e.name, role: e.role, level: LEVELS[e.level] }));
    const roles = [...new Set(this.employees().map(e => e.role))];
    const rawRes = await this.ask(ceo, ceo.systemPrompt,
      `Stakeholder goal: "${goal}"\nTeam: ${JSON.stringify(roster)}\n\nBreak the goal into 3 to 7 concrete tasks. Reply with JSON only: {"tasks":[{"title":"","description":"","role":"<a role>","complexity":"basic|standard|advanced","say":"one sentence you will say when assigning it"}]}. Use existing roles when possible; ask for a new role only if truly needed.`,
      () => JSON.stringify({ tasks: mockPlan(goal, roles) }));
    const raw = rawRes.text;
    let plan = (parseJSON<{ tasks: PlanTask[] }>(raw)?.tasks || []).filter(t => t && t.title && t.role).slice(0, 8);
    if (!plan.length) { this.say('error', ceo.name, 'Plan was not valid JSON. Falling back to a standard plan.'); plan = mockPlan(goal, roles); }
    const tasks: Task[] = plan.map(p => ({ id: nid('t'), title: p.title, description: p.description || p.title, role: String(p.role), complexity: (['basic', 'standard', 'advanced'].includes(p.complexity) ? p.complexity : 'standard') as Complexity, say: p.say || `Please take: ${p.title}`, assigneeId: null, status: 'queued', revisions: 0 }));

    // Budget approval for the plan
    const estimate = tasks.reduce((s, t) => s + TASK_PAY[COMPLEXITY_LEVEL[t.complexity]], 0);
    this.say('ceo', ceo.name, `Plan ready: ${tasks.length} tasks, estimated cost $${estimate}. Requesting approval.`);
    this.bubble(ceo, `Plan: ${tasks.length} tasks, ~$${estimate}. Approve?`, 8000);
    this.status = 'Waiting for stakeholder approval of the plan';
    const okPlan = await this.requestApproval('plan', `Approve project plan for "${goal}": ${tasks.map(t => t.title).join('; ')}`, estimate);
    if (!okPlan) { this.say('ceo', ceo.name, 'Plan rejected by the stakeholder. Standing by for a new goal.'); this.status = 'Plan rejected'; this.setState(ceo, 'IDLE', '☕'); return; }
    if (estimate > this.budget) { this.say('ceo', ceo.name, `Budget is $${this.budget}, plan needs $${estimate}. Add funds or send a cheaper goal.`); this.status = 'Not enough budget'; return; }
    this.budget -= estimate;

    // Hire approvals for missing roles
    for (const role of [...new Set(tasks.map(t => t.role))]) {
      if (this.employees().some(e => e.role.toLowerCase() === role.toLowerCase())) continue;
      const names = ['Eli Novak', 'Faye Dunn', 'Gus Amari', 'Hana Ito', 'Ivo Berg', 'Jun Lee'];
      this.say('ceo', ceo.name, `We have no ${role}. Requesting approval to hire a Junior ${role} ($${HIRE_COST[0]}).`);
      this.status = `Waiting for approval to hire a ${role}`;
      const ok = await this.requestApproval('hire', `Hire a Junior ${role} for $${HIRE_COST[0]}`, HIRE_COST[0], role);
      if (ok) { const r = this.hire(names[this.agents.length % names.length], role, 0); if (typeof r === 'string') this.say('error', 'HR', r); }
      else this.say('ceo', ceo.name, `Hire denied. I will reassign the ${role} work to the closest role.`);
    }
    // Assignment: best fit by role, prefer qualified level, then lowest load
    for (const t of tasks) {
      let pool = this.employees().filter(e => e.role.toLowerCase() === t.role.toLowerCase());
      if (!pool.length) pool = this.employees();
      if (!pool.length) throw new Error('No employees. Hire someone first.');
      const need = COMPLEXITY_LEVEL[t.complexity];
      const qualified = pool.filter(e => e.level >= need);
      const pick = (qualified.length ? qualified : pool).sort((a, b) => a.queue.length - b.queue.length || b.level - a.level)[0];
      t.assigneeId = pick.id; t.status = 'assigned'; t.role = pick.role; pick.queue.push(t.id);
      if (!qualified.length) { pick.promoReady = true; this.say('ceo', ceo.name, `${t.title} is advanced work and ${pick.name} is ${LEVELS[pick.level]}. I recommend a promotion.`); }
    }
    this.tasks.push(...tasks); this.emit();

    // Kickoff meeting
    this.status = 'Kickoff meeting'; const attendees = [...new Set(tasks.map(t => this.get(t.assigneeId)!))];
    this.bubble(ceo, 'Team, meeting room now!', 3000); this.say('meeting', ceo.name, 'Calling everyone involved to the meeting room.');
    const goMeet = [this.sitAt(ceo, CEO_MEETING_SEAT, 'MEETING', '💬'), ...attendees.map((a, i) => (async () => {
      await this.sleep(400 * i); await this.sitAt(a, MEETING_SEATS.filter(s => s.x !== CEO_MEETING_SEAT.x || s.y !== CEO_MEETING_SEAT.y)[i % 13], 'MEETING', '💬');
    })())];
    await Promise.all(goMeet);
    this.say('meeting', ceo.name, `Goal: ${goal}`);
    for (const t of tasks) {
      const a = this.get(t.assigneeId)!; this.bubble(ceo, t.say, 4200);
      this.say('meeting', ceo.name, `To ${a.name}: ${t.say}`); a.memory.push(`Assigned: ${t.title} (${t.complexity}).`);
      await this.sleep(2200); this.bubble(a, 'Got it, on it.', 2000); this.say('meeting', a.name, `Understood. I will deliver "${t.title}".`); await this.sleep(900);
    }
    this.say('meeting', ceo.name, 'Meeting over. Good luck.'); this.bubble(ceo, 'Meeting adjourned.', 2500);
    void this.walkTo(ceo, CEO_SEAT, 'WORKING', '🧠').then(() => { ceo.sitting = true; ceo.state = 'IDLE'; ceo.icon = '📋'; this.emit(); });

    // Execution (parallel by employee)
    this.status = 'Team is working';
    await Promise.all(attendees.map(a => this.employeeLoop(a, goal)));

    // Final report
    this.status = 'CEO is compiling the final report'; await this.walkTo(ceo, CEO_SEAT, 'WORKING', '📄'); ceo.sitting = true;
    const done = this.deliverables.filter(d => d.kind === 'task' && tasks.some(t => t.title === d.title));
    this.bubble(ceo, 'Compiling the final report…', 6000);
    const finalRes = await this.ask(ceo, ceo.systemPrompt, `Goal: "${goal}"\n\nApproved deliverables:\n${done.map(d => `## ${d.title} (${d.author})\n${d.content.slice(0, 1800)}`).join('\n\n')}\n\nWrite the final report in markdown: executive summary, what was delivered, key results, recommended next steps.`, () => mockFinal(goal, done));
    const finalText = finalRes.text;
    this.deliverables.push({ id: nid('d'), title: `FINAL REPORT: ${goal.slice(0, 60)}`, author: ceo.name, role: 'CEO', content: finalText, time: this.clock(), kind: 'final', version: 1, simulated: finalRes.simulated });
    this.say('ceo', ceo.name, 'Project complete. Final report is in the Deliverables folder for your review.');
    this.bubble(ceo, 'Done! Final report ready for review. 📄', 8000); ceo.icon = '📄';
    this.status = 'Project complete, review the deliverables'; this.projectsDone++;
    for (const e of attendees) if (e.state !== 'IDLE' || e.icon !== '☕') void this.sendToBreak(e);
    this.emit();
  }

  private async employeeLoop(a: Agent, goal: string) {
    while (a.queue.length) {
      const t = this.tasks.find(x => x.id === a.queue[0])!; a.taskId = t.id;
      let approved = false;
      while (!approved) {
        // execution
        t.status = 'working'; a.progress = 0; this.say('task', a.name, `Started "${t.title}"${t.feedback ? ' (revision)' : ''}.`);
        await this.sitAt(a, DESKS[a.deskId!].seat, 'WORKING', '💻'); a.state = 'WORKING'; a.icon = '💻';
        const gap = Math.max(0, COMPLEXITY_LEVEL[t.complexity] - a.level);
        const others = this.deliverables.filter(d => d.kind === 'task').slice(-3).map(d => `- ${d.title}: ${d.content.slice(0, 300)}`).join('\n');
        let finished = false;
        const prog = (async () => { while (!finished) { await this.sleep(300); a.progress = Math.min(0.92, a.progress + (0.035 * SPEED_MULT[a.level]) * (this.cfg.mode === 'demo' ? 1 : 0.35)); } })();
        const levelNote = `You are a ${LEVELS[a.level]}-level ${a.role}. ${a.level === 0 ? 'Be solid but keep scope modest.' : a.level === 1 ? 'Deliver thorough, professional work.' : 'Deliver expert, in-depth work with insight.'}`;
        const workRes = await this.ask(a, `${a.systemPrompt}\n${levelNote}`, `Company goal: "${goal}"\nYour task: ${t.title}\nDetails: ${t.description}\n${t.feedback ? `CEO feedback to address: ${t.feedback}\n` : ''}${others ? `Context from teammates:\n${others}\n` : ''}${this.memText(a)}\n\nProduce the complete deliverable in markdown now. No preamble.`, () => mockWork(a.role, t.title, goal, a.level, t.feedback));
        const out = workRes.text; t.simulated = workRes.simulated;
        finished = true; await prog; a.progress = 1; t.output = out; t.status = 'review'; this.emit(); await this.sleep(400);
        // report
        this.say('task', a.name, `Finished "${t.title}". Taking it to the CEO.`);
        await this.walkTo(a, CEO_VISIT, 'REPORTING', '📄'); a.state = 'REPORTING'; a.icon = '📄'; this.bubble(a, 'Report ready for you.', 2500);
        const verdict = await this.ceoLockRun(async () => {
          const ceo = this.ceo; ceo.state = 'WORKING'; ceo.icon = '🔍'; this.bubble(ceo, `Reviewing ${a.name}'s work…`, 5000);
          const roll = Math.random(); const forceOK = t.revisions >= 2;
          const rRes = await this.ask(ceo, ceo.systemPrompt, `Review this deliverable from ${a.name} (${LEVELS[a.level]} ${a.role}).\nTask: ${t.title}\nDetails: ${t.description}\n\nDeliverable:\n${(out || '').slice(0, 5000)}\n\nReply JSON only: {"decision":"approve"|"revise","feedback":"1-2 sentences"}. Approve if it is good enough to ship.`,
            () => JSON.stringify(mockReview({ revisions: t.revisions, complexity: t.complexity }, a.level, roll)));
          const r = rRes.text;
          const j = parseJSON<{ decision: string; feedback: string }>(r);
          const dec = forceOK || !j || j.decision !== 'revise' ? 'approve' : 'revise';
          const fb = j?.feedback || (dec === 'approve' ? 'Approved.' : 'Please improve it.');
          this.bubble(ceo, dec === 'approve' ? `Approved. ${fb}` : `Revise: ${fb}`, 4500);
          this.say('ceo', ceo.name, `${dec === 'approve' ? 'APPROVED' : 'REVISION REQUESTED'} "${t.title}" (${a.name}): ${fb}`);
          await this.sleep(2200); ceo.state = 'IDLE'; ceo.icon = '📋';
          return { dec, fb };
        });
        if (verdict.dec === 'revise') { t.revisions++; t.feedback = verdict.fb; t.status = 'revision'; a.memory.push(`Revision on "${t.title}": ${verdict.fb}`); continue; }
        approved = true; t.status = 'done'; t.feedback = undefined;
        const xp = ({ basic: 40, standard: 60, advanced: 90 } as Record<string, number>)[t.complexity] + (t.revisions === 0 ? 10 : 0);
        a.xp += xp; a.completed.push(t.title); a.memory.push(`Completed "${t.title}" (+${xp} XP).`); a.queue.shift(); a.taskId = null;
        this.deliverables.push({ id: nid('d'), title: t.title, author: a.name, role: a.role, content: out || '', time: this.clock(), kind: 'task', version: t.revisions + 1, simulated: t.simulated === true });
        this.bubble(a, `+${xp} XP ⭐`, 2500); this.say('task', a.name, `+${xp} XP for "${t.title}" (${a.xp}/${XP_TO_NEXT[a.level] === Infinity ? 'max' : XP_TO_NEXT[a.level]}).`);
        if (a.level < 2 && a.xp >= XP_TO_NEXT[a.level] && !a.promoReady) { a.promoReady = true; this.say('ceo', this.ceo.name, `I recommend promoting ${a.name} to ${LEVELS[a.level + 1]}.`); this.bubble(this.ceo, `Recommend promoting ${a.name}!`, 4500); }
      }
      if (a.queue.length) this.say('ceo', this.ceo.name, `${a.name}, next task: ${this.tasks.find(x => x.id === a.queue[0])?.title}.`);
      else { this.say('ceo', this.ceo.name, `${a.name}, nothing else for now. Stand by in the break room.`); this.bubble(this.ceo, `${a.name}, stand by. ☕`, 2500); }
    }
    a.progress = 0; await this.sendToBreak(a);
  }

  stakeholderAcceptFinal() {
    for (const e of this.employees()) { e.xp += 20; if (e.level < 2 && e.xp >= XP_TO_NEXT[e.level]) e.promoReady = true; this.bubble(e, '🎉 Thanks!', 3000); }
    this.say('system', 'Stakeholder', 'Final deliverable accepted. +20 XP to everyone.');
  }
}

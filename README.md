# AI Company Office Simulator

A playable 2D top-down virtual company. You are the human stakeholder. A CEO agent plans your goal, calls a meeting, delegates to employee agents, reviews their reports and decides: approve, request revisions, or move people on. Employees physically walk (A* pathfinding) between desks, the meeting room, the CEO office and the break area.

Runs fully in the browser. No backend.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Modes

- **Demo Mode** (default): realistic simulated plans, work, reviews and revisions. No API key needed. Try a goal like "Launch a budgeting app for students" and press 4x.
- **Live API Mode**: real LLM output for every step (CEO planning, employee work, CEO review, final report). Click **API**, choose a provider, paste your key, toggle the mode button to **Live API Mode**, then send a goal.
  - OpenAI-compatible: set Base URL (default `https://api.openai.com/v1`) and model. Works with any `/chat/completions` endpoint that allows browser (CORS) requests.
  - Anthropic: choose Anthropic and a Claude model.
  - The key lives only in browser memory for the current tab. It is never written to disk or committed. Calls go straight from your browser to the provider. For heavier use, put a proxy in front.
  - If a call fails, the log shows the error and that step falls back to a simulated answer, so a project always finishes.
  - Fallback output is visibly labeled **SIMULATED FALLBACK** on the task card, in the Files list and in the deliverable itself, and it does not count as a live result.

## How a project runs

1. You enter a goal in the **Stakeholder Console**.
2. The CEO plans 3 to 7 tasks (JSON) and asks for your **approval** of the plan budget. Tick "Auto-approve" to skip prompts.
3. If a role is missing, the CEO asks to hire one. You approve or deny.
4. CEO and assigned employees meet in the meeting room. The CEO assigns each task.
5. Employees walk to desks and work (progress bar, LLM call). Tasks have complexity; advanced tasks need a Mid or Senior employee.
6. Finished work is carried to the CEO office. The CEO reviews: approve or request a revision (up to 2). Approved work goes to **Files**.
7. Approved tasks give XP. The CEO recommends promotions (⬆️). You press **Promote** (costs budget): faster work, extra monitor, gold desk.
8. When all tasks are done, the CEO writes a **Final Report** into Files. Click **Accept final** to give the team a bonus.

## Controls

- Click a character: inspect role, level, XP, current task, system prompt, memory and completed work. Promote from here.
- **Hire Agent**: name, role (or custom), level, system prompt, starting desk. Costs budget.
- Speed 1x/2x/4x, pause, collapsible Log / Tasks / Files sidebar.
- Several goals can be queued; they run one after another.

## Structure

```
src/sim/types.ts    shared types and level/XP/cost tables
src/sim/map.ts      tile map, furniture, spots, A* pathfinding
src/sim/engine.ts   state store, movement, orchestration (plan, meet, work, report, review)
src/sim/llm.ts      OpenAI/Anthropic calls, JSON parsing, demo-mode generators
src/sim/render.ts   canvas drawing: office, sprites, bubbles, status icons
src/GameApp.tsx     React UI: console, hire panel, inspector, sidebar
```

Agent states: IDLE, WALKING, WORKING, MEETING, REPORTING. Simulation time is scaled by the speed control, so pausing freezes timers and walking.

## License

MIT

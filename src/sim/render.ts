import { BREAK_SPOTS, DESKS, H, TS, W } from './map';
import { Agent, LEVELS } from './types';
import { Sim } from './engine';

const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

function drawStatic(c: CanvasRenderingContext2D, sim: Sim) {
  // floor
  c.fillStyle = '#e9e4d8'; c.fillRect(0, 0, W * TS, H * TS);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if ((x + y) % 2) { c.fillStyle = 'rgba(0,0,0,0.025)'; c.fillRect(x * TS, y * TS, TS, TS); } }
  // zone floors
  c.fillStyle = '#d9c9a8'; c.fillRect(22 * TS, 0, 8 * TS, 6 * TS); // CEO carpet
  c.fillStyle = '#c3d3e6'; c.fillRect(10 * TS, 8 * TS, 10 * TS, 7 * TS); // meeting
  c.fillStyle = '#e6d3c0'; c.fillRect(0, 12 * TS, 9 * TS, 8 * TS); // break
  c.fillStyle = '#b9c9a8'; for (let i = 0; i < 4; i++) { c.fillRect(0, 12 * TS, 0, 0); }
  // zone labels
  c.font = '700 11px system-ui, sans-serif'; c.fillStyle = 'rgba(40,40,60,0.45)';
  c.fillText('CEO OFFICE', 23 * TS, 5.7 * TS); c.fillText('MEETING ROOM', 10.4 * TS, 14.7 * TS); c.fillText('BREAK AREA', 0.4 * TS, 19.7 * TS); c.fillText('WORKSTATIONS', 2 * TS, 0.7 * TS);
  // walls (opaque)
  c.fillStyle = '#5b6173';
  for (const [x0, y0, x1, y1] of [[10, 8, 10, 14], [19, 8, 19, 14], [13, 8, 19, 8], [10, 14, 16, 14]]) c.fillRect(x0 * TS, y0 * TS, (x1 - x0 + 1) * TS, (y1 - y0 + 1) * TS);
  // glass walls CEO
  c.fillStyle = 'rgba(120,200,230,0.55)'; c.strokeStyle = '#5aa9c8'; c.lineWidth = 2;
  for (const [x0, y0, x1, y1] of [[22, 0, 22, 2], [22, 5, 22, 6], [23, 6, 29, 6]]) { c.fillRect(x0 * TS + 10, y0 * TS + (y0 === y1 ? 10 : 0), (x1 - x0 + 1) * TS - 20 + (x0 === x1 ? 0 : 20), (y1 - y0 + 1) * TS - (y0 === y1 ? 20 : 0)); }
  c.strokeRect(22 * TS + 10, 0, 0.1, 7 * TS);
  // plants
  for (const [px, py] of [[1, 9], [20, 2], [20, 9], [28, 8], [29, 18], [9, 11]]) { c.fillStyle = '#7a5230'; rr(c, px * TS + 8, py * TS + 18, 16, 10, 3); c.fill(); c.fillStyle = '#3f9a4f'; c.beginPath(); c.arc(px * TS + 16, py * TS + 14, 11, 0, 7); c.fill(); c.fillStyle = '#56b866'; c.beginPath(); c.arc(px * TS + 12, py * TS + 11, 6, 0, 7); c.fill(); }
  // CEO desk
  c.fillStyle = '#6b4226'; rr(c, 25 * TS, 2 * TS, 3 * TS, 2 * TS, 6); c.fill(); c.fillStyle = '#8a5a36'; rr(c, 25 * TS + 4, 2 * TS + 4, 3 * TS - 8, 2 * TS - 8, 4); c.fill();
  c.fillStyle = '#222'; rr(c, 26 * TS + 4, 2 * TS + 8, 24, 14, 2); c.fill(); c.fillStyle = '#6cc'; c.fillRect(26 * TS + 7, 2 * TS + 11, 18, 8);
  c.fillStyle = '#ffd24a'; rr(c, 25 * TS + 8, 3 * TS + 6, 18, 8, 2); c.fill(); c.font = '700 7px sans-serif'; c.fillStyle = '#442'; c.fillText('CEO', 25 * TS + 10, 3 * TS + 13);
  c.fillStyle = '#3b3f55'; c.beginPath(); c.arc(26.5 * TS, 1.5 * TS, 11, 0, 7); c.fill();
  // meeting table + chairs
  c.fillStyle = '#6b4226'; rr(c, 13 * TS, 10 * TS, 4 * TS, 3 * TS, 14); c.fill(); c.fillStyle = '#9a6a42'; rr(c, 13 * TS + 5, 10 * TS + 5, 4 * TS - 10, 3 * TS - 10, 10); c.fill();
  c.fillStyle = '#fff'; rr(c, 14.2 * TS, 10.8 * TS, 28, 20, 2); c.fill(); c.fillStyle = '#6a9fd8'; c.fillRect(14.2 * TS + 3, 10.8 * TS + 3, 22, 14);
  c.fillStyle = '#3b3f55';
  for (const s of [[13, 9], [14, 9], [15, 9], [16, 9], [13, 13], [14, 13], [15, 13], [16, 13], [12, 10], [12, 11], [12, 12], [17, 10], [17, 11], [17, 12]]) { c.beginPath(); c.arc((s[0] + 0.5) * TS, (s[1] + 0.5) * TS, 9, 0, 7); c.fill(); }
  // break area
  c.fillStyle = '#444'; rr(c, 1 * TS + 2, 13 * TS + 2, 2 * TS - 4, TS - 4, 4); c.fill(); c.fillStyle = '#c0392b'; c.fillRect(1 * TS + 6, 13 * TS + 6, 12, 8); c.fillStyle = '#fff'; c.font = '14px sans-serif'; c.fillText('☕', 1.9 * TS, 13.85 * TS);
  c.fillStyle = '#8e5fb0'; rr(c, 3 * TS, 17 * TS, 3 * TS, TS, 8); c.fill(); c.fillStyle = '#a678c7'; rr(c, 3 * TS + 4, 17 * TS + 3, 3 * TS - 8, TS - 10, 6); c.fill();
  c.fillStyle = '#b08a5e'; c.beginPath(); c.arc(7 * TS, 16 * TS, 28, 0, 7); c.fill(); c.fillStyle = '#c9a374'; c.beginPath(); c.arc(7 * TS, 16 * TS, 22, 0, 7); c.fill();
  c.fillStyle = '#d33'; rr(c, 8 * TS + 2, 18 * TS + 2, TS - 4, TS - 4, 3); c.fill(); c.fillStyle = '#fff'; c.font = '700 8px sans-serif'; c.fillText('SNACK', 8 * TS + 3, 18 * TS + 18);
  // rugs
  void BREAK_SPOTS;
  // desks
  for (const d of DESKS) {
    const a = sim.agents.find(x => x.deskId === d.id); const lv = a?.level ?? -1;
    const x = d.x * TS, y = d.y * TS;
    c.fillStyle = 'rgba(0,0,0,0.12)'; rr(c, x + 2, y + 4, 2 * TS, TS, 6); c.fill();
    c.fillStyle = lv < 0 ? '#c9b99a' : ['#b78a5b', '#8f6a45', '#5e3f26'][lv]; rr(c, x, y, 2 * TS, TS - 2, 6); c.fill();
    c.fillStyle = lv < 0 ? '#d7c9ae' : ['#caa273', '#a67e56', '#7a5636'][lv]; rr(c, x + 3, y + 3, 2 * TS - 6, TS - 8, 4); c.fill();
    if (a) {
      const mon = (mx: number) => { c.fillStyle = '#1f2330'; rr(c, mx, y + 4, 22, 14, 2); c.fill(); c.fillStyle = a.state === 'WORKING' && !a.path.length ? '#7ee0a1' : '#4a90c2'; c.fillRect(mx + 3, y + 7, 16, 8); };
      mon(x + 5); if (a.level >= 1) mon(x + 33 - (a.level === 1 ? 4 : 0) - 4 + 0);
      if (a.level === 2) { c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(x + 58, y + 22, 4, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; c.font = '700 8px sans-serif'; c.fillText(a.name.split(' ')[0], x + 4, y + 29);
    }
    c.fillStyle = a ? '#555a6e' : '#a8a8b0'; c.beginPath(); c.arc((d.seat.x + 0.5) * TS, (d.seat.y + 0.5) * TS, 9, 0, 7); c.fill();
  }
}

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' '); const lines: string[] = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines.slice(0, 4);
}

function drawAgent(c: CanvasRenderingContext2D, a: Agent, selected: boolean) {
  const moving = a.path.length > 0; const bob = moving ? Math.sin(a.phase * 2) * 1.5 : a.state === 'WORKING' ? Math.sin(a.phase * 0.5) * 0.6 : 0;
  const x = a.x, y = a.y + bob;
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(x, a.y + 11, 10, 4, 0, 0, 7); c.fill();
  if (moving) { const s = Math.sin(a.phase * 2) * 4; c.fillStyle = '#2b2d3a'; c.fillRect(x - 5, y + 6, 4, 6 + s * 0.4); c.fillRect(x + 1, y + 6, 4, 6 - s * 0.4); }
  c.fillStyle = a.color; rr(c, x - 9, y - 5, 18, 15, 6); c.fill();
  if (a.isCEO) { c.fillStyle = '#fff'; c.fillRect(x - 1.5, y - 4, 3, 10); c.fillStyle = '#c0392b'; c.fillRect(x - 1, y - 3, 2, 8); }
  c.fillStyle = '#f1c9a0'; c.beginPath(); c.arc(x, y - 9, 8, 0, 7); c.fill();
  c.fillStyle = a.hair; c.beginPath(); c.arc(x, y - 11, 8, Math.PI, 0); c.fill();
  c.fillStyle = '#222'; c.fillRect(x + (a.facing > 0 ? 1 : -4), y - 10, 2, 2); c.fillRect(x + (a.facing > 0 ? 4 : -1), y - 10, 2, 2);
  // badge
  const stars = a.isCEO ? 3 : a.level + 1; c.fillStyle = a.level === 2 || a.isCEO ? '#ffd24a' : a.level === 1 ? '#c0c8d8' : '#c58a5a';
  c.font = '9px sans-serif'; c.fillText('★'.repeat(stars), x - stars * 4, y + 22);
  if (selected) { c.strokeStyle = '#ffdf5a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 2, 17, 0, 7); c.stroke(); }
  // name + status
  c.font = '700 9px system-ui'; c.textAlign = 'center'; c.fillStyle = '#1b1e2b';
  const nm = a.name.split(' ')[0]; c.fillStyle = 'rgba(255,255,255,0.85)'; const tw = c.measureText(nm).width; rr(c, x - tw / 2 - 3, y - 32, tw + 6, 11, 4); c.fill(); c.fillStyle = '#1b1e2b'; c.fillText(nm, x, y - 23.5);
  c.font = '14px system-ui'; c.fillText(a.icon, x, y - 36);
  if (a.promoReady) { c.font = '12px system-ui'; c.fillText('⬆️', x + 14, y - 28); }
  if (a.state === 'WORKING' && a.progress > 0 && a.progress < 1 && !a.isCEO) { c.fillStyle = 'rgba(0,0,0,0.45)'; rr(c, x - 14, y + 24, 28, 5, 2); c.fill(); c.fillStyle = '#4ade80'; rr(c, x - 14, y + 24, 28 * a.progress, 5, 2); c.fill(); }
  c.textAlign = 'left';
}

function drawBubble(c: CanvasRenderingContext2D, a: Agent) {
  if (!a.bubble) return;
  c.font = '11px system-ui'; const lines = wrap(c, a.bubble.text, 150); const w = Math.max(...lines.map(l => c.measureText(l).width)) + 14, h = lines.length * 13 + 9;
  let bx = a.x - w / 2; bx = Math.max(2, Math.min(W * TS - w - 2, bx)); const by = Math.max(2, a.y - 50 - h);
  c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = 1.2; rr(c, bx, by, w, h, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(a.x - 4, by + h); c.lineTo(a.x, by + h + 6); c.lineTo(a.x + 4, by + h); c.fillStyle = '#fff'; c.fill();
  c.fillStyle = '#111'; lines.forEach((l, i) => c.fillText(l, bx + 7, by + 15 + i * 13));
}

export function render(c: CanvasRenderingContext2D, sim: Sim, selectedId: string | null) {
  c.clearRect(0, 0, W * TS, H * TS);
  drawStatic(c, sim);
  const sorted = [...sim.agents].sort((a, b) => a.y - b.y);
  for (const a of sorted) drawAgent(c, a, a.id === selectedId);
  for (const a of sorted) drawBubble(c, a);
  if (sim.paused) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, W * TS, H * TS); c.fillStyle = '#fff'; c.font = '700 28px system-ui'; c.textAlign = 'center'; c.fillText('⏸ PAUSED', W * TS / 2, H * TS / 2); c.textAlign = 'left'; }
  void LEVELS;
}

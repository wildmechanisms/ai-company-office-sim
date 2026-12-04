export type AgentState = 'IDLE' | 'WALKING' | 'WORKING' | 'MEETING' | 'REPORTING';
export const LEVELS = ['Junior', 'Mid', 'Senior'] as const;
export const XP_TO_NEXT = [100, 250, Infinity];
export const SPEED_MULT = [1, 1.3, 1.7];
export const HIRE_COST = [1500, 3000, 5000];
export const PROMO_COST = [1000, 2000, 0];
export const TASK_PAY = [300, 450, 650];
export type Complexity = 'basic' | 'standard' | 'advanced';
export const COMPLEXITY_LEVEL: Record<Complexity, number> = { basic: 0, standard: 0, advanced: 1 };

export interface Task {
  id: string; title: string; description: string; role: string; complexity: Complexity; say: string;
  assigneeId: string | null; status: 'queued' | 'assigned' | 'working' | 'review' | 'revision' | 'done';
  revisions: number; feedback?: string; output?: string;
  simulated?: boolean; // true when Live API Mode fell back to a simulated answer; not a live result
}
export interface Deliverable { id: string; title: string; author: string; role: string; content: string; time: string; kind: 'task' | 'final'; version: number; simulated?: boolean }
export interface LogEntry { id: number; time: string; kind: 'meeting' | 'task' | 'system' | 'ceo' | 'error'; who: string; text: string }
export interface Agent {
  id: string; name: string; role: string; level: number; xp: number; systemPrompt: string; isCEO: boolean;
  deskId: number | null; x: number; y: number; path: { x: number; y: number }[]; state: AgentState; icon: string;
  bubble: { text: string; until: number } | null; memory: string[]; completed: string[]; progress: number;
  taskId: string | null; queue: string[]; color: string; hair: string; phase: number; facing: number; promoReady: boolean; sitting: boolean;
}
export interface Approval { id: string; kind: 'plan' | 'hire'; text: string; cost: number; resolve: (ok: boolean) => void; role?: string }
export interface LLMConfig { mode: 'demo' | 'live'; provider: 'openai' | 'anthropic'; baseUrl: string; model: string; apiKey: string }

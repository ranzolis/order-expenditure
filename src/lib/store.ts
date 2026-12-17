import { useEffect, useState } from 'preact/hooks';

export interface PlayerState {
  name: string;
  /** Orders available in this Turn (set during the Tactical Phase). */
  orders: number;
  /** Orders already spent this Turn. */
  spent: number;
  /** Command Tokens available. */
  tokens: number;
}

export interface LogEntry {
  id: number;
  label: string;
  round: number;
  turn: number;
}

export interface DiceRoll {
  id: number;
  roll: number;
  mod: number;
  label: string;
}

export interface WizardState {
  open: boolean;
  step: number;
  aroDeclared: boolean;
}

export interface GameState {
  version: 1;
  /** true once the pre-game setup has been completed at least once */
  started: boolean;
  /** round number, starting at 1 */
  round: number;
  /** index into players of the Active Player */
  activeIdx: 0 | 1;
  /** players[0] takes the first Turn of every Round */
  players: [PlayerState, PlayerState];
  phase: 'tactical' | 'impetuous' | 'orders' | 'states' | 'end';
  checks: Record<string, boolean>;
  wizard: WizardState;
  log: LogEntry[];
  dice: DiceRoll[];
  nextId: number;
}

const KEY = 'oe:v1';

function fresh(): GameState {
  return {
    version: 1,
    started: false,
    round: 1,
    activeIdx: 0,
    players: [
      { name: 'Player 1', orders: 10, spent: 0, tokens: 1 },
      { name: 'Player 2', orders: 10, spent: 0, tokens: 1 },
    ],
    phase: 'tactical',
    checks: {},
    wizard: { open: false, step: 0, aroDeclared: false },
    log: [],
    dice: [],
    nextId: 1,
  };
}

function load(): GameState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GameState;
      if (parsed && parsed.version === 1 && parsed.players) {
        return { ...fresh(), ...parsed, wizard: { ...fresh().wizard, ...(parsed.wizard || {}) } };
      }
    }
  } catch {
    /* corrupted storage: start fresh */
  }
  return fresh();
}

let state: GameState = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable: ignore */
  }
}

export function getGame(): GameState {
  return state;
}

export function setGame(fn: (s: GameState) => GameState) {
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

export function useGame(): GameState {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((x) => x + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state;
}

// ------------------------------- actions ---------------------------------

export function patchPlayer(idx: 0 | 1, patch: Partial<PlayerState>) {
  setGame((s) => {
    const players = [...s.players] as [PlayerState, PlayerState];
    players[idx] = { ...players[idx], ...patch };
    return { ...s, players };
  });
}

export function setPhase(phase: GameState['phase']) {
  setGame((s) => ({ ...s, phase }));
}

export function toggleCheck(id: string) {
  setGame((s) => ({ ...s, checks: { ...s.checks, [id]: !s.checks[id] } }));
}

export function addLog(label: string) {
  setGame((s) => ({
    ...s,
    nextId: s.nextId + 1,
    log: [{ id: s.nextId, label, round: s.round, turn: s.activeIdx + 1 }, ...s.log].slice(0, 30),
  }));
}

/** Spend an Order of the Active Player and open the Order Expenditure wizard. */
export function spendOrder() {
  setGame((s) => {
    const p = s.players[s.activeIdx];
    if (p.spent >= p.orders) return s;
    const players = [...s.players] as [PlayerState, PlayerState];
    players[s.activeIdx] = { ...p, spent: p.spent + 1 };
    return {
      ...s,
      players,
      nextId: s.nextId + 1,
      log: [
        { id: s.nextId, label: `Order #${p.spent + 1} spent`, round: s.round, turn: s.activeIdx + 1 },
        ...s.log,
      ].slice(0, 30),
      phase: 'orders',
      wizard: { open: true, step: 0, aroDeclared: false },
    };
  });
}

export function refundOrder() {
  setGame((s) => {
    const p = s.players[s.activeIdx];
    if (p.spent <= 0) return s;
    const players = [...s.players] as [PlayerState, PlayerState];
    players[s.activeIdx] = { ...p, spent: p.spent - 1 };
    return { ...s, players };
  });
}

export function updateWizard(patch: Partial<WizardState>) {
  setGame((s) => ({ ...s, wizard: { ...s.wizard, ...patch } }));
}

export function closeWizard() {
  setGame((s) => ({ ...s, wizard: { ...s.wizard, open: false } }));
}

/** Finish the current Order (apply Guts Roll etc.) and go back to the tracker. */
export function finishOrder(note?: string) {
  setGame((s) => {
    const log = s.log.slice();
    if (note && log.length > 0) log[0] = { ...log[0], label: `${log[0].label} · ${note}` };
    return { ...s, log, wizard: { open: false, step: 0, aroDeclared: false } };
  });
}

/** Move to the next step of the Player Turn, resetting counters when a new Turn starts. */
export function nextPhase() {
  setGame((s) => {
    if (s.phase === 'tactical') return { ...s, phase: 'impetuous' };
    if (s.phase === 'impetuous') return { ...s, phase: 'orders' };
    if (s.phase === 'orders') return { ...s, phase: 'states' };
    if (s.phase === 'states') return { ...s, phase: 'end' };
    // end of turn -> next player, or next round
    const nextIdx: 0 | 1 = s.activeIdx === 0 ? 1 : 0;
    const round = nextIdx === 0 ? s.round + 1 : s.round;
    return {
      ...s,
      activeIdx: nextIdx,
      round,
      phase: 'tactical',
      checks: {},
      players: s.players.map((p) => ({ ...p, spent: 0 })) as [PlayerState, PlayerState],
    };
  });
}

export function prevPhase() {
  setGame((s) => {
    const order: GameState['phase'][] = ['tactical', 'impetuous', 'orders', 'states', 'end'];
    const i = order.indexOf(s.phase);
    if (i > 0) return { ...s, phase: order[i - 1] };
    // back into the previous turn
    const prevIdx: 0 | 1 = s.activeIdx === 0 ? 1 : 0;
    const round = prevIdx === 1 ? Math.max(1, s.round - 1) : s.round;
    if (s.round === 1 && s.activeIdx === 0) return s;
    return { ...s, activeIdx: prevIdx, round, phase: 'end', checks: {} };
  });
}

export function startGame(firstActive: 0 | 1) {
  setGame((s) => ({ ...s, started: true, round: 1, activeIdx: firstActive, phase: 'tactical', checks: {} }));
}

export function newGame(keepNames: boolean) {
  setGame((s) => {
    const f = fresh();
    if (keepNames) {
      f.players[0].name = s.players[0].name;
      f.players[1].name = s.players[1].name;
    }
    return f;
  });
}

export function rollDie(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return (a[0] % 20) + 1;
  }
  return Math.floor(Math.random() * 20) + 1;
}

export function addRoll(label: string, mod: number) {
  const roll = rollDie();
  setGame((s) => ({
    ...s,
    nextId: s.nextId + 1,
    dice: [{ id: s.nextId, roll, mod, label }, ...s.dice].slice(0, 12),
  }));
}

export function clearDice() {
  setGame((s) => ({ ...s, dice: [] }));
}

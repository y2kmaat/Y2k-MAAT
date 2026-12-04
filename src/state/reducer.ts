import type { AppData, Contribution, Meeting, SavedCard, SavingsGoal, Settings, Transaction } from './types';
import { emptyData, sanitize } from '../lib/storage';
import { sampleRecords } from '../lib/sample';

export type Action =
  | { type: 'tx/upsert'; tx: Transaction }
  | { type: 'tx/delete'; id: string }
  | { type: 'goal/upsert'; goal: SavingsGoal }
  | { type: 'goal/delete'; id: string }
  | { type: 'goal/contribute'; goalId: string; contribution: Contribution }
  | { type: 'goal/uncontribute'; goalId: string; contributionId: string }
  | { type: 'card/upsert'; card: SavedCard }
  | { type: 'card/delete'; id: string }
  | { type: 'meeting/upsert'; meeting: Meeting }
  | { type: 'meeting/delete'; id: string }
  | { type: 'meeting/toggleItem'; meetingId: string; itemId: string }
  | { type: 'settings/update'; settings: Partial<Settings> }
  | { type: 'sample/load'; ref?: string }
  | { type: 'sample/remove' }
  | { type: 'data/replace'; data: unknown }
  | { type: 'data/reset' };

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [item, ...list];
  const next = list.slice();
  next[i] = item;
  return next;
}

const without = <T extends { id: string }>(list: T[], id: string) => list.filter((x) => x.id !== id);
const real = <T extends { sample?: boolean }>(list: T[]) => list.filter((x) => !x.sample);

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'tx/upsert':
      return { ...state, transactions: upsert(state.transactions, action.tx) };
    case 'tx/delete':
      return { ...state, transactions: without(state.transactions, action.id) };
    case 'goal/upsert':
      return { ...state, goals: upsert(state.goals, action.goal) };
    case 'goal/delete':
      return { ...state, goals: without(state.goals, action.id) };
    case 'goal/contribute':
      return {
        ...state,
        goals: state.goals.map((g) => (g.id === action.goalId ? { ...g, contributions: [...g.contributions, action.contribution] } : g)),
      };
    case 'goal/uncontribute':
      return {
        ...state,
        goals: state.goals.map((g) => (g.id === action.goalId ? { ...g, contributions: g.contributions.filter((c) => c.id !== action.contributionId) } : g)),
      };
    case 'card/upsert':
      return { ...state, cards: upsert(state.cards, action.card) };
    case 'card/delete':
      return { ...state, cards: without(state.cards, action.id) };
    case 'meeting/upsert':
      return { ...state, meetings: upsert(state.meetings, action.meeting) };
    case 'meeting/delete':
      return { ...state, meetings: without(state.meetings, action.id) };
    case 'meeting/toggleItem':
      return {
        ...state,
        meetings: state.meetings.map((m) =>
          m.id === action.meetingId ? { ...m, actionItems: m.actionItems.map((a) => (a.id === action.itemId ? { ...a, done: !a.done } : a)) } : m,
        ),
      };
    case 'settings/update':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'sample/load': {
      const s = sampleRecords(action.ref);
      const base = { ...state, transactions: real(state.transactions), goals: real(state.goals), cards: real(state.cards), meetings: real(state.meetings) };
      return {
        ...base,
        transactions: [...base.transactions, ...s.transactions],
        goals: [...base.goals, ...s.goals],
        cards: [...base.cards, ...s.cards],
        meetings: [...base.meetings, ...s.meetings],
      };
    }
    case 'sample/remove':
      return { ...state, transactions: real(state.transactions), goals: real(state.goals), cards: real(state.cards), meetings: real(state.meetings) };
    case 'data/replace':
      return sanitize(action.data);
    case 'data/reset':
      return emptyData();
  }
}

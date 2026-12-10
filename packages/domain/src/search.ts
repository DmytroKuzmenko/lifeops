import { toMs } from './instant';
import type { Execution, Task } from './types';

const DAY_MS = 86_400_000;

/** Minimum normalized query length before results are shown (V0-SCOPE F3). */
export const MIN_QUERY_LENGTH = 2;

/** Ranking weights from DOMAIN-MODEL → Search ranking. Tuned with real usage later. */
export const RANKING = {
  frequencyWeight: 0.5,
  recencyWeight: 0.5,
  recencyDecayDays: 7,
  usageWindowDays: 30,
  aliasPenalty: 0.95,
} as const;

export interface TaskUsage {
  /** Completed executions within the usage window. */
  count: number;
  /** Most recent use: completion, or the latest segment start of an open execution. */
  lastUsedMs: number;
}

export interface SearchResult {
  task: Task;
  /** Text match quality, 0..1. */
  relevance: number;
  /** Relevance boosted by frequency and recency. */
  score: number;
}

/** Case-, accent- and whitespace-insensitive form used for matching. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * How well `query` matches `candidate`, from 0 (no match) to 1 (exact).
 * Every query word must match some candidate word: exactly, as a prefix, as a substring,
 * or within a small edit distance (typos, including swapped letters).
 */
export function textRelevance(query: string, candidate: string): number {
  const q = normalizeText(query);
  const c = normalizeText(candidate);
  if (!q || !c) return 0;
  if (q === c) return 1;

  const words = c.split(' ');
  let total = 0;
  for (const token of q.split(' ')) {
    const score = tokenScore(token, words);
    if (score === 0) return 0;
    total += score;
  }
  const relevance = (total / q.split(' ').length) * 0.95;
  return c.startsWith(q) ? Math.max(relevance, 0.9) : relevance;
}

function tokenScore(token: string, words: readonly string[]): number {
  const allowedEdits = token.length < 4 ? 0 : token.length < 8 ? 1 : 2;
  let best = 0;
  for (const word of words) {
    let score = 0;
    if (word === token) score = 1;
    else if (word.startsWith(token)) score = 0.85;
    else if (word.includes(token)) score = 0.7;
    else if (allowedEdits > 0) {
      const distance = Math.min(
        editDistance(token, word),
        editDistance(token, word.slice(0, token.length)),
      );
      if (distance <= allowedEdits) score = 0.55 - 0.1 * (distance - 1);
    }
    best = Math.max(best, score);
  }
  return best;
}

/** Optimal string alignment distance: insertions, deletions, substitutions and adjacent swaps. */
function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  const at = (i: number, j: number) => d[i]?.[j] ?? Number.POSITIVE_INFINITY;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, at(i - 2, j - 2) + 1);
      }
      d[i]![j] = value;
    }
  }
  return at(a.length, b.length);
}

/** Usage statistics per task id, derived from execution history. */
export function computeUsage(
  executions: readonly Execution[],
  nowMs: number,
  windowDays: number = RANKING.usageWindowDays,
): Map<string, TaskUsage> {
  const windowStart = nowMs - windowDays * DAY_MS;
  const usage = new Map<string, TaskUsage>();
  for (const execution of executions) {
    if (execution.deletedAt !== null) continue;
    const usedAt = toMs(
      execution.completedAt ?? execution.segments.at(-1)?.start ?? execution.createdAt,
    );
    const entry = usage.get(execution.taskId) ?? { count: 0, lastUsedMs: usedAt };
    if (execution.status === 'completed' && usedAt >= windowStart && usedAt <= nowMs) {
      entry.count += 1;
    }
    entry.lastUsedMs = Math.max(entry.lastUsedMs, usedAt);
    usage.set(execution.taskId, entry);
  }
  return usage;
}

/** Ranked search over active tasks: text relevance × (1 + frequency + recency boosts). */
export function searchTasks(
  query: string,
  tasks: readonly Task[],
  usage: ReadonlyMap<string, TaskUsage>,
  nowMs: number,
): SearchResult[] {
  if (normalizeText(query).length < MIN_QUERY_LENGTH) return [];
  const boost = usageBoost(usage, nowMs);
  return tasks
    .filter(isActive)
    .map((task) => {
      const relevance = Math.max(
        textRelevance(query, task.title),
        ...task.aliases.map((alias) => textRelevance(query, alias) * RANKING.aliasPenalty),
      );
      const { frequency, recency } = boost(task.id);
      const score =
        relevance * (1 + RANKING.frequencyWeight * frequency + RANKING.recencyWeight * recency);
      return { task, relevance, score };
    })
    .filter((result) => result.relevance > 0)
    .sort((a, b) => b.score - a.score || byTitle(a.task, b.task));
}

/** Home-screen "Recent / frequent": used, active, non-favorite tasks (D-024). */
export function recentTasks(
  tasks: readonly Task[],
  usage: ReadonlyMap<string, TaskUsage>,
  nowMs: number,
  limit = 8,
): Task[] {
  const boost = usageBoost(usage, nowMs);
  return tasks
    .filter((task) => isActive(task) && !task.isFavorite && usage.has(task.id))
    .map((task) => {
      const { frequency, recency } = boost(task.id);
      return { task, score: frequency + recency };
    })
    .sort((a, b) => b.score - a.score || byTitle(a.task, b.task))
    .slice(0, limit)
    .map((item) => item.task);
}

function usageBoost(usage: ReadonlyMap<string, TaskUsage>, nowMs: number) {
  const maxCount = Math.max(0, ...[...usage.values()].map((u) => u.count));
  return (taskId: string) => {
    const entry = usage.get(taskId);
    if (!entry) return { frequency: 0, recency: 0 };
    const ageDays = Math.max(0, nowMs - entry.lastUsedMs) / DAY_MS;
    return {
      frequency: maxCount > 0 ? entry.count / maxCount : 0,
      recency: Math.exp(-ageDays / RANKING.recencyDecayDays),
    };
  };
}

function isActive(task: Task): boolean {
  return task.archivedAt === null && task.deletedAt === null;
}

function byTitle(a: Task, b: Task): number {
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

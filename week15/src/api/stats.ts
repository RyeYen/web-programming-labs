import { apiRequest } from './todos';
import type { RequestOptions } from './todos';

export interface Stats {
  total: number;
  active: number;
  completed: number;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function isStats(value: unknown): value is Stats {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return isCount(record.total) && isCount(record.active) && isCount(record.completed);
}

export async function fetchStats(options: RequestOptions = {}): Promise<Stats> {
  return apiRequest('/stats', { method: 'GET' }, options, isStats);
}

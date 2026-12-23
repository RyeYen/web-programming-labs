import { useCallback, useEffect, useState } from 'react';
import { describeApiError, isAbortError } from '../api/todos';
import { fetchStats } from '../api/stats';
import type { Stats } from '../api/stats';

export interface UseStatsResult {
  stats: Stats | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

// 与 useTodos 独立的第二个 Hook：自己的 loading / error / data、自己的请求与取消。
// /api/stats 失败只影响统计区域，不影响任务列表。
export function useStats(): UseStatsResult {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchStats({ signal: controller.signal });
        if (controller.signal.aborted) return;
        setStats(data);
      } catch (err: unknown) {
        if (controller.signal.aborted || isAbortError(err)) return;
        setError(describeApiError(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [version]);

  const reload = useCallback((): void => {
    setVersion((value) => value + 1);
  }, []);

  return { stats, loading, error, reload };
}

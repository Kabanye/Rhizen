import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from "react";

type ResourceState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => () => void;
  retry: () => () => void;
  setData: Dispatch<SetStateAction<T | null>>;
};

/**
 * Fetch data with three explicit states — loading / error / data.
 * Retry via `reload()` or `retry()`. Re-fetches when `deps` change.
 *
 * Usage:
 *   const { data, loading, error, reload, retry, setData } = useResource(
 *     () => api.get("/analyses/").then(r => r.data),
 *     []
 *   );
 */
export function useResource<T>(
  fetcher: () => Promise<T>,
  deps: React.DependencyList = []
): ResourceState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableFetcher = useCallback(fetcher, deps);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    stableFetcher()
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((e: any) => {
        if (cancelled) return;
        const status = e?.response?.status;
        if (status === undefined) {
          setError("Can't reach the server. Check your connection and try again.");
        } else if (status === 401) {
          setError("Your session expired. Please sign in again.");
        } else if (status >= 500) {
          setError("The server had a problem. Try again in a moment.");
        } else {
          setError(`Could not load data (${status}). Try again.`);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [stableFetcher]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  return {
    data,
    loading,
    error,
    reload: load,
    retry: load,
    setData,
  };
}
import { useCallback, useEffect, useRef, useState } from "react";

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: unknown;
  reload: () => void;
}

/**
 * Base hook for async data fetching with loading, error, and reload states.
 * Other domain hooks (useMyRequests, useMyBalance, etc.) build on this.
 * 
 * IMPORTANT: The asyncFn must be memoized with useCallback in the caller,
 * or it will cause infinite loops. Example:
 * 
 * @example
 * ```tsx
 * const fetchData = useCallback(
 *   () => leaveService.getMyRequests({ status, year }),
 *   [status, year]
 * );
 * const { data, loading, error, reload } = useAsync(fetchData);
 * ```
 * 
 * @param asyncFn - Memoized async function that returns data
 * @param skip - If true, don't execute on mount or when asyncFn changes
 */
export function useAsync<T>(
  asyncFn: () => Promise<T>,
  skip = false,
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState<unknown>(null);
  const mountedRef = useRef(true);

  const execute = useCallback(async () => {
    if (skip) return;

    setLoading(true);
    setError(null);

    try {
      const result = await asyncFn();
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err);
        setData(null);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [skip, asyncFn]);

  useEffect(() => {
    mountedRef.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    execute();
    return () => {
      mountedRef.current = false;
    };
  }, [execute]);

  const reload = useCallback(() => {
    execute();
  }, [execute]);

  return { data, loading, error, reload };
}

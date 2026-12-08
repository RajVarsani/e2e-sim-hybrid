import { useCallback, useEffect, useState } from "react";

export function usePoll<T>(fn: () => Promise<T>, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const run = useCallback(() => fn().then(setData).catch((e) => setError(e)), [fn]);
  useEffect(() => { run(); const t = setInterval(run, ms); return () => clearInterval(t); }, [run, ms]);
  return { data, error, refresh: run };
}

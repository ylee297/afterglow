import { useEffect, useState } from 'react'

/** Re-renders every `ms` milliseconds (for countdown text); never used per frame. */
export function useTick(ms: number): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setN((v) => v + 1), ms)
    return () => clearInterval(id)
  }, [ms])
  return n
}

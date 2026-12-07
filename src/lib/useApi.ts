import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'

export type ApiState<T> = {
  data: T | undefined
  error: Error | undefined
  loading: boolean
  /** Load again, keeping the current data on screen while it loads. */
  reload: () => void
  /** Replace the data locally, e.g. with the result of a mutation. */
  setData: (data: T) => void
}

/**
 * Load data from the API when the component mounts or `deps` change.
 * Responses that arrive after the component moved on are ignored.
 */
export function useApi<T>(load: () => Promise<T>, deps: DependencyList): ApiState<T> {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<Error | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [nonce, setNonce] = useState(0)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let live = true
    setLoading(true)
    setError(undefined)
    loadRef.current().then(
      (d) => {
        if (!live) return
        setData(d)
        setLoading(false)
      },
      (e: unknown) => {
        if (!live) return
        setError(e instanceof Error ? e : new Error(String(e)))
        setLoading(false)
      },
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { data, error, loading, reload, setData }
}

/** Run `fn` every `ms` milliseconds while `active` is true. */
export function useInterval(fn: () => void, ms: number, active: boolean) {
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => fnRef.current(), ms)
    return () => clearInterval(t)
  }, [ms, active])
}

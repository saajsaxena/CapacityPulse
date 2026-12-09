
import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../services/api'

/** Runs an async loader on mount (and whenever deps change) and exposes loading / error / reload. */
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({
    data: null,
    loading: true,
    error: null,
  })

  const alive = useRef(true)

  useEffect(() => {
    alive.current = true

    return () => {
      alive.current = false
    }
  }, [])

  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }))

    try {
      const data = await loader()

      if (alive.current) {
        setState({ data, loading: false, error: null })
      }
    } catch (err) {
      if (alive.current) {
        setState({
          data: null,
          loading: false,
          error: errorMessage(err),
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    run()
  }, [run])

  return { ...state, reload: run }
}

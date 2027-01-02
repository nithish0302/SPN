import { useEffect, useEffectEvent } from 'react'

// Load once per screen key. Skip a pending load when Strict Mode remounts
// the screen or the user navigates away before the request starts.
export function useScreenLoad(load, key = null) {
  const start = useEffectEvent(load)
  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) start(controller.signal)
    })
    return () => controller.abort()
  }, [key])
}

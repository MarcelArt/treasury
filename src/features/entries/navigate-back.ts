import { useCallback } from 'react'
import { useRouter } from '@tanstack/react-router'

/**
 * Leaves an entry screen: back to wherever the person came from (Home, a
 * wallet, History), or Home when the screen was opened directly.
 */
export function useNavigateBack(): () => void {
  const router = useRouter()
  return useCallback(() => {
    if (router.history.canGoBack()) router.history.back()
    else void router.navigate({ to: '/' })
  }, [router])
}

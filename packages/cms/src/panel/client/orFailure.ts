import { unstable_rethrow } from 'next/navigation'

export const NETWORK_ERROR = 'errors.network' as const

// An action that never answers fails like a refused one; Next's own errors (a redirect) still reach the router.
export const orFailure = async <T, F>(call: Promise<T>, failure: F): Promise<T | F> => {
  try {
    return await call
  } catch (error) {
    unstable_rethrow(error)
    return failure
  }
}

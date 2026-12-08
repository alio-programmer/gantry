import type { StarterApi } from '@shared/types'

declare global {
  interface Window {
    starter: StarterApi
  }
}

export {}

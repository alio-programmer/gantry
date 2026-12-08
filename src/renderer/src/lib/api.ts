import type { StarterApi } from '@shared/types'
import { createMockApi } from './mock'

const params = new URLSearchParams(window.location.search)
const demoParam = params.get('demo')
const injected = (window as Window & { starter?: StarterApi }).starter

export const isDemo = Boolean(demoParam) || !injected
export const initialView = params.get('view')
export const initialProjectId = params.get('project')
export const api: StarterApi = demoParam
  ? createMockApi(demoParam)
  : (injected ?? createMockApi('1'))

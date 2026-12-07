import type { EvergrowApi } from './client'
import { mockApi } from './mock/mockApi'

/**
 * The API the whole app uses.
 *
 * Today this is the in-memory mock. When the FastAPI back end is ready, add an
 * implementation of `EvergrowApi` that calls its REST endpoints (see the notes on each
 * method in `client.ts`) and export it here instead. No screen needs to change.
 */
export const api: EvergrowApi = mockApi

export type { EvergrowApi } from './client'
export * from './types'

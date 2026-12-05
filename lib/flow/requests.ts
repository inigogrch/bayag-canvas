import type { z } from 'zod'
import { copy } from '@/content/copy'
import {
  apiErrorSchema,
  readingResponseSchema,
  type CardRequest,
  type ReadingRequest,
  type ReadingResponse,
} from '@/lib/contracts/api'
import { tasteCardSchema, type TasteCard } from '@/lib/contracts/taste-card'

// What a call to the server comes back as: the parsed body, or a message a person can read.
export type Reply<T> = { ok: true; value: T } | { ok: false; message: string }

async function postJson<T>(url: string, body: unknown, schema: z.ZodType<T>): Promise<Reply<T>> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, message: copy.errors.network }
  }
  // A body that is not JSON (a proxy's HTML page, a cut-off reply) is never shown as a parse error.
  const json: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const error = apiErrorSchema.safeParse(json)
    const message = error.success ? error.data.error.message.trim() : ''
    return { ok: false, message: message || copy.errors.unexpected }
  }
  const parsed = schema.safeParse(json)
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, message: copy.errors.unexpected }
}

export function postCard(request: CardRequest): Promise<Reply<TasteCard>> {
  return postJson('/api/card', request, tasteCardSchema)
}

export function postReading(request: ReadingRequest): Promise<Reply<ReadingResponse>> {
  return postJson('/api/card/reading', request, readingResponseSchema)
}

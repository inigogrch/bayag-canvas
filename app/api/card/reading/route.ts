import { getCatalog } from '@/lib/art/catalog'
import { apiError, readingRequestSchema, type ReadingResponse } from '@/lib/contracts/api'
import { buildPalette } from '@/lib/card/palette'
import { ReadingError, writeReading } from '@/lib/card/reading'
import { flowConfig } from '@/components/flow/flow.config'
import { copy } from '@/content/copy'

// The reading has 25 seconds across both attempts; this leaves room to answer after it.
// No `runtime` export: with Cache Components on, routes always run on Node, which the SDK needs
// to read an `ant auth login` sign-in from disk.
export const maxDuration = 30

const UNREADABLE = 'The request for the written note could not be read. Please try again.'

// Writes the card's name, note and traits, and picks its font pairing, from the chosen pieces.
// Only piece ids are read from the body: names the sender typed are never passed on.
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(apiError(UNREADABLE), { status: 400 })
  }

  const parsed = readingRequestSchema.safeParse(body)
  if (!parsed.success) {
    // The piece list carries messages written for people; anything else, including a piece id that is
    // not text at all, is a malformed request.
    const issue = parsed.error.issues[0]
    const written = issue.path[0] === 'pieces' && !(issue.code === 'invalid_type' && issue.path.length > 1)
    return Response.json(apiError(written ? issue.message : UNREADABLE), { status: 400 })
  }

  const catalog = getCatalog()
  if (catalog.total === 0) {
    return Response.json(apiError(copy.errors.catalogNotBuilt), { status: 503 })
  }
  const pieces = catalog.byIds(parsed.data.pieces)
  if (pieces.length < parsed.data.pieces.length) {
    return Response.json(apiError('Some of the pieces you chose are no longer in the museum. Pick again.'), { status: 400 })
  }

  try {
    const result: ReadingResponse = await writeReading(pieces, buildPalette(pieces, flowConfig.cardGround), new URL(request.url).origin)
    return Response.json(result)
  } catch (error) {
    if (error instanceof ReadingError) return Response.json(apiError(error.message), { status: error.status })
    throw error
  }
}

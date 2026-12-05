import { getCatalog } from '@/lib/art/catalog'
import { apiError, cardRequestSchema } from '@/lib/contracts/api'
import { buildCard } from '@/lib/card/build'
import { copy } from '@/content/copy'

const UNREADABLE = 'The card request could not be read. Please try again.'

function missingMessage(missing: number, total: number): string {
  if (total === 1) return 'The piece you chose is no longer in the museum. Pick again.'
  return `${missing} of the ${total} pieces you chose ${missing === 1 ? 'is' : 'are'} no longer in the museum. Pick again.`
}

// Turns one to five chosen pieces, and the sender's names and lines, into a card with no reading yet.
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json(apiError(UNREADABLE), { status: 400 })
  }

  const parsed = cardRequestSchema.safeParse(body)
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

  const { pieces: ids, from, to, message } = parsed.data
  const pieces = catalog.byIds(ids)
  if (pieces.length < ids.length) {
    return Response.json(apiError(missingMessage(ids.length - pieces.length, ids.length)), { status: 400 })
  }

  return Response.json(buildCard(pieces, { from, to, message }))
}

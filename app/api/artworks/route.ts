import { z } from 'zod'
import { getCatalog } from '@/lib/art/catalog'
import { apiError } from '@/lib/contracts/api'
import { copy } from '@/content/copy'

const querySchema = z.object({
  page: z.coerce.number({ error: 'Page must be a whole number of 0 or more.' })
    .int('Page must be a whole number of 0 or more.')
    .min(0, 'Page must be a whole number of 0 or more.')
    .default(0),
  size: z.coerce.number({ error: 'Size must be a whole number from 1 to 60.' })
    .int('Size must be a whole number from 1 to 60.')
    .min(1, 'Size must be a whole number from 1 to 60.')
    .max(60, 'Size must be a whole number from 1 to 60.')
    .default(30),
})

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const query = querySchema.safeParse({
    page: params.get('page') ?? undefined,
    size: params.get('size') ?? undefined,
  })
  if (!query.success) {
    return Response.json(apiError(query.error.issues[0].message), { status: 400 })
  }

  const catalog = getCatalog()
  if (catalog.total === 0) {
    return Response.json(apiError(copy.errors.catalogNotBuilt), { status: 503 })
  }
  return Response.json(catalog.page(query.data.page, query.data.size))
}

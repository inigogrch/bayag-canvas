import fs from 'node:fs'
import path from 'node:path'
import { connection } from 'next/server'

// Dev-only: the cards lab saves and lists its settings in components/cards/configs/.
const dir = path.join(process.cwd(), 'components', 'cards', 'configs')
const notFound = () => Response.json({ error: 'Not found' }, { status: 404 })

export async function GET() {
  if (process.env.NODE_ENV === 'production') return notFound()
  await connection()
  try {
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json') && f !== 'keeper.json')
      .map((f) => ({ name: f, mtime: fs.statSync(path.join(dir, f)).mtimeMs, config: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) }))
      .sort((a, b) => b.mtime - a.mtime)
    return Response.json(files)
  } catch (e) {
    return Response.json({ error: `Could not list saved settings: ${String(e)}` }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === 'production') return notFound()
  try {
    const cfg = await request.json()
    const safe = (v: unknown) => String(v).replace(/[^a-z0-9-]/gi, '')
    const name = `${safe(cfg.layout)}-${safe(cfg.artStyle)}-${safe(cfg.seed)}.json`
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, name), JSON.stringify(cfg, null, 2) + '\n')
    return Response.json({ path: `components/cards/configs/${name}` })
  } catch (e) {
    return Response.json({ error: `Could not save: ${String(e)}` }, { status: 400 })
  }
}

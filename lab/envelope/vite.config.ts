import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dir = path.join(here, 'configs')

// Dev-only endpoint: GET lists saved configs, POST writes one to lab/envelope/configs/.
function configsPlugin(): Plugin {
  return {
    name: 'envelope-configs',
    configureServer(server) {
      server.middlewares.use('/__configs', (req, res) => {
        fs.mkdirSync(dir, { recursive: true })
        res.setHeader('content-type', 'application/json')
        if (req.method === 'POST') {
          let body = ''
          req.on('data', (c) => (body += c))
          req.on('end', () => {
            try {
              const cfg = JSON.parse(body)
              const name = `${cfg.mode}-${cfg.stampKind}-${cfg.seed}.json`
              fs.writeFileSync(path.join(dir, name), JSON.stringify(cfg, null, 2) + '\n')
              res.end(JSON.stringify({ path: `lab/envelope/configs/${name}` }))
            } catch (e) {
              res.statusCode = 400
              res.end(JSON.stringify({ error: String(e) }))
            }
          })
          return
        }
        try {
          const files = fs
            .readdirSync(dir)
            .filter((f) => f.endsWith('.json'))
            .map((f) => ({
              name: f,
              mtime: fs.statSync(path.join(dir, f)).mtimeMs,
              config: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')),
            }))
            .sort((a, b) => b.mtime - a.mtime)
          res.end(JSON.stringify(files))
        } catch (e) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: String(e) }))
        }
      })
    },
  }
}

export default defineConfig({ plugins: [react(), configsPlugin()] })

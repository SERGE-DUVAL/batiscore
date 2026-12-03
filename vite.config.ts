import fs from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const racine = path.dirname(fileURLToPath(import.meta.url))

/**
 * En développement (`npm run dev`), sert les fonctions serverless du dossier /api
 * comme le fait Vercel en production : /api/climat → api/climat.ts (export default (req, res)).
 * On reproduit le minimum de l'interface Vercel : req.query, req.body, res.status(), res.json(), res.send().
 */
function apiLocale(): Plugin {
  const TAILLE_MAX = 12 * 1024 * 1024 // photos de fissures encodées en base64

  function lireCorps(req: IncomingMessage): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (req.method === 'GET' || req.method === 'HEAD') return resolve(undefined)
      const morceaux: Buffer[] = []
      let taille = 0
      req.on('data', (c: Buffer) => {
        taille += c.length
        if (taille > TAILLE_MAX) {
          reject(new Error('corps de requête trop volumineux'))
          req.destroy()
          return
        }
        morceaux.push(c)
      })
      req.on('end', () => {
        const texte = Buffer.concat(morceaux).toString('utf8')
        if (!texte) return resolve(undefined)
        const type = String(req.headers['content-type'] ?? '')
        if (type.includes('application/json')) {
          try {
            resolve(JSON.parse(texte))
          } catch {
            resolve(texte)
          }
        } else {
          resolve(texte)
        }
      })
      req.on('error', reject)
    })
  }

  return {
    name: 'batiscore-api-locale',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
        if (!req.url || !req.url.startsWith('/api/')) return next()
        const url = new URL(req.url, 'http://localhost')
        const nom = url.pathname.replace(/^\/api\//, '').replace(/\/+$/, '')
        if (!/^[a-z0-9-]+$/i.test(nom)) return next()
        const fichier = path.join(racine, 'api', `${nom}.ts`)
        if (!fs.existsSync(fichier)) {
          res.statusCode = 404
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ erreur: `fonction /api/${nom} inconnue` }))
          return
        }
        try {
          const module = await server.ssrLoadModule(fichier)
          const handler = module.default as (rq: unknown, rs: unknown) => unknown
          const query: Record<string, string | string[]> = {}
          for (const cle of new Set(url.searchParams.keys())) {
            const valeurs = url.searchParams.getAll(cle)
            query[cle] = valeurs.length > 1 ? valeurs : valeurs[0]
          }
          const corps = await lireCorps(req)
          const requete = Object.assign(req, { query, body: corps, cookies: {} })
          const reponse = Object.assign(res, {
            status(code: number) {
              res.statusCode = code
              return reponse
            },
            json(objet: unknown) {
              if (!res.getHeader('content-type')) res.setHeader('content-type', 'application/json; charset=utf-8')
              res.end(JSON.stringify(objet))
              return reponse
            },
            send(contenu: unknown) {
              if (typeof contenu === 'object' && contenu !== null && !Buffer.isBuffer(contenu)) {
                return reponse.json(contenu)
              }
              res.end(contenu as string | Buffer)
              return reponse
            },
          })
          await handler(requete, reponse)
        } catch (e) {
          server.ssrFixStacktrace(e as Error)
          console.error(`[api locale] /api/${nom} :`, e)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('content-type', 'application/json; charset=utf-8')
          }
          if (!res.writableEnded) res.end(JSON.stringify({ erreur: 'erreur interne de la fonction', detail: String(e) }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Rend ANTHROPIC_API_KEY (fichier .env.local) visible des fonctions /api en développement.
  const env = loadEnv(mode, racine, '')
  if (env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY) {
    process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY
  }
  return {
    base: './',
    // Dossier de cache configurable (plusieurs serveurs de développement en parallèle).
    cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
    plugins: [react(), apiLocale()],
    optimizeDeps: {
      include: ['three', '@react-three/fiber', '@react-three/drei', 'qrcode', 'zustand', 'zustand/middleware', 'lucide-react'],
    },
    build: {
      chunkSizeWarningLimit: 1500,
    },
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  }
})

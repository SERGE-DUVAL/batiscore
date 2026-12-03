/**
 * Textures du jumeau réaliste, dessinées dans un canvas au premier usage (aucun fichier téléchargé).
 * Elles sont mises en cache : une seule création par session, partagée entre les vues.
 */
import * as THREE from 'three'
import { alea } from './outils'

const cache = new Map<string, THREE.Texture>()

interface OptionsTexture {
  repeter?: boolean
  /** Texture de couleur (sRGB) : vrai par défaut. */
  couleur?: boolean
}

function creer(cle: string, largeur: number, hauteur: number, dessiner: (ctx: CanvasRenderingContext2D) => void, o: OptionsTexture = {}): THREE.Texture {
  const deja = cache.get(cle)
  if (deja) return deja
  const canvas = document.createElement('canvas')
  canvas.width = largeur
  canvas.height = hauteur
  const ctx = canvas.getContext('2d')
  if (ctx) dessiner(ctx)
  const tex = new THREE.CanvasTexture(canvas)
  if (o.couleur !== false) tex.colorSpace = THREE.SRGBColorSpace
  if (o.repeter) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
  }
  tex.anisotropy = 4
  tex.needsUpdate = true
  cache.set(cle, tex)
  return tex
}

/** Grain fin (bruit) sur une couleur de fond. */
function grain(ctx: CanvasRenderingContext2D, l: number, h: number, base: [number, number, number], amplitude: number, graine: number, densite = 1) {
  const r = alea(graine)
  const img = ctx.createImageData(l, h)
  for (let i = 0; i < l * h; i++) {
    const n = (r() - 0.5) * amplitude * (r() < densite ? 1 : 0)
    img.data[i * 4] = Math.max(0, Math.min(255, base[0] + n))
    img.data[i * 4 + 1] = Math.max(0, Math.min(255, base[1] + n))
    img.data[i * 4 + 2] = Math.max(0, Math.min(255, base[2] + n))
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
}

/** Façade : enduit clair très légèrement granuleux, joint de panneau préfabriqué, salissures en pied. */
export function textureFacade(): THREE.Texture {
  return creer('facade', 256, 256, (ctx) => {
    grain(ctx, 256, 256, [246, 245, 243], 14, 11)
    // joint vertical discret (panneaux préfabriqués des années 60)
    ctx.fillStyle = 'rgba(0,0,0,0.05)'
    ctx.fillRect(127, 0, 2, 256)
    // coulures et salissures en pied de mur
    const g = ctx.createLinearGradient(0, 190, 0, 256)
    g.addColorStop(0, 'rgba(60,50,40,0)')
    g.addColorStop(1, 'rgba(60,50,40,0.10)')
    ctx.fillStyle = g
    ctx.fillRect(0, 190, 256, 66)
    const r = alea(5)
    for (let i = 0; i < 9; i++) {
      const x = r() * 256
      const lg = ctx.createLinearGradient(0, 0, 0, 60 + r() * 80)
      lg.addColorStop(0, 'rgba(70,60,50,0.06)')
      lg.addColorStop(1, 'rgba(70,60,50,0)')
      ctx.fillStyle = lg
      ctx.fillRect(x, 0, 2 + r() * 3, 140)
    }
  })
}

/** Béton clair des dalles, de l'acrotère et des pilastres. */
export function textureBeton(): THREE.Texture {
  return creer(
    'beton',
    128,
    128,
    (ctx) => {
      grain(ctx, 128, 128, [238, 235, 230], 22, 21)
    },
    { repeter: true },
  )
}

/** Étanchéité bitumée et gravillons du toit-terrasse. */
export function textureToit(): THREE.Texture {
  return creer(
    'toit',
    256,
    256,
    (ctx) => {
      grain(ctx, 256, 256, [200, 198, 194], 70, 31)
      const r = alea(32)
      for (let i = 0; i < 900; i++) {
        const v = 150 + Math.floor(r() * 105)
        ctx.fillStyle = `rgba(${v},${v},${v - 6},0.55)`
        ctx.beginPath()
        ctx.arc(r() * 256, r() * 256, 0.6 + r() * 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      // lés d'étanchéité
      ctx.fillStyle = 'rgba(0,0,0,0.10)'
      for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y, 256, 2)
    },
    { repeter: true },
  )
}

/** Dalles de béton de la cour (joints). */
export function textureDalles(): THREE.Texture {
  return creer(
    'dalles',
    256,
    256,
    (ctx) => {
      grain(ctx, 256, 256, [222, 218, 210], 20, 41)
      const r = alea(42)
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          const v = Math.floor((r() - 0.5) * 16)
          ctx.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 160})`
          ctx.fillRect(i * 64 + 2, j * 64 + 2, 60, 60)
        }
      }
      ctx.fillStyle = 'rgba(90,85,78,0.55)'
      for (let k = 0; k <= 256; k += 64) {
        ctx.fillRect(k - 1, 0, 2, 256)
        ctx.fillRect(0, k - 1, 256, 2)
      }
    },
    { repeter: true },
  )
}

/** Sol (terre, herbe rase) : grain neutre teinté par la couleur du matériau. */
export function textureSol(): THREE.Texture {
  return creer(
    'sol',
    256,
    256,
    (ctx) => {
      grain(ctx, 256, 256, [236, 236, 236], 34, 51)
      const r = alea(52)
      for (let i = 0; i < 140; i++) {
        const v = r() < 0.5 ? 200 : 255
        ctx.fillStyle = `rgba(${v},${v},${v},0.10)`
        ctx.beginPath()
        ctx.ellipse(r() * 256, r() * 256, 4 + r() * 16, 3 + r() * 10, r() * 3, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    { repeter: true },
  )
}

/** Enrobé de la rue. */
export function textureAsphalte(): THREE.Texture {
  return creer(
    'asphalte',
    256,
    256,
    (ctx) => {
      grain(ctx, 256, 256, [92, 96, 100], 40, 61)
    },
    { repeter: true },
  )
}

/** Panneaux d'isolant (c1) : jaune, avec les joints des plaques. */
export function textureIsolant(): THREE.Texture {
  return creer(
    'isolant',
    128,
    128,
    (ctx) => {
      grain(ctx, 128, 128, [250, 204, 72], 26, 71)
      ctx.fillStyle = 'rgba(160,110,10,0.45)'
      for (let k = 0; k <= 128; k += 64) {
        ctx.fillRect(k - 1, 0, 2, 128)
        ctx.fillRect(0, k - 1, 128, 2)
      }
    },
    { repeter: true },
  )
}

/** Halo radial blanc → transparent (soleil, reflets). */
export function textureHalo(): THREE.Texture {
  return creer('halo', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.18, 'rgba(255,255,255,0.85)')
    g.addColorStop(0.45, 'rgba(255,255,255,0.25)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
}

/**
 * Terre argileuse craquelée (sécheresse) : réseau de polygones aux bords sombres sur fond transparent,
 * plus dense près de l'immeuble. Le centre (l'emprise du bâtiment) reste vide.
 */
export function textureBoue(): THREE.Texture {
  return creer('boue', 512, 512, (ctx) => {
    const r = alea(81)
    const n = 18
    const pas = 512 / n
    // sommets d'une grille déformée
    const pts: Array<Array<[number, number]>> = []
    for (let i = 0; i <= n; i++) {
      pts.push([])
      for (let j = 0; j <= n; j++) {
        const bord = i === 0 || j === 0 || i === n || j === n
        pts[i].push([i * pas + (bord ? 0 : (r() - 0.5) * pas * 0.7), j * pas + (bord ? 0 : (r() - 0.5) * pas * 0.7)])
      }
    }
    // plaques de terre (légères variations de teinte)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = 120 + Math.floor(r() * 50)
        ctx.fillStyle = `rgba(${v + 40},${v + 10},${v - 30},0.22)`
        ctx.beginPath()
        ctx.moveTo(...pts[i][j])
        ctx.lineTo(...pts[i + 1][j])
        ctx.lineTo(...pts[i + 1][j + 1])
        ctx.lineTo(...pts[i][j + 1])
        ctx.closePath()
        ctx.fill()
      }
    }
    // craquelures
    ctx.strokeStyle = 'rgba(52,30,14,0.85)'
    ctx.lineCap = 'round'
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        if (i < n) {
          ctx.lineWidth = 1 + r() * 2.2
          ctx.beginPath()
          ctx.moveTo(...pts[i][j])
          ctx.lineTo(...pts[i + 1][j])
          ctx.stroke()
        }
        if (j < n) {
          ctx.lineWidth = 1 + r() * 2.2
          ctx.beginPath()
          ctx.moveTo(...pts[i][j])
          ctx.lineTo(...pts[i][j + 1])
          ctx.stroke()
        }
      }
    }
    // fondu radial : plus marqué autour de l'immeuble, vide au centre et sur les bords
    ctx.globalCompositeOperation = 'destination-in'
    const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 256)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.16, 'rgba(0,0,0,0)')
    g.addColorStop(0.3, 'rgba(0,0,0,1)')
    g.addColorStop(0.62, 'rgba(0,0,0,0.75)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 512)
    ctx.globalCompositeOperation = 'source-over'
  })
}

/** Pelouse (c4) : vert avec un grain d'herbe. */
export function texturePelouse(): THREE.Texture {
  return creer(
    'pelouse',
    128,
    128,
    (ctx) => {
      grain(ctx, 128, 128, [104, 168, 78], 46, 91)
      const r = alea(92)
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(40,110,40,0.35)' : 'rgba(170,215,120,0.3)'
        ctx.fillRect(r() * 128, r() * 128, 1, 2 + r() * 3)
      }
    },
    { repeter: true },
  )
}

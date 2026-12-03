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

// ---------------------------------------------------------------------------
// Usure de l'immeuble (rendu « état de l'immeuble »)
// ---------------------------------------------------------------------------

/** Contour irrégulier (polygone bruité) autour de (cx, cy). */
function tache(ctx: CanvasRenderingContext2D, r: () => number, cx: number, cy: number, rayon: number, sommets = 16, irregularite = 0.38) {
  const phases = [r() * 6.28, r() * 6.28, r() * 6.28]
  ctx.beginPath()
  for (let i = 0; i <= sommets; i++) {
    const a = (i / sommets) * Math.PI * 2
    const k = 1 - irregularite / 2 + irregularite * (0.5 + 0.25 * Math.sin(a * 2 + phases[0]) + 0.15 * Math.sin(a * 5 + phases[1]) + 0.1 * Math.sin(a * 9 + phases[2]))
    const x = cx + Math.cos(a) * rayon * k
    const y = cy + Math.sin(a) * rayon * k
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

/**
 * Écaille de peinture : l'enduit gris apparaît sous la peinture, avec un liseré de peinture soulevée.
 * Fond transparent (découpé par alphaTest).
 */
export function textureEcaille(): THREE.Texture {
  return creer('ecaille', 128, 128, (ctx) => {
    const r = alea(501)
    // liseré de peinture soulevée (clair), un peu plus grand que la tache
    ctx.fillStyle = '#fbf7ef'
    tache(ctx, r, 64, 64, 56, 22, 0.42)
    ctx.fill()
    // ombre portée du liseré
    const r2 = alea(501)
    ctx.fillStyle = '#6f675c'
    tache(ctx, r2, 64, 65, 50, 22, 0.42)
    ctx.fill()
    // enduit à nu
    const r3 = alea(501)
    ctx.fillStyle = '#aaa194'
    tache(ctx, r3, 64, 66, 46, 22, 0.42)
    ctx.fill()
    ctx.save()
    ctx.clip()
    const rg = alea(502)
    for (let i = 0; i < 260; i++) {
      const v = 130 + Math.floor(rg() * 70)
      ctx.fillStyle = `rgba(${v},${v - 6},${v - 14},0.5)`
      ctx.fillRect(rg() * 128, rg() * 128, 1 + rg() * 2, 1 + rg() * 2)
    }
    // restes de peinture au milieu de la tache
    ctx.fillStyle = '#efe7da'
    for (let i = 0; i < 3; i++) {
      tache(ctx, rg, 40 + rg() * 48, 40 + rg() * 48, 5 + rg() * 7, 10, 0.6)
      ctx.fill()
    }
    ctx.restore()
  })
}

/**
 * Remontées d'humidité en pied de façade : bas sombre et verdâtre, auréole de salpêtre ondulée,
 * transparent au-dessus. Se répète en largeur.
 */
export function textureHumidite(): THREE.Texture {
  return creer(
    'humidite',
    256,
    128,
    (ctx) => {
      const l = 256
      const h = 128
      const r = alea(611)
      const img = ctx.createImageData(l, h)
      const ph = [r() * 6.28, r() * 6.28, r() * 6.28]
      for (let x = 0; x < l; x++) {
        const u = (x / l) * Math.PI * 2
        // hauteur de l'auréole (fraction de la hauteur, depuis le bas) : périodique en x pour se répéter sans raccord
        const ligne = 0.62 + 0.13 * Math.sin(u + ph[0]) + 0.08 * Math.sin(3 * u + ph[1]) + 0.04 * Math.sin(7 * u + ph[2])
        for (let y = 0; y < h; y++) {
          const v = 1 - y / (h - 1) // 0 en haut, 1 en bas
          const i = (y * l + x) * 4
          const d = v - (1 - ligne) // > 0 sous l'auréole
          let a = 0
          let c: [number, number, number] = [74, 66, 50]
          if (d > 0) {
            const prof = Math.min(1, d / ligne)
            a = 0.32 + 0.5 * prof
            c = [Math.round(84 - 26 * prof), Math.round(76 - 14 * prof), Math.round(58 - 22 * prof)]
            if (prof > 0.72 && r() < 0.18) c = [70, 86, 46] // mousse
          }
          // auréole de salpêtre (blanchâtre) juste au-dessus de la limite
          const bord = Math.abs(d + 0.025)
          if (bord < 0.03) {
            const k = 1 - bord / 0.03
            c = [Math.round(c[0] + (232 - c[0]) * k), Math.round(c[1] + (226 - c[1]) * k), Math.round(c[2] + (210 - c[2]) * k)]
            a = Math.max(a, 0.55 * k)
          }
          a *= 0.85 + 0.3 * r()
          img.data[i] = c[0]
          img.data[i + 1] = c[1]
          img.data[i + 2] = c[2]
          img.data[i + 3] = Math.round(Math.min(1, a) * 255)
        }
      }
      ctx.putImageData(img, 0, 0)
    },
    { repeter: true },
  )
}

/** Coulures noires (pluie chargée de poussière) : traînées verticales qui s'effacent vers le bas. Se répète en largeur. */
export function textureCoulures(): THREE.Texture {
  return creer(
    'coulures',
    256,
    256,
    (ctx) => {
      const r = alea(733)
      for (let i = 0; i < 46; i++) {
        const x = r() * 256
        const w = 2 + r() * 9
        const longueur = 70 + r() * 186
        const a = 0.18 + r() * 0.42
        const g = ctx.createLinearGradient(0, 0, 0, longueur)
        g.addColorStop(0, `rgba(38,34,30,${a})`)
        g.addColorStop(0.55, `rgba(44,40,34,${a * 0.55})`)
        g.addColorStop(1, 'rgba(44,40,34,0)')
        ctx.fillStyle = g
        // traînée légèrement ondulée
        ctx.beginPath()
        ctx.moveTo(x - w / 2, 0)
        ctx.lineTo(x + w / 2, 0)
        const pas = 16
        for (let y = pas; y <= longueur; y += pas) ctx.lineTo(x + w / 2 * (1 - y / longueur * 0.7) + Math.sin(y * 0.05 + i) * 1.5, y)
        for (let y = longueur; y >= 0; y -= pas) ctx.lineTo(x - w / 2 * (1 - y / longueur * 0.7) + Math.sin(y * 0.05 + i) * 1.5, y)
        ctx.closePath()
        ctx.fill()
        // copie décalée d'une largeur de texture pour la répétition sans raccord
        if (x < 12 || x > 244) {
          ctx.save()
          ctx.translate(x < 12 ? 256 : -256, 0)
          ctx.fill()
          ctx.restore()
        }
      }
      // voile sombre continu juste sous le rebord
      const g = ctx.createLinearGradient(0, 0, 0, 40)
      g.addColorStop(0, 'rgba(40,36,32,0.45)')
      g.addColorStop(1, 'rgba(40,36,32,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 256, 40)
    },
    { repeter: true },
  )
}

/** Toit-terrasse abîmé : cloques du bitume, faïençage, reprises d'étanchéité. Fond transparent. */
export function textureToitAbime(): THREE.Texture {
  return creer('toit-abime', 512, 384, (ctx) => {
    const r = alea(877)
    // reprises d'étanchéité (rapiéçages plus sombres)
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(34,32,30,${0.55 + r() * 0.25})`
      const w = 40 + r() * 90
      const h = 26 + r() * 60
      ctx.save()
      ctx.translate(r() * 512, r() * 384)
      ctx.rotate((r() - 0.5) * 0.3)
      ctx.fillRect(-w / 2, -h / 2, w, h)
      ctx.restore()
    }
    // faïençage (réseau de fines fissures)
    ctx.strokeStyle = 'rgba(24,22,20,0.8)'
    ctx.lineCap = 'round'
    for (let i = 0; i < 26; i++) {
      let x = r() * 512
      let y = r() * 384
      let a = r() * Math.PI * 2
      ctx.lineWidth = 0.8 + r() * 1.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      const n = 6 + Math.floor(r() * 10)
      for (let k = 0; k < n; k++) {
        a += (r() - 0.5) * 1.3
        x += Math.cos(a) * (6 + r() * 12)
        y += Math.sin(a) * (6 + r() * 12)
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    // cloques : bosses claires avec ombre
    for (let i = 0; i < 34; i++) {
      const x = r() * 512
      const y = r() * 384
      const rr = 5 + r() * 15
      const g = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.35, rr * 0.1, x, y, rr)
      g.addColorStop(0, 'rgba(150,146,140,0.95)')
      g.addColorStop(0.7, 'rgba(92,88,84,0.9)')
      g.addColorStop(1, 'rgba(30,28,26,0.85)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(x, y, rr, rr * (0.7 + r() * 0.3), r() * 3, 0, Math.PI * 2)
      ctx.fill()
      if (r() < 0.4) {
        // cloque éclatée
        ctx.strokeStyle = 'rgba(20,18,16,0.9)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(x - rr * 0.6, y)
        ctx.lineTo(x + rr * 0.5, y + rr * 0.2)
        ctx.stroke()
      }
    }
  })
}

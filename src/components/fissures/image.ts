/**
 * Préparation de la photo côté navigateur (cahier § 8 bis) : l'image est réduite à 1 568 px au plus
 * (taille conseillée pour l'API vision de Claude) et réencodée en JPEG (qualité 0,85) avant l'envoi,
 * et une miniature JPEG de 240 px au plus est gardée pour l'historique et l'annexe du Kit AG.
 * La photo ne quitte le téléphone que pour l'analyse : rien n'est stocké sur un serveur.
 */

export const TAILLE_MAX_ANALYSE = 1568
export const QUALITE_ANALYSE = 0.85
export const TAILLE_MINIATURE = 240

export interface PhotoPreparee {
  /** Image réduite (data URL JPEG), envoyée à l'analyse et affichée pour la mesure manuelle. */
  dataUrl: string
  largeur: number
  hauteur: number
  /** Miniature (data URL JPEG, 240 px au plus). */
  miniature: string
  /** Poids approximatif de l'image réduite, en Ko. */
  poidsKo: number
}

export function chargerImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => (img.naturalWidth > 0 ? resolve(img) : reject(new Error('image vide')))
    img.onerror = () => reject(new Error('image illisible'))
    img.src = src
  })
}

/** Redimensionne par étapes (divisions par 2) pour éviter le crénelage des grandes photos. */
function redimensionner(source: CanvasImageSource, l0: number, h0: number, l: number, h: number): HTMLCanvasElement {
  let courant: CanvasImageSource = source
  let lc = l0
  let hc = h0
  while (lc / 2 >= l * 1.05 && hc / 2 >= h * 1.05) {
    const etape = document.createElement('canvas')
    etape.width = Math.round(lc / 2)
    etape.height = Math.round(hc / 2)
    const c = etape.getContext('2d')
    if (!c) break
    c.imageSmoothingEnabled = true
    c.imageSmoothingQuality = 'high'
    c.drawImage(courant, 0, 0, etape.width, etape.height)
    courant = etape
    lc = etape.width
    hc = etape.height
  }
  const fin = document.createElement('canvas')
  fin.width = l
  fin.height = h
  const ctx = fin.getContext('2d')
  if (!ctx) throw new Error('canvas indisponible')
  ctx.fillStyle = '#ffffff' // PNG transparent → fond blanc
  ctx.fillRect(0, 0, l, h)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(courant, 0, 0, l, h)
  return fin
}

/** Réduit une image (URL, data URL ou objet URL d'un fichier) pour l'analyse et en tire une miniature. */
export async function preparerPhoto(src: string): Promise<PhotoPreparee> {
  const img = await chargerImage(src)
  const l0 = img.naturalWidth
  const h0 = img.naturalHeight
  const k = Math.min(1, TAILLE_MAX_ANALYSE / Math.max(l0, h0))
  const l = Math.max(1, Math.round(l0 * k))
  const h = Math.max(1, Math.round(h0 * k))
  const toile = redimensionner(img, l0, h0, l, h)
  const dataUrl = toile.toDataURL('image/jpeg', QUALITE_ANALYSE)
  const km = Math.min(1, TAILLE_MINIATURE / Math.max(l, h))
  const mini = redimensionner(toile, l, h, Math.max(1, Math.round(l * km)), Math.max(1, Math.round(h * km)))
  return {
    dataUrl,
    largeur: l,
    hauteur: h,
    miniature: mini.toDataURL('image/jpeg', 0.72),
    poidsKo: Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75) / 1024),
  }
}

/** Prépare la photo choisie dans un champ fichier. */
export async function preparerFichier(fichier: File): Promise<PhotoPreparee> {
  if (fichier.type && !fichier.type.startsWith('image/')) throw new Error('Ce fichier n’est pas une image.')
  const url = URL.createObjectURL(fichier)
  try {
    return await preparerPhoto(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

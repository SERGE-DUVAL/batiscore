/**
 * Halo lumineux décoratif des grands bandeaux sombres : un dégradé radial plutôt qu'un flou CSS (filter: blur),
 * car le flou est très coûteux à redessiner sur les machines sans accélération graphique.
 */
export const ORANGE = '#f97316'
export const GLACIER = '#3b94f2'

function rgb(hex: string): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16)
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

/** Fond « halo » : couleur pleine au centre, qui s'efface jusqu'au bord de l'élément. */
export function halo(couleur: string, opacite: number): string {
  const c = rgb(couleur)
  return `radial-gradient(closest-side, rgba(${c}, ${opacite}) 0%, rgba(${c}, ${opacite * 0.75}) 40%, rgba(${c}, ${opacite * 0.3}) 70%, rgba(${c}, 0) 100%)`
}

/**
 * Matériaux du style « plan technique » (cahier § 6.6) : traits épais (LineMaterial), faces très transparentes,
 * fond en dégradé et taches lumineuses des zones de turbulence (shader : dégradé radial + bruit animé).
 * Tout est transparent, sans test de profondeur : un dessin « rayons X » comme la référence.
 */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MeshBasicMaterial,
  NormalBlending,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { PLAN } from '../contrat'
import type { Boite, CouleurTrait } from './geometrie'

/** Couleurs du plan technique (constantes PLAN de contrat.ts + compléments). */
export const COULEURS: Record<CouleurTrait | 'pointilles' | 'cote', string> = {
  menthe: PLAN.menthe,
  accent: PLAN.menthe,
  rose: PLAN.rose,
  rouge: '#ff5d6c',
  vert: PLAN.vertTravaux,
  blanc: '#f2fffb',
  selection: '#ffffff',
  pointilles: '#bfeee2',
  cote: '#d9f3ec',
}

/** Ordre de dessin : faces, puis traits, puis taches, puis pointillés et cotes. */
export const ORDRE = { faces: 1, traits: 2, taches: 3, pointilles: 4 } as const

export function materiauTrait(couleur: string, largeur: number, opacite: number, pointille = false): LineMaterial {
  const m = new LineMaterial({
    color: couleur,
    linewidth: largeur,
    transparent: true,
    opacity: opacite,
    depthTest: false,
    depthWrite: false,
    worldUnits: false,
  })
  if (pointille) {
    m.dashed = true
    m.dashSize = 0.32
    m.gapSize = 0.22
  }
  return m
}

export function materiauFaces(opacite: number): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color: PLAN.menthe,
    transparent: true,
    opacity: opacite,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
  })
}

/** Géométrie des faces : boîtes fusionnées en un seul maillage (triangles), pour le rendu et le survol. */
export function geometrieFaces(boites: Boite[]): BufferGeometry {
  const pos: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (const [x0, y0, z0, x1, y1, z1] of boites) {
    const p000 = [x0, y0, z0]
    const p100 = [x1, y0, z0]
    const p110 = [x1, y1, z0]
    const p010 = [x0, y1, z0]
    const p001 = [x0, y0, z1]
    const p101 = [x1, y0, z1]
    const p111 = [x1, y1, z1]
    const p011 = [x0, y1, z1]
    quad(p001, p101, p111, p011) // sud
    quad(p100, p000, p010, p110) // nord
    quad(p101, p100, p110, p111) // est
    quad(p000, p001, p011, p010) // ouest
    quad(p011, p111, p110, p010) // dessus
    quad(p000, p100, p101, p001) // dessous
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/** Fond en dégradé #1F3A5F → #2A4D75 avec une lueur douce en bas à droite (comme la référence). */
export function textureFond(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')
  if (g) {
    const lin = g.createLinearGradient(0, 0, 512, 512)
    lin.addColorStop(0, PLAN.fondHaut)
    lin.addColorStop(1, PLAN.fondBas)
    g.fillStyle = lin
    g.fillRect(0, 0, 512, 512)
    const lueur = g.createRadialGradient(440, 400, 0, 440, 400, 300)
    lueur.addColorStop(0, 'rgba(64, 128, 126, 0.55)')
    lueur.addColorStop(1, 'rgba(64, 128, 126, 0)')
    g.fillStyle = lueur
    g.fillRect(0, 0, 512, 512)
    const ombre = g.createRadialGradient(60, 40, 0, 60, 40, 320)
    ombre.addColorStop(0, 'rgba(20, 36, 60, 0.45)')
    ombre.addColorStop(1, 'rgba(20, 36, 60, 0)')
    g.fillStyle = ombre
    g.fillRect(0, 0, 512, 512)
    // Léger grain contre les bandes du dégradé
    const img = g.getImageData(0, 0, 512, 512)
    const d = img.data
    let s = 1234567
    for (let i = 0; i < d.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff
      const n = ((s >> 16) & 3) - 1.5
      d[i] += n
      d[i + 1] += n
      d[i + 2] += n
    }
    g.putImageData(img, 0, 0)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Composantes sRGB brutes d'une couleur (le shader des taches écrit directement dans le canvas). */
function vec3Hex(hex: string): Vector3 {
  const c = new Color()
  c.setStyle(hex)
  const srgb = { r: 0, g: 0, b: 0 }
  c.getRGB(srgb, SRGBColorSpace)
  return new Vector3(srgb.r, srgb.g, srgb.b)
}

// Shaders : commentaires en ASCII seulement (exigence GLSL).
const SOMMET_TACHE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FRAGMENT_TACHE = /* glsl */ `
  uniform float uTemps;
  uniform float uIntensite;
  uniform float uPresence;
  uniform float uOpacite;
  uniform float uGraine;
  uniform vec2 uTaille;
  uniform vec4 uDecoupe;
  uniform vec3 uCoeur;
  uniform vec3 uRose;
  uniform vec3 uHalo;
  varying vec2 vUv;

  // 2D simplex noise (Ashima Arts, MIT licence)
  vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // clip to the carrying surface (metres)
    vec2 m = p * 0.5 * uTaille;
    float bord = min(min(m.x - uDecoupe.x, uDecoupe.y - m.x), min(m.y - uDecoupe.z, uDecoupe.w - m.y));
    float masque = smoothstep(0.0, 0.12, bord);
    if (masque <= 0.0) discard;

    float t = uTemps;
    float r = length(p);
    vec2 dir = p / max(r, 1e-4);
    // contour distorted by noise: turbulence
    float n1 = snoise(dir * 1.25 + vec2(uGraine, t * 0.21));
    float n2 = snoise(p * 2.2 + vec2(t * 0.15, -t * 0.11) + uGraine * 3.7);
    float rd = r * (1.0 + 0.16 * n1) + 0.05 * n2;
    // slow pulse
    rd /= 1.0 + 0.07 * sin(t * 1.6 + uGraine * 6.3);

    // stepped rings, like contour lines: outer teal halo, teal ring, light pink, hot pink core
    float k = clamp(uIntensite, 0.0, 1.0);
    float rC = mix(-0.05, 0.33, k);
    float rR = mix(0.0, 0.58, k);
    float rT = mix(0.42, 0.8, k);
    // crisp contour lines: anti-aliasing capped (a small, foreshortened blob would otherwise turn into a blur)
    float aa = clamp(fwidth(rd), 0.002, 0.025);
    float inC = 1.0 - smoothstep(rC - aa, rC + aa, rd);
    float inR = 1.0 - smoothstep(rR - aa, rR + aa, rd);
    float inT = 1.0 - smoothstep(rT - aa, rT + aa, rd);
    float inH = 1.0 - smoothstep(0.84, 1.0, rd);

    vec3 col = uHalo * 0.7;
    float alpha = 0.28 * inH;
    float tT = clamp((rd - rR) / max(rT - rR, 1e-3), 0.0, 1.0);
    col = mix(col, mix(uHalo * 1.15, uHalo * 0.9, tT), inT);
    alpha = mix(alpha, 0.62, inT);
    float tR = clamp((rd - rC) / max(rR - rC, 1e-3), 0.0, 1.0);
    col = mix(col, mix(mix(uCoeur, uRose, 0.6), uRose, tR), inR);
    alpha = mix(alpha, 0.96, inR);
    float tC = clamp(rd / max(rC, 1e-3), 0.0, 1.0);
    vec3 centre = mix(uCoeur, vec3(1.0, 0.86, 0.9), 0.45 + 0.2 * sin(t * 2.3 + uGraine));
    col = mix(col, mix(centre, uCoeur, smoothstep(0.0, 0.85, tC)), inC);
    alpha = mix(alpha, 1.0, inC);

    alpha *= uOpacite * uPresence * masque;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

/** Matériau d'une tache de turbulence (une instance par zone : chaque tache a sa graine et son intensité). */
export function materiauTache(graine: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uIntensite: { value: 0 },
      uPresence: { value: 0 },
      uOpacite: { value: 1 },
      uGraine: { value: graine },
      uTaille: { value: new Vector2(1, 1) },
      uDecoupe: { value: new Vector4(-99, 99, -99, 99) },
      uCoeur: { value: vec3Hex(PLAN.coeur) },
      uRose: { value: vec3Hex(PLAN.roseClair) },
      uHalo: { value: vec3Hex(PLAN.halo) },
    },
    vertexShader: SOMMET_TACHE,
    fragmentShader: FRAGMENT_TACHE,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
  })
}

/**
 * Matériaux des couches d'usure : des MeshStandardMaterial (même lumière, mêmes ombres portées et même brouillard
 * que l'immeuble) dont le shader est complété à la compilation. Chaque couche est transparente, n'écrit pas dans le
 * tampon de profondeur et compose ses dégâts de bas en haut (peinture, humidité, coulures, fissures…).
 *
 * Le relief (bord des écailles, sillon des fissures, dôme des cloques) passe par une perturbation de la normale
 * calculée à partir d'une « hauteur » locale (méthode de Mikkelsen, comme le bumpMap de three.js) : il réagit
 * au vrai soleil de la scène et s'efface de loin pour ne pas scintiller.
 */
import * as THREE from 'three'

/** Fonctions communes : couleurs sRGB → linéaire (approximation gamma 2), composition « par-dessus ». */
const COMMUN = /* glsl */ `
float hUsure = 0.0;
float rugUsure = 0.92;
vec3 lin(vec3 c) { return c * c; }
void dessus(inout vec4 acc, vec3 c, float a) {
  a = clamp(a, 0.0, 1.0);
  acc.rgb = c * a + acc.rgb * (1.0 - a);
  acc.a = a + acc.a * (1.0 - a);
}
`

/** Perturbation de la normale par la hauteur hUsure (dérivées écran, résolution indépendante). */
const RELIEF = /* glsl */ `
{
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec2 dh = vec2(dFdx(hUsure), dFdy(hUsure));
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  normal = normalize(abs(det) * normal - grad);
}
`

interface Injection {
  cle: string
  uniforms: Record<string, THREE.IUniform>
  sommetPars?: string
  /** Code inséré après `#include <begin_vertex>` (variable `transformed`). */
  sommet?: string
  fragmentPars?: string
  /** Remplace `#include <map_fragment>` : doit écrire diffuseColor (couleur et opacité). */
  couleur: string
  relief: boolean
  emissif: number
}

function materiauUsure(inj: Injection): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.92,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -2,
  })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, inj.uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${inj.sommetPars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${inj.sommet ?? ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMUN}\n${inj.fragmentPars ?? ''}`)
      .replace('#include <map_fragment>', inj.couleur)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rugUsure;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${inj.relief ? RELIEF : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${inj.emissif.toFixed(3)};`)
  }
  m.customProgramCacheKey = () => `usure-${inj.cle}`
  return m
}

export interface MateriauUsure<U extends Record<string, THREE.IUniform>> {
  materiau: THREE.MeshStandardMaterial
  u: U
}

// ---------------------------------------------------------------------------
// Façades et pignons
// ---------------------------------------------------------------------------

export function materiauFacades(masque: THREE.Texture, bruit: THREE.Texture, echelle: [number, number], H: number) {
  const u = {
    uMasque: { value: masque },
    uBruit: { value: bruit },
    /** fissures, peinture, humidité, salissures (niveaux visuels 0–1). */
    uNiv: { value: new THREE.Vector4() },
    /** rouille de la colonne, visibilité, –, –. */
    uNiv2: { value: new THREE.Vector4() },
    uHauteur: { value: H },
    uEchelle: { value: new THREE.Vector2(echelle[0], echelle[1]) },
    uDecalToit: { value: 0 },
  }
  const materiau = materiauUsure({
    cle: 'facades',
    uniforms: u,
    relief: true,
    emissif: 0.1,
    sommetPars: /* glsl */ `
      attribute vec3 aInfo;
      uniform float uDecalToit;
      varying vec2 vLoc;
      varying vec3 vInfo;
    `,
    sommet: /* glsl */ `
      transformed.y += aInfo.z * uDecalToit;
      vLoc = uv;
      vInfo = aInfo;
    `,
    fragmentPars: /* glsl */ `
      uniform sampler2D uMasque;
      uniform sampler2D uBruit;
      uniform vec4 uNiv;
      uniform vec4 uNiv2;
      uniform float uHauteur;
      uniform vec2 uEchelle;
      varying vec2 vLoc;
      varying vec3 vInfo;
    `,
    couleur: /* glsl */ `
    {
      vec2 p = vLoc;
      float face = vInfo.x;
      float zone = vInfo.y;
      vec2 uvA = p * uEchelle;
      vec4 m = texture2D(uMasque, uvA);
      vec4 b1 = texture2D(uBruit, p * 0.26 + vec2(0.31 * face, 0.17));
      vec4 b2 = texture2D(uBruit, p * 0.93 + vec2(0.11, 0.43 * face));
      vec4 b3 = texture2D(uBruit, p * 3.7 + vec2(0.57 * face, 0.29));
      vec4 acc = vec4(0.0);
      float pied = 0.31;
      float sud = 1.0 - step(0.5, face);
      float est = step(0.5, face) * (1.0 - step(1.5, face));
      float nord = step(1.5, face) * (1.0 - step(2.5, face));
      float ouest = step(2.5, face);
      float facade = sud + nord;
      float mur = step(p.y, uHauteur - 0.1);

      // Humidité : remontées capillaires (hauteur irrégulière, plus haut au nord)
      float Lh = uNiv.z;
      float fh = 0.8 * sud + 1.0 * est + 1.25 * nord + 1.05 * ouest;
      float hautHum = pied + (0.1 + 1.45 * Lh * fh) * (0.7 + 0.6 * b1.g) + (b2.r - 0.5) * 0.22;
      float mouille = smoothstep(hautHum + 0.04, hautHum - 0.3, p.y) * smoothstep(0.02, 0.15, Lh);
      float fond = smoothstep(hautHum, pied - 0.05, p.y);

      // Peinture qui s'écaille : plaques révélées par un bruit, plus tôt au sud, en haut, autour des fenêtres,
      // sous les dalles, dans les angles et dans la zone humide.
      float Lp = uNiv.y;
      float xx = p.x - 6.0;
      float fx = xx - 4.0 * floor(xx / 4.0 + 0.5);
      float fy = p.y - 3.0 * floor(p.y / 3.0) - 1.62;
      float dFen = length(max(vec2(abs(abs(fx) - 0.95) - 0.61, abs(fy) - 0.79), 0.0));
      float fen = facade * exp(-dFen / 0.3) * step(pied, p.y) * mur;
      float fyb = p.y - 3.0 * floor(p.y / 3.0);
      float dalle = exp(-min(abs(fyb - 0.11), abs(2.89 - fyb)) / 0.22) * mur;
      float surPignon = step(12.0, p.x);
      float sl = p.x - 12.0 * surPignon;
      float lf = mix(12.0, 9.0, surPignon);
      float coin = exp(-min(sl, lf - sl) / 0.6);
      float biais = 0.3 * sud + 0.14 * est - 0.12 * nord + 0.06 * ouest
        + 0.3 * clamp(p.y / uHauteur, 0.0, 1.0) + 0.34 * fen + 0.12 * dalle + 0.12 * coin + 0.18 * mouille;
      float tP = b1.r * 0.72 + b2.g * 0.28;
      float dP = (0.74 * Lp - 0.47) + 0.5 * biais - tP + (b3.b - 0.5) * 0.05;
      float actif = step(0.02, Lp);
      float ecaille = smoothstep(0.0, 0.012, dP) * actif;
      float avant = smoothstep(-0.07, -0.006, dP) * (1.0 - ecaille) * actif;
      float ecailles = 1.0 - smoothstep(0.04, 0.12, b3.a);
      dessus(acc, lin(vec3(0.46, 0.44, 0.4)), avant * ecailles * 0.5);
      float levre = smoothstep(-0.016, -0.002, dP) * (1.0 - ecaille) * actif;
      dessus(acc, lin(vec3(1.0, 0.985, 0.95)), levre * 0.5);
      vec3 enduit = lin(vec3(0.67, 0.65, 0.61)) * (0.8 + 0.32 * b2.b);
      enduit = mix(enduit, lin(vec3(0.52, 0.51, 0.48)), smoothstep(0.55, 0.92, b3.r) * 0.55);
      float ombre = ecaille * (1.0 - smoothstep(0.01, 0.045, dP));
      enduit *= 1.0 - 0.4 * ombre;
      dessus(acc, enduit, ecaille);
      hUsure += (1.0 - ecaille) * 0.02 * actif + levre * 0.01;

      // Humidité : bande sombre, auréole de salpêtre, mousse verdâtre au ras du sol
      dessus(acc, lin(vec3(0.38, 0.35, 0.29)), mouille * (0.2 + 0.32 * fond));
      float maree = (1.0 - smoothstep(0.0, 0.1, abs(p.y - hautHum + 0.06))) * smoothstep(0.4, 0.75, b3.g) * smoothstep(0.1, 0.4, Lh);
      float sel = mouille * smoothstep(0.72, 0.93, b2.a) * smoothstep(0.25, 0.7, Lh) * 0.55;
      dessus(acc, lin(vec3(0.95, 0.94, 0.9)), max(maree * 0.7, sel));
      float fm = 0.55 * sud + 0.85 * est + 1.3 * nord + 1.0 * ouest;
      float mousse = smoothstep(pied + 0.25 + 0.55 * Lh, pied - 0.05, p.y) * smoothstep(0.45, 0.75, b2.r * 0.6 + b3.r * 0.4)
        * smoothstep(0.15, 0.6, Lh) * fm;
      dessus(acc, lin(vec3(0.31, 0.39, 0.19)), clamp(mousse, 0.0, 1.0) * 0.72);

      // Coulures noires sous l'acrotère, sous les appuis et sous les dalles
      float Ls = uNiv.w;
      float co = smoothstep(1.0 - 0.95 * Ls, 1.0 - 0.95 * Ls + 0.3, m.g);
      dessus(acc, lin(vec3(0.2, 0.19, 0.17)) * (0.85 + 0.3 * b3.r), co * 0.72);

      // Rouille sous la colonne d'eau (pignon est) et traces d'eau sous la descente (pignon ouest)
      float zR = 1.0 - step(0.5, abs(zone - 2.0));
      float zE = 1.0 - step(0.5, abs(zone - 3.0));
      float Lr = uNiv2.x;
      float ro = smoothstep(1.0 - 0.95 * Lr, 1.0 - 0.95 * Lr + 0.25, m.b) * zR;
      dessus(acc, lin(mix(vec3(0.6, 0.31, 0.12), vec3(0.4, 0.19, 0.08), b3.g)), ro * 0.82);
      float eau = smoothstep(1.0 - 0.95 * Lh, 1.0 - 0.95 * Lh + 0.25, m.b) * zE;
      dessus(acc, lin(vec3(0.3, 0.3, 0.25)), eau * 0.55);
      dessus(acc, lin(vec3(0.31, 0.39, 0.19)), eau * smoothstep(0.55, 0.8, b2.r) * 0.45);

      // Fissures : trait sombre qui s'allonge et s'élargit avec le niveau, auréole de poussière autour
      float Lf = uNiv.x;
      float seuil = 1.0 - 0.9 * Lf;
      float fi = smoothstep(0.0, 0.04, m.r - seuil) * step(0.02, Lf);
      float mb = texture(uMasque, uvA, 2.5).r;
      float aur = smoothstep(0.0, 0.2, mb - seuil * 0.55) * step(0.02, Lf);
      dessus(acc, lin(vec3(0.42, 0.4, 0.36)), aur * 0.28);
      dessus(acc, lin(vec3(0.07, 0.06, 0.05)), fi * 0.95);
      hUsure -= fi * 0.03;

      hUsure *= 1.0 - smoothstep(0.02, 0.09, fwidth(p.y));
      float alpha = acc.a * uNiv2.y;
      diffuseColor = vec4(acc.rgb / max(acc.a, 1e-4), alpha);
    }
    `,
  })
  return { materiau, u }
}

// ---------------------------------------------------------------------------
// Toit-terrasse
// ---------------------------------------------------------------------------

export function materiauToit(texture: THREE.Texture, bruit: THREE.Texture, demi: [number, number]) {
  const u = {
    uToit: { value: texture },
    uBruit: { value: bruit },
    /** niveau visuel du toit, visibilité. */
    uNivT: { value: new THREE.Vector2() },
    uDemi: { value: new THREE.Vector2(demi[0], demi[1]) },
  }
  const materiau = materiauUsure({
    cle: 'toit',
    uniforms: u,
    relief: true,
    emissif: 0.04,
    sommetPars: /* glsl */ `varying vec2 vXZ;`,
    sommet: /* glsl */ `vXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,
    fragmentPars: /* glsl */ `
      uniform sampler2D uToit;
      uniform sampler2D uBruit;
      uniform vec2 uNivT;
      uniform vec2 uDemi;
      varying vec2 vXZ;
    `,
    couleur: /* glsl */ `
    {
      vec2 uvT = (vXZ + uDemi) / (2.0 * uDemi);
      vec4 m = texture2D(uToit, uvT);
      vec4 b1 = texture2D(uBruit, vXZ * 0.31);
      vec4 b2 = texture2D(uBruit, vXZ * 1.3 + 0.5);
      vec4 b3 = texture2D(uBruit, vXZ * 4.1);
      float L = uNivT.x;
      vec4 acc = vec4(0.0);

      // Couleur passée par le soleil : voile clair irrégulier, plus marqué loin des relevés
      float bordure = min(uDemi.x - abs(vXZ.x), uDemi.y - abs(vXZ.y));
      float passe = L * (0.45 + 0.55 * b1.r) * smoothstep(0.05, 0.7, bordure);
      dessus(acc, lin(vec3(0.62, 0.6, 0.56)) * (0.9 + 0.2 * b3.b), passe * 0.45);
      // Mousses et dépôts sombres le long des relevés d'acrotère
      float releve = (1.0 - smoothstep(0.0, 0.35 + 0.25 * b2.g, bordure)) * smoothstep(0.2, 0.7, L);
      dessus(acc, lin(vec3(0.24, 0.26, 0.18)), releve * 0.5 * smoothstep(0.35, 0.7, b2.r));

      // Traces de flaques : fond sombre et humide, auréole claire de dépôts, algues
      float pv = m.a - (1.0 - 0.95 * L);
      float flaque = smoothstep(0.0, 0.06, pv);
      float aureole = smoothstep(-0.04, 0.0, pv) * (1.0 - smoothstep(0.0, 0.05, pv));
      dessus(acc, lin(vec3(0.74, 0.72, 0.66)), aureole * 0.55);
      dessus(acc, lin(vec3(0.16, 0.18, 0.17)), flaque * 0.55);
      dessus(acc, lin(vec3(0.3, 0.36, 0.2)), flaque * smoothstep(0.5, 0.8, b2.r) * 0.35);
      rugUsure = mix(0.92, 0.3, flaque);

      // Rustines : bitume plus noir posé en réparation, joint plus clair
      float ru = smoothstep(1.0 - 0.92 * L, 1.0 - 0.92 * L + 0.03, m.b);
      dessus(acc, lin(vec3(0.13, 0.13, 0.14)) * (0.85 + 0.3 * b3.r), ru * 0.92);
      float joint = ru * smoothstep(0.003, 0.02, fwidth(m.b));
      dessus(acc, lin(vec3(0.33, 0.32, 0.3)), joint * 0.8);
      hUsure += ru * 0.006;

      // Cloques : dômes qui gonflent (relief éclairé par le soleil), dessus délavé
      float cv = m.g - (1.0 - 0.9 * L);
      float cloque = smoothstep(0.0, 0.03, cv);
      hUsure += cloque * (0.015 + cv * 0.3);
      dessus(acc, lin(vec3(0.56, 0.53, 0.49)), cloque * smoothstep(0.04, 0.3, cv) * 0.38);
      dessus(acc, lin(vec3(0.12, 0.11, 0.1)), cloque * (1.0 - smoothstep(0.0, 0.025, cv)) * 0.6);

      // Fissures : grandes mailles puis faïençage
      float fv = m.r - (1.0 - 0.9 * L);
      float fis = smoothstep(0.0, 0.05, fv);
      dessus(acc, lin(vec3(0.05, 0.05, 0.05)), fis * 0.9);
      hUsure -= fis * 0.015;

      hUsure *= 1.0 - smoothstep(0.02, 0.09, fwidth(vXZ.x));
      float alpha = acc.a * uNivT.y;
      diffuseColor = vec4(acc.rgb / max(acc.a, 1e-4), alpha);
    }
    `,
  })
  return { materiau, u }
}

// ---------------------------------------------------------------------------
// Sol craquelé (et taches sur le parvis au pied de la colonne et de la descente)
// ---------------------------------------------------------------------------

export function materiauSol(texture: THREE.Texture, bruit: THREE.Texture, demi: [number, number], rect: [number, number]) {
  const u = {
    uSol: { value: texture },
    uBruit: { value: bruit },
    /** sol craquelé, visibilité, rouille de la colonne, humidité. */
    uNivS: { value: new THREE.Vector4() },
    uDemi: { value: new THREE.Vector2(demi[0], demi[1]) },
    uRect: { value: new THREE.Vector2(rect[0], rect[1]) },
  }
  const materiau = materiauUsure({
    cle: 'sol',
    uniforms: u,
    relief: true,
    emissif: 0.03,
    sommetPars: /* glsl */ `
      attribute float aZone;
      varying vec2 vXZ;
      varying vec2 vLocS;
      varying float vZone;
    `,
    sommet: /* glsl */ `
      vXZ = (modelMatrix * vec4(transformed, 1.0)).xz;
      vLocS = uv;
      vZone = aZone;
    `,
    fragmentPars: /* glsl */ `
      uniform sampler2D uSol;
      uniform sampler2D uBruit;
      uniform vec4 uNivS;
      uniform vec2 uDemi;
      uniform vec2 uRect;
      varying vec2 vXZ;
      varying vec2 vLocS;
      varying float vZone;
    `,
    couleur: /* glsl */ `
    {
      vec4 acc = vec4(0.0);
      vec4 n1 = texture2D(uBruit, vXZ * 0.18);
      vec4 n2 = texture2D(uBruit, vXZ * 0.9 + 0.3);
      if (vZone < 0.5) {
        float L = uNivS.x;
        vec4 s = texture2D(uSol, (vXZ + uDemi) / (2.0 * uDemi));
        vec2 q = abs(vXZ) - uRect;
        float d = length(max(q, 0.0));
        float limite = 1.2 + 6.4 * L;
        float sec = smoothstep(limite + 1.6, limite - 0.6, d + (n1.r - 0.5) * 1.6) * smoothstep(0.02, 0.15, L);
        dessus(acc, lin(vec3(0.83, 0.74, 0.6)) * (0.9 + 0.2 * n2.b), sec * 0.5);
        float act = smoothstep(s.b - 0.03, s.b + 0.03, L) * sec;
        vec3 plaque = lin(mix(vec3(0.7, 0.58, 0.43), vec3(0.88, 0.8, 0.66), s.g));
        dessus(acc, plaque, act * 0.9);
        float w = 0.3 + 0.55 * L;
        float c1 = smoothstep(1.0 - w, 1.0 - w + 0.15, s.r);
        float c2 = smoothstep(1.0 - 0.8 * w, 1.0 - 0.8 * w + 0.15, s.a) * smoothstep(0.45, 0.85, L);
        float fis = max(c1, c2) * act;
        dessus(acc, lin(vec3(0.2, 0.13, 0.07)), fis * 0.95);
        hUsure += act * s.g * 0.02 - fis * 0.03;
        hUsure *= 1.0 - smoothstep(0.03, 0.12, fwidth(vXZ.x));
      } else {
        // tache sur le parvis : rouille (zone 1) ou eau et mousse (zone 2)
        vec2 c = vLocS * 2.0 - 1.0;
        float r = length(c * vec2(1.0, 1.25)) + (n2.r - 0.5) * 0.5;
        float rouille = 1.0 - step(1.5, vZone);
        float L = mix(uNivS.w, uNivS.z, rouille);
        float t = smoothstep(0.25 + 0.75 * L, 0.1 + 0.6 * L, r) * smoothstep(0.05, 0.25, L);
        vec3 col = mix(lin(vec3(0.3, 0.3, 0.26)), lin(mix(vec3(0.55, 0.28, 0.1), vec3(0.38, 0.18, 0.07), n1.g)), rouille);
        dessus(acc, col, t * 0.75);
        dessus(acc, lin(vec3(0.31, 0.39, 0.19)), t * (1.0 - rouille) * smoothstep(0.45, 0.75, n1.b) * 0.5);
      }
      float alpha = acc.a * uNivS.y;
      diffuseColor = vec4(acc.rgb / max(acc.a, 1e-4), alpha);
    }
    `,
  })
  return { materiau, u }
}

// ---------------------------------------------------------------------------
// Colonne d'eau rouillée
// ---------------------------------------------------------------------------

export function materiauRouille(bruit: THREE.Texture, rayon: number) {
  const u = {
    uBruit: { value: bruit },
    /** rouille, visibilité. */
    uNivC: { value: new THREE.Vector2() },
    uCirconference: { value: Math.PI * 2 * rayon },
  }
  const materiau = materiauUsure({
    cle: 'rouille',
    uniforms: u,
    relief: true,
    emissif: 0.04,
    sommetPars: /* glsl */ `
      uniform float uCirconference;
      varying vec2 vLocC;
    `,
    sommet: /* glsl */ `vLocC = vec2(uv.x * uCirconference, (modelMatrix * vec4(transformed, 1.0)).y);`,
    fragmentPars: /* glsl */ `
      uniform sampler2D uBruit;
      uniform vec2 uNivC;
      varying vec2 vLocC;
    `,
    couleur: /* glsl */ `
    {
      vec2 p = vLocC;
      float L = uNivC.x;
      vec4 b1 = texture2D(uBruit, p * vec2(0.8, 0.33));
      vec4 b2 = texture2D(uBruit, p * vec2(2.6, 0.11) + 0.4);
      vec4 b3 = texture2D(uBruit, p * 4.0);
      vec4 acc = vec4(0.0);
      // la rouille part des colliers (fixations) et du pied, puis coule vers le bas
      float dc = mod(2.6 - p.y, 3.0);
      float pres = exp(-dc / 0.55);
      float bas = smoothstep(1.4, 0.3, p.y);
      float t = b1.r * 0.65 + b2.g * 0.35 - 0.38 * pres - 0.22 * bas;
      float d = (0.95 * L - 0.32) - t + (b3.b - 0.5) * 0.06;
      float rouille = smoothstep(0.0, 0.03, d) * step(0.02, L);
      float halo = smoothstep(-0.1, 0.0, d) * (1.0 - rouille) * step(0.02, L);
      vec3 c = lin(mix(vec3(0.62, 0.32, 0.12), vec3(0.36, 0.17, 0.07), b3.g));
      c = mix(c, lin(vec3(0.2, 0.1, 0.05)), smoothstep(0.7, 0.95, b2.r) * 0.6);
      dessus(acc, lin(vec3(0.66, 0.42, 0.24)), halo * 0.45);
      dessus(acc, c, rouille * 0.95);
      hUsure += rouille * 0.004 + rouille * smoothstep(0.6, 0.95, b3.a) * 0.004;
      hUsure *= 1.0 - smoothstep(0.01, 0.05, fwidth(p.y));
      rugUsure = 0.95;
      float alpha = acc.a * uNivC.y;
      diffuseColor = vec4(acc.rgb / max(acc.a, 1e-4), alpha);
    }
    `,
  })
  return { materiau, u }
}

/**
 * Petits shaders des effets animés (cahier § 6.3) : tout bouge dans le GPU (aucun calcul par particule
 * côté JavaScript), ce qui garde 60 images/s même avec ~2 500 particules.
 */
import * as THREE from 'three'

const SORTIE = /* glsl */ `
  #include <colorspace_fragment>
`

// ---------------------------------------------------------------------------
// Ciel en dégradé (pas d'image HDR : cahier § 3)
// ---------------------------------------------------------------------------

export function materiauCiel(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uHaut: { value: new THREE.Color('#93b4d6') },
      uBas: { value: new THREE.Color('#e8f1fb') },
      uHorizon: { value: new THREE.Color('#dfe9f5') },
      uEclair: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHaut;
      uniform vec3 uBas;
      uniform vec3 uHorizon;
      uniform float uEclair;
      varying vec3 vDir;
      void main() {
        float h = normalize(vDir).y;
        vec3 c = mix(uHorizon, uBas, smoothstep(-0.01, 0.09, h));
        c = mix(c, uHaut, smoothstep(0.09, 0.62, h));
        c += uEclair * vec3(0.62, 0.68, 0.85);
        gl_FragColor = vec4(c, 1.0);
        ${SORTIE}
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
}

// ---------------------------------------------------------------------------
// Ondes de chaleur (plans orange qui montent et s'effacent)
// ---------------------------------------------------------------------------

export function materiauOnde(phase: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uPhase: { value: phase },
      uOpacite: { value: 0 },
      uCouleur: { value: new THREE.Color('#ff7a1a') },
    },
    vertexShader: /* glsl */ `
      uniform float uTemps;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.75 + uTemps * 2.1 + uPhase * 6.0) * 0.32 + cos(p.y * 0.9 + uTemps * 1.6 + uPhase * 3.0) * 0.22;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTemps;
      uniform float uOpacite;
      uniform vec3 uCouleur;
      varying vec2 vUv;
      void main() {
        float bord = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        float bandes = 0.55 + 0.45 * sin((vUv.x * 1.3 + vUv.y) * 16.0 + uTemps * 2.6);
        float a = bord * bandes * uOpacite;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uCouleur, a);
        ${SORTIE}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  })
}

// ---------------------------------------------------------------------------
// Fuites de chaleur (panaches orange au-dessus du toit non isolé)
// ---------------------------------------------------------------------------

export function materiauFuite(phase: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uPhase: { value: phase },
      uOpacite: { value: 0 },
      uCouleur: { value: new THREE.Color('#ff8a3d') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vBord;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vBord = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTemps;
      uniform float uPhase;
      uniform float uOpacite;
      uniform vec3 uCouleur;
      varying vec2 vUv;
      varying float vBord;
      void main() {
        float monte = 0.5 + 0.5 * sin(vUv.y * 11.0 - uTemps * 3.2 + uPhase * 6.0);
        float fondu = pow(1.0 - vUv.y, 1.4) * smoothstep(0.0, 0.08, vUv.y);
        float a = fondu * (0.35 + 0.65 * monte) * (0.45 + 0.55 * vBord) * uOpacite;
        if (a < 0.003) discard;
        gl_FragColor = vec4(mix(uCouleur, vec3(1.0, 0.85, 0.45), (1.0 - vUv.y) * 0.35), a);
        ${SORTIE}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  })
}

// ---------------------------------------------------------------------------
// Neige et pluie (particules animées dans le GPU)
// ---------------------------------------------------------------------------

export function materiauNeige(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uTaille: { value: 0.2 },
      uEchelle: { value: 800 },
      uHauteur: { value: 38 },
      uOpacite: { value: 0 },
      uCouleur: { value: new THREE.Color('#ffffff') },
    },
    vertexShader: /* glsl */ `
      uniform float uTemps;
      uniform float uTaille;
      uniform float uEchelle;
      uniform float uHauteur;
      attribute float aPhase;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float y = mod(p.y - uTemps * (0.8 + aPhase * 0.7), uHauteur);
        p.y = y;
        p.x += sin(uTemps * 0.6 + aPhase * 6.2831) * 0.8;
        p.z += cos(uTemps * 0.45 + aPhase * 12.566) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uTaille * (0.55 + aPhase * 0.9) * uEchelle / -mv.z, 26.0);
        vAlpha = smoothstep(0.0, 1.5, y) * smoothstep(uHauteur, uHauteur - 5.0, y);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacite;
      uniform vec3 uCouleur;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d) * vAlpha * uOpacite;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uCouleur, a);
        ${SORTIE}
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
}

export function materiauPluie(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uTaille: { value: 1.1 },
      uEchelle: { value: 800 },
      uHauteur: { value: 38 },
      uVitesse: { value: 24 },
      uOpacite: { value: 0 },
      uCouleur: { value: new THREE.Color('#d5e3f2') },
    },
    vertexShader: /* glsl */ `
      uniform float uTemps;
      uniform float uTaille;
      uniform float uEchelle;
      uniform float uHauteur;
      uniform float uVitesse;
      attribute float aPhase;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float y = mod(p.y - uTemps * uVitesse * (0.8 + aPhase * 0.4), uHauteur);
        p.y = y;
        p.x += y * 0.1;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uTaille * uEchelle / -mv.z, 52.0);
        vAlpha = smoothstep(0.0, 1.0, y) * (0.45 + 0.55 * aPhase);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacite;
      uniform vec3 uCouleur;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float trait = smoothstep(0.05, 0.0, abs(c.x + c.y * 0.1));
        float longueur = smoothstep(0.5, 0.15, abs(c.y));
        float a = trait * longueur * vAlpha * uOpacite;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uCouleur, a);
        ${SORTIE}
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
}

/** Positions et phases aléatoires (déterministes) d'un nuage de particules. */
export function geometrieParticules(n: number, demiLargeur: number, hauteur: number, graine: number): THREE.BufferGeometry {
  let a = graine >>> 0
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const pos = new Float32Array(n * 3)
  const phase = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (r() * 2 - 1) * demiLargeur
    pos[i * 3 + 1] = r() * hauteur
    pos[i * 3 + 2] = (r() * 2 - 1) * demiLargeur
    phase[i] = r()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, hauteur / 2, 0), demiLargeur * 1.5 + hauteur)
  return g
}

// ---------------------------------------------------------------------------
// Fissures qui grandissent (sécheresse) : on révèle le ruban jusqu'à `uCroissance`
// ---------------------------------------------------------------------------

export function materiauFissure(couleurHex: string, opacite = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCroissance: { value: 0 },
      uOpacite: { value: opacite },
      uCouleur: { value: new THREE.Color(couleurHex) },
    },
    vertexShader: /* glsl */ `
      attribute float aT;
      attribute float aBord;
      varying float vT;
      varying float vBord;
      void main() {
        vT = aT;
        vBord = aBord;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCroissance;
      uniform float uOpacite;
      uniform vec3 uCouleur;
      varying float vT;
      varying float vBord;
      void main() {
        if (vT > uCroissance) discard;
        float a = smoothstep(1.0, 0.35, abs(vBord)) * uOpacite;
        a *= smoothstep(uCroissance + 0.001, uCroissance - 0.04, vT);
        if (a < 0.01) discard;
        gl_FragColor = vec4(uCouleur, a);
        ${SORTIE}
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: false,
  })
}

// ---------------------------------------------------------------------------
// Eau qui ruisselle (gouttière qui déborde)
// ---------------------------------------------------------------------------

export function materiauRuissellement(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uOpacite: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTemps;
      uniform float uOpacite;
      varying vec2 vUv;
      void main() {
        float s = fract(vUv.y * 5.0 + uTemps * 2.4 + sin(vUv.x * 31.4) * 0.25);
        float a = (0.25 + 0.75 * smoothstep(0.55, 1.0, s)) * uOpacite;
        gl_FragColor = vec4(0.78, 0.88, 0.97, a);
        ${SORTIE}
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  })
}

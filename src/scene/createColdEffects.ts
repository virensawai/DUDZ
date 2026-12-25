import * as THREE from 'three'

/** Deterministic fast hash for repeatable procedural noise */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy)
  const b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1)
  const d = hash2(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function fbm(x: number, y: number, octaves = 4): number {
  let value = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, y * freq)
    freq *= 2.04
    amp *= 0.5
  }
  return value
}

/**
 * Generates a soft organic wispy cold-vapour texture (fBM mist with curved
 * tendril falloff). Avoids round "cotton ball" blobs when layers overlap.
 */
export function createVapourTexture(variant = 0): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const data = img.data
  const seed = variant * 13.7 + 2.3

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * 2 - 1
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1
      const dist = Math.hypot(nx * 0.96, ny * 1.08)

      // Domain-warped fBM creates silky curling wisps like dry-ice vapour
      const warpX = fbm(nx * 1.8 + seed, ny * 1.8 + 4.1, 3) - 0.5
      const warpY = fbm(nx * 1.8 + 7.2, ny * 1.8 + seed, 3) - 0.5
      const n = fbm((nx + warpX * 1.15) * 2.15 + seed, (ny + warpY * 1.15) * 2.15 - seed * 0.4, 4)

      // Smooth radial feather to zero strictly before texture edge
      const radial = Math.max(0, 1 - dist)
      const mask = radial * radial * (3 - 2 * radial)

      const wisp = Math.max(0, Math.min(1, (n - 0.28) * 1.85))
      const alpha = Math.pow(wisp, 1.35) * mask

      const idx = (y * size + x) * 4
      // Subtle icy-white highlight core blending into pale cool frost blue
      data[idx] = 240
      data[idx + 1] = 248
      data[idx + 2] = 255
      data[idx + 3] = Math.round(alpha * 255)
    }
  }

  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Generates subtle micro-condensation roughness & bump maps for the printed sleeve
 * so studio softboxes break softly like an ice-cold aluminium can fresh from a cooler,
 * while keeping the DUDZ typography 100% crisp.
 */
export function createChilledSleeveMaps(): {
  roughnessMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  dispose: () => void
} {
  const w = 512
  const h = 256
  const rCanvas = document.createElement('canvas')
  rCanvas.width = w
  rCanvas.height = h
  const rCtx = rCanvas.getContext('2d')!
  const rImg = rCtx.createImageData(w, h)

  const bCanvas = document.createElement('canvas')
  bCanvas.width = w
  bCanvas.height = h
  const bCtx = bCanvas.getContext('2d')!
  const bImg = bCtx.createImageData(w, h)

  // Base chilled satin roughness across the wrap (green channel drives MeshPhysicalMaterial roughnessMap)
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4
    const y = Math.floor(i / w) / h
    // Slightly frostier near top shoulder & bottom heel, crisper in the center label zone
    const edgeFrost = Math.pow(Math.abs(y - 0.5) * 2, 1.8)
    const rVal = Math.round(92 + edgeFrost * 68)
    rImg.data[idx] = rVal
    rImg.data[idx + 1] = rVal
    rImg.data[idx + 2] = rVal
    rImg.data[idx + 3] = 255

    bImg.data[idx] = 128
    bImg.data[idx + 1] = 128
    bImg.data[idx + 2] = 128
    bImg.data[idx + 3] = 255
  }
  rCtx.putImageData(rImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)

  // Fine misty frost micro-speckle (dense near edges, light on the label face)
  for (let i = 0; i < 650; i++) {
    const x = hash2(i, 1.3) * w
    const y = hash2(i, 7.9) * h
    const edgeBias = Math.abs(y / h - 0.5) * 2
    const rad = 0.7 + hash2(i, 3.7) * (1.1 + edgeBias * 1.6)
    const stretchY = 1.0 + (hash2(i, 9.1) > 0.85 ? 0.55 : 0.08)

    // Smooth glistening wet bead on roughness map (darker = glossier water bead)
    rCtx.save()
    rCtx.translate(x, y)
    rCtx.scale(1, stretchY)
    rCtx.beginPath()
    rCtx.arc(0, 0, rad, 0, Math.PI * 2)
    rCtx.fillStyle = 'rgba(20, 20, 20, 0.72)'
    rCtx.fill()
    rCtx.restore()

    // Raised dome on bump map
    bCtx.save()
    bCtx.translate(x, y)
    bCtx.scale(1, stretchY)
    const g = bCtx.createRadialGradient(-rad * 0.2, -rad * 0.2, 0, 0, 0, rad)
    g.addColorStop(0, 'rgba(245, 245, 245, 0.9)')
    g.addColorStop(0.75, 'rgba(175, 175, 175, 0.55)')
    g.addColorStop(1, 'rgba(128, 128, 128, 0)')
    bCtx.fillStyle = g
    bCtx.beginPath()
    bCtx.arc(0, 0, rad, 0, Math.PI * 2)
    bCtx.fill()
    bCtx.restore()
  }

  // Soft vertical frost streaks from condensation running down the cold can
  for (let i = 0; i < 26; i++) {
    const x = hash2(i, 19.2) * w
    const y0 = hash2(i, 23.4) * h * 0.45
    const len = 30 + hash2(i, 31.8) * 95
    const grad = rCtx.createLinearGradient(x, y0, x, y0 + len)
    grad.addColorStop(0, 'rgba(18, 18, 18, 0.55)')
    grad.addColorStop(0.85, 'rgba(18, 18, 18, 0.35)')
    grad.addColorStop(1, 'rgba(18, 18, 18, 0)')
    rCtx.strokeStyle = grad
    rCtx.lineWidth = 0.8 + hash2(i, 41.1) * 1.1
    rCtx.beginPath()
    rCtx.moveTo(x, y0)
    rCtx.lineTo(x + (hash2(i, 51.3) - 0.5) * 3, y0 + len)
    rCtx.stroke()
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas)
  roughnessMap.wrapS = THREE.RepeatWrapping
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping
  roughnessMap.colorSpace = THREE.NoColorSpace

  const bumpMap = new THREE.CanvasTexture(bCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.ClampToEdgeWrapping
  bumpMap.colorSpace = THREE.NoColorSpace

  return {
    roughnessMap,
    bumpMap,
    dispose: () => {
      roughnessMap.dispose()
      bumpMap.dispose()
    },
  }
}

/**
 * Custom Fresnel optical shader for the real GLB `droplets` geometry.
 * Real water droplets on a dark/coloured can are nearly crystal-clear in the center
 * with tight grazing Fresnel edges, crisp studio specular glints, and a subtle
 * lower caustic bounce — eliminating the chalky white-speck look of standard PBR alpha.
 */
export function createWaterBeadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uRimColor: { value: new THREE.Color('#eef7ff') },
      uTint: { value: new THREE.Color('#d8eef9') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      uniform vec3 uTint;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float NdotV = max(dot(N, V), 0.0);

        // Razor-sharp Fresnel meniscus ring (center stays clear!)
        float fresnel = pow(1.0 - NdotV, 2.6);

        // Primary key softbox highlight (top-left studio strip)
        vec3 L1 = normalize(vec3(-0.62, 0.72, 0.65));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 82.0) * 1.25;

        // Secondary crisp vertical softbox highlight (right edge)
        vec3 L2 = normalize(vec3(0.75, 0.35, 0.52));
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), 68.0) * 0.85;

        // Subtle internal refraction caustic glowing at bottom of each water bead
        float bottomCaustic = pow(max(dot(N, normalize(vec3(0.1, -0.82, 0.45))), 0.0), 3.6) * 0.55;

        // Clear center + luminous wet rim & specular crescents (never chalky or dark)
        float alpha = clamp(fresnel * 0.48 + spec1 * 0.96 + spec2 * 0.78 + bottomCaustic * 0.44, 0.0, 0.95);
        vec3 color = mix(uTint * 0.96, vec3(1.0), clamp(spec1 * 1.25 + spec2 * 0.95 + bottomCaustic * 0.45, 0.0, 1.0));
        color += uRimColor * bottomCaustic * 0.38;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  })
}

export interface VapourWispConfig {
  x: number
  y: number
  z: number
  scale: number
  speed: number
  driftX: number
  phase: number
  baseOpacity: number
  rotStart: number
  rotSpeed: number
  variant: 0 | 1 | 2
  kind: 'curtain' | 'pool' | 'back'
}

/**
 * Generates layered sinking cold-vapour wisps that hug the shoulders, curl down
 * both sides (keeping the center DUDZ wordmark clean), and pool gently at the base.
 */
export function createVapourLayout(): VapourWispConfig[] {
  const wisps: VapourWispConfig[] = []

  // Back cryo halo plumes behind the silhouette for dramatic studio depth
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -1 : 1
    wisps.push({
      x: side * (0.55 + hash2(i, 1.7) * 0.95),
      y: -0.9 + hash2(i, 2.3) * 2.5,
      z: -0.95 - hash2(i, 3.1) * 0.55,
      scale: 2.0 + hash2(i, 4.9) * 1.15,
      speed: 0.14 + hash2(i, 5.7) * 0.1,
      driftX: side * (0.1 + hash2(i, 6.1) * 0.12),
      phase: hash2(i, 7.3),
      baseOpacity: 0.28 + hash2(i, 8.9) * 0.14,
      rotStart: hash2(i, 9.5) * Math.PI * 2,
      rotSpeed: (hash2(i, 10.2) - 0.5) * 0.18,
      variant: (i % 3) as 0 | 1 | 2,
      kind: 'back',
    })
  }

  // Sinking cold-air tendrils curling off the lid/shoulders down both edges
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1
    wisps.push({
      x: side * (0.82 + hash2(i, 12.1) * 0.58),
      y: 1.55 - (i / 16) * 3.1,
      z: -0.15 + (hash2(i, 13.7) - 0.35) * 0.9,
      scale: 1.05 + hash2(i, 14.3) * 0.9,
      speed: 0.24 + hash2(i, 15.9) * 0.18,
      driftX: side * (0.18 + hash2(i, 16.5) * 0.22),
      phase: (i * 0.173 + hash2(i, 17.1)) % 1,
      baseOpacity: 0.2 + hash2(i, 18.9) * 0.14,
      rotStart: hash2(i, 19.7) * Math.PI * 2,
      rotSpeed: (hash2(i, 20.3) - 0.5) * 0.26,
      variant: ((i + 1) % 3) as 0 | 1 | 2,
      kind: 'curtain',
    })
  }

  // Heavy chilled vapour curling softly across the base beneath the rim
  for (let i = 0; i < 10; i++) {
    const spread = (i / 9 - 0.5) * 2.7
    wisps.push({
      x: spread,
      y: -1.78 + (hash2(i, 22.1) - 0.5) * 0.28,
      z: -0.35 + hash2(i, 23.9) * 1.15,
      scale: 1.35 + hash2(i, 24.7) * 0.85,
      speed: 0.12 + hash2(i, 25.3) * 0.1,
      driftX: (spread >= 0 ? 1 : -1) * (0.22 + hash2(i, 26.1) * 0.18),
      phase: hash2(i, 27.7),
      baseOpacity: 0.24 + hash2(i, 28.5) * 0.14,
      rotStart: hash2(i, 29.3) * Math.PI * 2,
      rotSpeed: (hash2(i, 30.1) - 0.5) * 0.16,
      variant: ((i + 2) % 3) as 0 | 1 | 2,
      kind: 'pool',
    })
  }

  return wisps
}

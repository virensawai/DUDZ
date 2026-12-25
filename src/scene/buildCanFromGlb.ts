import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export interface LoadedCanTemplate {
  sleeveGeometry: THREE.BufferGeometry
  aluminumBodyGeometry: THREE.BufferGeometry
  aluminumMaterial: THREE.MeshPhysicalMaterial
  tabGeometry: THREE.BufferGeometry | null
  tabTransform: {
    pos: THREE.Vector3
    quat: THREE.Quaternion
    scale: THREE.Vector3
  }
  dropletsGeometry: THREE.BufferGeometry | null
  dropletsMaterial: THREE.MeshPhysicalMaterial
  dropletsTransform: {
    pos: THREE.Vector3
    quat: THREE.Quaternion
    scale: THREE.Vector3
  }
  bodyScale: number
  centerOffset: THREE.Vector3
  canHeight: number
  dispose: () => void
}

/**
 * Splits `can` (Cylinder.003) from `/models/sodacans_3D.glb` into:
 *  - `sleeveGeometry`: exact cylindrical label zone (r >= 0.9885 * maxR, radial normal dot > 0.85)
 *    with seam-free cylindrical UVs mapped so u = 0.5 faces +Z (front DUDZ artwork), u = 0..0.5
 *    wraps the left/story panel, and u = 0.5..1 wraps the right/nutrition panel.
 *  - `aluminumBodyGeometry`: brushed aluminum rim, recessed lid, tapered shoulder, and base dome.
 *
 * Proportions are kept strictly authentic to the GLB (height:diameter = 1.862:1).
 */
function splitCanBodyAndSleeve(
  rawGeometry: THREE.BufferGeometry,
  worldQuat: THREE.Quaternion
): {
  sleeveGeometry: THREE.BufferGeometry
  aluminumBodyGeometry: THREE.BufferGeometry
} {
  const geo = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry.clone()
  const posAttr = geo.attributes.position as THREE.BufferAttribute
  const normAttr = geo.attributes.normal as THREE.BufferAttribute
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute | undefined

  const vertCount = posAttr.count
  const triCount = Math.floor(vertCount / 3)

  const v0 = new THREE.Vector3()
  const v1 = new THREE.Vector3()
  const v2 = new THREE.Vector3()
  const n0 = new THREE.Vector3()
  const n1 = new THREE.Vector3()
  const n2 = new THREE.Vector3()
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  const triNormal = new THREE.Vector3()
  const centroid = new THREE.Vector3()
  const radDir = new THREE.Vector3()

  let maxRadius = 0
  for (let i = 0; i < vertCount; i++) {
    v0.fromBufferAttribute(posAttr, i).applyQuaternion(worldQuat)
    const r = Math.hypot(v0.x, v0.z)
    if (r > maxRadius) maxRadius = r
  }

  const sleevePositions: number[] = []
  const sleeveNormals: number[] = []
  const sleeveUvs: number[] = []

  const shellPositions: number[] = []
  const shellNormals: number[] = []
  const shellUvs: number[] = []

  let sleeveMinY = Infinity
  let sleeveMaxY = -Infinity

  const isSleeveTri = new Uint8Array(triCount)
  const radiusThreshold = maxRadius * 0.9885

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3
    v0.fromBufferAttribute(posAttr, i0).applyQuaternion(worldQuat)
    v1.fromBufferAttribute(posAttr, i0 + 1).applyQuaternion(worldQuat)
    v2.fromBufferAttribute(posAttr, i0 + 2).applyQuaternion(worldQuat)

    centroid.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3)
    const r = Math.hypot(centroid.x, centroid.z)
    if (r < radiusThreshold) continue

    e1.subVectors(v1, v0)
    e2.subVectors(v2, v0)
    triNormal.crossVectors(e1, e2).normalize()

    radDir.set(centroid.x, 0, centroid.z).normalize()
    if (triNormal.dot(radDir) > 0.85) {
      isSleeveTri[t] = 1
      sleeveMinY = Math.min(sleeveMinY, v0.y, v1.y, v2.y)
      sleeveMaxY = Math.max(sleeveMaxY, v0.y, v1.y, v2.y)
    }
  }

  const heightSpan = Math.max(sleeveMaxY - sleeveMinY, 1e-4)

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3
    v0.fromBufferAttribute(posAttr, i0).applyQuaternion(worldQuat)
    v1.fromBufferAttribute(posAttr, i0 + 1).applyQuaternion(worldQuat)
    v2.fromBufferAttribute(posAttr, i0 + 2).applyQuaternion(worldQuat)

    n0.fromBufferAttribute(normAttr, i0).applyQuaternion(worldQuat).normalize()
    n1.fromBufferAttribute(normAttr, i0 + 1).applyQuaternion(worldQuat).normalize()
    n2.fromBufferAttribute(normAttr, i0 + 2).applyQuaternion(worldQuat).normalize()

    if (isSleeveTri[t]) {
      let u0 = 0.5 + Math.atan2(v0.x, v0.z) / (2 * Math.PI)
      let u1 = 0.5 + Math.atan2(v1.x, v1.z) / (2 * Math.PI)
      let u2 = 0.5 + Math.atan2(v2.x, v2.z) / (2 * Math.PI)

      // Seam fix along -Z so triangles spanning u=1 -> u=0 never smear horizontally
      if (Math.max(u0, u1, u2) - Math.min(u0, u1, u2) > 0.5) {
        if (u0 < 0.5) u0 += 1
        if (u1 < 0.5) u1 += 1
        if (u2 < 0.5) u2 += 1
      }

      const vUv0 = (v0.y - sleeveMinY) / heightSpan
      const vUv1 = (v1.y - sleeveMinY) / heightSpan
      const vUv2 = (v2.y - sleeveMinY) / heightSpan

      sleevePositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z)
      sleeveNormals.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z)
      sleeveUvs.push(u0, vUv0, u1, vUv1, u2, vUv2)
    } else {
      shellPositions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z)
      shellNormals.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z)
      if (uvAttr) {
        shellUvs.push(
          uvAttr.getX(i0),
          uvAttr.getY(i0),
          uvAttr.getX(i0 + 1),
          uvAttr.getY(i0 + 1),
          uvAttr.getX(i0 + 2),
          uvAttr.getY(i0 + 2)
        )
      } else {
        shellUvs.push(0, 0, 0, 0, 0, 0)
      }
    }
  }

  geo.dispose()

  const sleeveGeometry = new THREE.BufferGeometry()
  sleeveGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(sleevePositions, 3)
  )
  sleeveGeometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(sleeveNormals, 3)
  )
  sleeveGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(sleeveUvs, 2))
  sleeveGeometry.computeBoundingSphere()

  const aluminumBodyGeometry = new THREE.BufferGeometry()
  aluminumBodyGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(shellPositions, 3)
  )
  aluminumBodyGeometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(shellNormals, 3)
  )
  aluminumBodyGeometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(shellUvs, 2)
  )
  aluminumBodyGeometry.computeBoundingSphere()

  return { sleeveGeometry, aluminumBodyGeometry }
}

let cachedGlbPromise: Promise<ArrayBuffer> | null = null

async function fetchGlbBytes(
  glbUrl: string,
  onProgress?: (pct: number) => void
): Promise<ArrayBuffer> {
  if (cachedGlbPromise) {
    onProgress?.(100)
    return cachedGlbPromise
  }

  const promise = (async () => {
    const res = await fetch(glbUrl)
    if (!res.ok) {
      throw new Error(`Failed to fetch ${glbUrl} (${res.status})`)
    }
    const contentLength = Number(res.headers.get('content-length') || 0)
    if (!res.body || !contentLength || !onProgress) {
      const buf = await res.arrayBuffer()
      onProgress?.(100)
      return buf
    }
    const reader = res.body.getReader()
    const chunks: Uint8Array[] = []
    let received = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.byteLength
      onProgress(Math.min(100, Math.round((received / contentLength) * 100)))
    }
    const merged = new Uint8Array(received)
    let offset = 0
    for (const chunk of chunks) {
      merged.set(chunk, offset)
      offset += chunk.byteLength
    }
    return merged.buffer
  })().catch((err) => {
    cachedGlbPromise = null
    throw err
  })

  cachedGlbPromise = promise
  return promise
}

export async function loadCanTemplate(
  glbUrl: string,
  onProgress?: (pct: number) => void
): Promise<LoadedCanTemplate> {
  const loader = new GLTFLoader()
  const rawBytes = await fetchGlbBytes(glbUrl, onProgress)

  const gltf = await new Promise<Awaited<ReturnType<GLTFLoader['parseAsync']>>>(
    (resolve, reject) => {
      loader.parse(rawBytes.slice(0), '', resolve, reject)
    }
  )

  gltf.scene.updateMatrixWorld(true)

  const canMesh = gltf.scene.getObjectByName('can') as THREE.Mesh | undefined
  const tabMesh = gltf.scene.getObjectByName('tab') as THREE.Mesh | undefined
  const dropletsMesh = gltf.scene.getObjectByName('droplets') as THREE.Mesh | undefined

  if (!canMesh) {
    throw new Error('Could not find primary "can" mesh in sodacans_3D.glb')
  }

  const canPos = new THREE.Vector3()
  const canQuat = new THREE.Quaternion()
  const canScale = new THREE.Vector3()
  canMesh.matrixWorld.decompose(canPos, canQuat, canScale)

  const { sleeveGeometry, aluminumBodyGeometry } = splitCanBodyAndSleeve(
    canMesh.geometry,
    canQuat
  )

  const scaledBox = new THREE.Box3()
  aluminumBodyGeometry.computeBoundingBox()
  sleeveGeometry.computeBoundingBox()
  if (aluminumBodyGeometry.boundingBox) scaledBox.union(aluminumBodyGeometry.boundingBox)
  if (sleeveGeometry.boundingBox) scaledBox.union(sleeveGeometry.boundingBox)

  const bodyScale = canScale.x
  const rawCenter = new THREE.Vector3()
  scaledBox.getCenter(rawCenter)
  const rawSize = new THREE.Vector3()
  scaledBox.getSize(rawSize)

  const targetHeight = 3.55
  const normalizeFactor = targetHeight / (rawSize.y * bodyScale)

  const canWorldCenter = new THREE.Vector3(
    canPos.x + rawCenter.x * bodyScale,
    canPos.y + rawCenter.y * bodyScale,
    canPos.z + rawCenter.z * bodyScale
  )

  const srcMat = canMesh.material as THREE.MeshStandardMaterial
  const aluminumMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef2f6'),
    map: srcMat.map ?? null,
    normalMap: srcMat.normalMap ?? null,
    normalScale: new THREE.Vector2(0.32, 0.32),
    metalness: 0.96,
    roughness: 0.78,
    roughnessMap: srcMat.roughnessMap ?? null,
    clearcoat: 0.35,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.55,
  })

  let tabGeometry: THREE.BufferGeometry | null = null
  const tabTransform = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    scale: new THREE.Vector3(1, 1, 1),
  }
  if (tabMesh) {
    tabGeometry = tabMesh.geometry.clone()
    const tPos = new THREE.Vector3()
    const tQuat = new THREE.Quaternion()
    const tScale = new THREE.Vector3()
    tabMesh.matrixWorld.decompose(tPos, tQuat, tScale)
    tabTransform.pos.subVectors(tPos, canWorldCenter).multiplyScalar(normalizeFactor)
    tabTransform.quat.copy(tQuat)
    tabTransform.scale.copy(tScale).multiplyScalar(normalizeFactor)
  }

  let dropletsGeometry: THREE.BufferGeometry | null = null
  const dropletsTransform = {
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    scale: new THREE.Vector3(1, 1, 1),
  }
  if (dropletsMesh) {
    dropletsGeometry = dropletsMesh.geometry.clone()
    const dPos = new THREE.Vector3()
    const dQuat = new THREE.Quaternion()
    const dScale = new THREE.Vector3()
    dropletsMesh.matrixWorld.decompose(dPos, dQuat, dScale)
    dropletsTransform.pos.subVectors(dPos, canWorldCenter).multiplyScalar(normalizeFactor)
    dropletsTransform.quat.copy(dQuat)
    dropletsTransform.scale.copy(dScale).multiplyScalar(normalizeFactor)
  }

  const dropletsMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.05,
    roughness: 0.06,
    transparent: true,
    opacity: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    ior: 1.333,
    envMapIntensity: 2.0,
    depthWrite: false,
  })

  // Dispose any extra source geometries if present
  gltf.scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh
      if (m !== canMesh && m !== tabMesh && m !== dropletsMesh) {
        m.geometry.dispose()
      }
    }
  })
  // Free cloned raw can mesh geometry now that it's split
  canMesh.geometry.dispose()

  return {
    sleeveGeometry,
    aluminumBodyGeometry,
    aluminumMaterial,
    tabGeometry,
    tabTransform,
    dropletsGeometry,
    dropletsMaterial,
    dropletsTransform,
    bodyScale: bodyScale * normalizeFactor,
    centerOffset: rawCenter,
    canHeight: targetHeight,
    dispose: () => {
      sleeveGeometry.dispose()
      aluminumBodyGeometry.dispose()
      aluminumMaterial.map?.dispose()
      aluminumMaterial.normalMap?.dispose()
      aluminumMaterial.roughnessMap?.dispose()
      aluminumMaterial.dispose()
      tabGeometry?.dispose()
      dropletsGeometry?.dispose()
      dropletsMaterial.dispose()
    },
  }
}

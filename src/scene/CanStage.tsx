import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, type ErrorInfo, type ReactNode, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { FLAVORS, FLAVOR_MAP, VIEW_ANGLES, type CanViewAngle, type FlavorId } from '../data/flavors'
import { loadCanTemplate, type LoadedCanTemplate } from './buildCanFromGlb'
import {
  createChilledSleeveMaps,
  createVapourLayout,
  createVapourTexture,
  createWaterBeadMaterial,
} from './createColdEffects'
import { createStudioEnvironment } from './createStudioEnv'

const GLB_URL = '/models/sodacans_3D.glb'
const VAPOUR_LAYOUT = createVapourLayout()

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return diff
}

function createShadowTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, 'rgba(20, 12, 6, 0.56)')
  grad.addColorStop(0.42, 'rgba(20, 12, 6, 0.22)')
  grad.addColorStop(0.76, 'rgba(20, 12, 6, 0.04)')
  grad.addColorStop(1, 'rgba(20, 12, 6, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

interface ErrorBoundaryProps {
  fallback: ReactNode
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D stage error:', error, info)
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

interface SceneInnerProps {
  activeFlavor: FlavorId
  viewAngle: CanViewAngle | null
  showDroplets: boolean
  reducedMotion: boolean
  onManualSpin: () => void
  onReady: () => void
  onLoadProgress: (pct: number) => void
  onError: (msg: string) => void
  onContextStateChange: (lost: boolean) => void
}

function CanRigScene({
  activeFlavor,
  viewAngle,
  showDroplets,
  reducedMotion,
  onManualSpin,
  onReady,
  onLoadProgress,
  onError,
  onContextStateChange,
}: SceneInnerProps) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const [template, setTemplate] = useState<LoadedCanTemplate | null>(null)
  const [textures, setTextures] = useState<Partial<Record<FlavorId, THREE.Texture>>>({})
  const [envVersion, setEnvVersion] = useState(0)
  const [coldAssets, setColdAssets] = useState<{
    vapourTextures: THREE.CanvasTexture[]
    beadMaterial: THREE.ShaderMaterial
    frostMaps: ReturnType<typeof createChilledSleeveMaps>
    shadowTex: THREE.CanvasTexture
  } | null>(null)

  const rigRef = useRef<THREE.Group | null>(null)
  const sleeveMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null)
  const rimPrimaryRef = useRef<THREE.PointLight | null>(null)
  const rimSecondaryRef = useRef<THREE.PointLight | null>(null)
  const shadowRef = useRef<THREE.Mesh | null>(null)
  const vapourGroupRef = useRef<THREE.Group | null>(null)
  const vapourSpritesRef = useRef<Array<THREE.Sprite | null>>([])

  const onReadyRef = useRef(onReady)
  const onProgressRef = useRef(onLoadProgress)
  const onErrorRef = useRef(onError)
  const onManualSpinRef = useRef(onManualSpin)
  const onContextStateChangeRef = useRef(onContextStateChange)

  useEffect(() => {
    onReadyRef.current = onReady
    onProgressRef.current = onLoadProgress
    onErrorRef.current = onError
    onManualSpinRef.current = onManualSpin
    onContextStateChangeRef.current = onContextStateChange
  }, [onReady, onLoadProgress, onError, onManualSpin, onContextStateChange])

  const controlRef = useRef({
    targetRotY: 0,
    currentRotY: 0,
    spinVelocity: 0,
    prevFlavor: activeFlavor as FlavorId,
    swapTimer: null as number | null,
    isDragging: false,
    dragMoved: 0,
    lastX: 0,
    userSpun: false,
    pointerX: 0,
    pointerY: 0,
    smoothX: 0,
    smoothY: 0,
    targetPrimary: new THREE.Color(FLAVOR_MAP[activeFlavor].lightPrimary),
    targetSecondary: new THREE.Color(FLAVOR_MAP[activeFlavor].lightSecondary),
  })

  // Listen for REAL WebGL context loss/restore on THIS renderer only.
  // Cleaning up on unmount prevents R3F's own gl.forceContextLoss() during
  // React StrictMode / Vite HMR teardown from falsely triggering the fallback.
  useEffect(() => {
    const canvas = gl.domElement
    let active = true

    const handleContextLost = (e: Event) => {
      e.preventDefault()
      if (!active) return
      onContextStateChangeRef.current(true)
    }

    const handleContextRestored = () => {
      if (!active) return
      onContextStateChangeRef.current(false)
      setEnvVersion((v) => v + 1)
    }

    canvas.addEventListener('webglcontextlost', handleContextLost, false)
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false)
    return () => {
      active = false
      canvas.removeEventListener('webglcontextlost', handleContextLost, false)
      canvas.removeEventListener('webglcontextrestored', handleContextRestored, false)
    }
  }, [gl])

  // Create and cleanly dispose procedural shadow, frost, Fresnel water bead,
  // and fBM cold-vapour assets scoped to this WebGL renderer (safe under StrictMode).
  useEffect(() => {
    const vapourTextures = [
      createVapourTexture(0),
      createVapourTexture(1),
      createVapourTexture(2),
    ]
    const beadMaterial = createWaterBeadMaterial()
    const frostMaps = createChilledSleeveMaps()
    const shadowTex = createShadowTexture()

    setColdAssets({ vapourTextures, beadMaterial, frostMaps, shadowTex })
    return () => {
      vapourTextures.forEach((t) => t.dispose())
      beadMaterial.dispose()
      frostMaps.dispose()
      shadowTex.dispose()
      setColdAssets(null)
    }
  }, [gl, envVersion])

  // Setup procedural studio softboxes and rebuild cleanly on context restore
  useEffect(() => {
    if (gl.getContext().isContextLost()) return
    const env = createStudioEnvironment(gl)
    const prevEnv = scene.environment
    Object.assign(scene, { environment: env.envMap })
    return () => {
      Object.assign(scene, { environment: prevEnv })
      env.dispose()
    }
  }, [gl, scene, envVersion])

  // Load GLB + all 3 flavor wraps concurrently (no request waterfall)
  useEffect(() => {
    let disposed = false
    const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), 16)
    const texLoader = new THREE.TextureLoader()

    let glbPct = 0
    let texDone = 0
    const report = () => {
      if (disposed) return
      const pct = Math.round(glbPct * 0.65 + (texDone / FLAVORS.length) * 35)
      onProgressRef.current(Math.min(100, pct))
    }

    const loadTex = (url: string) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        texLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace
            tex.wrapS = THREE.RepeatWrapping
            tex.wrapT = THREE.ClampToEdgeWrapping
            tex.flipY = true
            tex.anisotropy = maxAniso
            tex.needsUpdate = true
            resolve(tex)
          },
          undefined,
          reject
        )
      })

    let loadedTpl: LoadedCanTemplate | null = null
    const loadedTexMap: Partial<Record<FlavorId, THREE.Texture>> = {}

    Promise.all([
      loadCanTemplate(GLB_URL, (p) => {
        glbPct = p
        report()
      }),
      ...FLAVORS.map((f) =>
        loadTex(f.wrapUrl).then((t) => {
          loadedTexMap[f.id] = t
          texDone += 1
          report()
        })
      ),
    ])
      .then(([tpl]) => {
        if (disposed) {
          tpl.dispose()
          Object.values(loadedTexMap).forEach((t) => t?.dispose())
          return
        }
        loadedTpl = tpl
        setTextures(loadedTexMap)
        setTemplate(tpl)
        onReadyRef.current()
      })
      .catch((err) => {
        console.error('Failed to load DUDZ 3D assets:', err)
        if (!disposed) {
          onErrorRef.current('Could not load the 3D can model.')
        }
      })

    return () => {
      disposed = true
      loadedTpl?.dispose()
      Object.values(loadedTexMap).forEach((t) => t?.dispose())
    }
  }, [gl])

  // Apply texture on initial mount and whenever textures/template re-initialize
  useEffect(() => {
    const mat = sleeveMatRef.current
    const tex = textures[activeFlavor]
    if (!mat || !tex) return
    if (mat.map !== tex && controlRef.current.swapTimer === null) {
      mat.map = tex
      mat.needsUpdate = true
    }
  }, [textures, template, activeFlavor])

  // Toggle icy micro-condensation sheen on the printed sleeve cleanly
  useEffect(() => {
    const mat = sleeveMatRef.current
    if (!mat) return
    if (showDroplets && coldAssets) {
      mat.roughnessMap = coldAssets.frostMaps.roughnessMap
      mat.bumpMap = coldAssets.frostMaps.bumpMap
      mat.bumpScale = 0.012
      mat.roughness = 0.85
      mat.clearcoat = 0.42
      mat.clearcoatRoughness = 0.14
    } else {
      mat.roughnessMap = null
      mat.bumpMap = null
      mat.bumpScale = 0
      mat.roughness = 0.4
      mat.clearcoat = 0.22
      mat.clearcoatRoughness = 0.26
    }
    mat.needsUpdate = true
  }, [showDroplets, coldAssets, template])

  // React to flavour switches: whip-spin + swap label behind the turn + tint rim lights
  useEffect(() => {
    const ctrl = controlRef.current
    const spec = FLAVOR_MAP[activeFlavor]
    ctrl.targetPrimary.set(spec.lightPrimary)
    ctrl.targetSecondary.set(spec.lightSecondary)

    if (ctrl.prevFlavor === activeFlavor) return
    ctrl.prevFlavor = activeFlavor

    const applyMap = () => {
      const mat = sleeveMatRef.current
      const tex = textures[activeFlavor]
      if (!mat || !tex) return
      mat.map = tex
      mat.needsUpdate = true
    }

    if (ctrl.swapTimer !== null) {
      window.clearTimeout(ctrl.swapTimer)
      ctrl.swapTimer = null
    }

    if (reducedMotion) {
      applyMap()
      ctrl.targetRotY = 0
      ctrl.currentRotY = 0
      return
    }

    ctrl.userSpun = false
    ctrl.spinVelocity = 0
    ctrl.targetRotY =
      ctrl.currentRotY + Math.PI * 2 + shortestAngleDiff(ctrl.currentRotY, 0)
    ctrl.swapTimer = window.setTimeout(() => {
      applyMap()
      ctrl.swapTimer = null
    }, 150)

    return () => {
      if (ctrl.swapTimer !== null) {
        window.clearTimeout(ctrl.swapTimer)
        ctrl.swapTimer = null
      }
    }
  }, [activeFlavor, textures, reducedMotion])

  // React to explicit Front / Story / Facts buttons
  useEffect(() => {
    if (!viewAngle) return
    const ctrl = controlRef.current
    const goal = VIEW_ANGLES[viewAngle].angle
    ctrl.spinVelocity = 0
    if (reducedMotion) {
      ctrl.targetRotY = goal
      ctrl.currentRotY = goal
    } else {
      ctrl.targetRotY = ctrl.currentRotY + shortestAngleDiff(ctrl.currentRotY, goal)
    }
    ctrl.userSpun = true
  }, [viewAngle, reducedMotion])

  // Pointer drag-to-spin + gentle cursor glint
  useEffect(() => {
    const canvas = gl.domElement
    canvas.style.cursor = 'grab'
    canvas.style.touchAction = 'pan-y'

    const ctrl = controlRef.current

    const onDown = (e: PointerEvent) => {
      ctrl.isDragging = true
      ctrl.dragMoved = 0
      ctrl.lastX = e.clientX
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
    }

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        ctrl.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1
        ctrl.pointerY = -((e.clientY - rect.top) / rect.height) * 2 + 1
      }
      if (!ctrl.isDragging) return
      const dx = e.clientX - ctrl.lastX
      ctrl.lastX = e.clientX
      ctrl.dragMoved += Math.abs(dx)
      const delta = dx * 0.0115
      ctrl.targetRotY += delta
      ctrl.spinVelocity = delta * 0.48
      if (ctrl.dragMoved > 6 && !ctrl.userSpun) {
        ctrl.userSpun = true
        onManualSpinRef.current()
      }
    }

    const onUp = (e: PointerEvent) => {
      if (!ctrl.isDragging) return
      ctrl.isDragging = false
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId)
      }
      canvas.style.cursor = 'grab'
    }

    canvas.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      canvas.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [gl])

  // Frame loop driven purely by refs (zero React re-renders per frame)
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const elapsed = state.clock.elapsedTime
    const ctrl = controlRef.current

    const aspect = size.width / Math.max(size.height, 1)
    let goalZ = 8.45
    if (aspect < 0.95) goalZ = 8.2
    else if (aspect < 1.25) goalZ = 8.95
    else if (aspect < 1.55) goalZ = 8.65

    const targetY = aspect >= 0.95 ? -0.2 : 0.0
    const cam = state.camera
    cam.position.z += (goalZ - cam.position.z) * Math.min(1, dt * 6)
    cam.position.y += (targetY + 0.05 - cam.position.y) * Math.min(1, dt * 5)
    cam.lookAt(0, targetY, 0)

    if (rimPrimaryRef.current) {
      rimPrimaryRef.current.color.lerp(ctrl.targetPrimary, Math.min(1, dt * 5))
    }
    if (rimSecondaryRef.current) {
      rimSecondaryRef.current.color.lerp(ctrl.targetSecondary, Math.min(1, dt * 5))
    }

    if (rigRef.current) {
      if (!reducedMotion) {
        if (!ctrl.isDragging && Math.abs(ctrl.spinVelocity) > 0.0002) {
          ctrl.targetRotY += ctrl.spinVelocity
          ctrl.spinVelocity *= Math.pow(0.92, dt * 60)
        }
        ctrl.currentRotY += (ctrl.targetRotY - ctrl.currentRotY) * Math.min(1, dt * 7.8)
        ctrl.smoothX += (ctrl.pointerX - ctrl.smoothX) * Math.min(1, dt * 4.2)
        ctrl.smoothY += (ctrl.pointerY - ctrl.smoothY) * Math.min(1, dt * 4.2)

        const bob = Math.sin(elapsed * 1.15) * 0.06
        rigRef.current.position.y = bob + 0.05
        rigRef.current.rotation.y = ctrl.currentRotY + ctrl.smoothX * 0.1
        rigRef.current.rotation.x = -ctrl.smoothY * 0.05 + Math.sin(elapsed * 0.7) * 0.015
        rigRef.current.rotation.z = -0.032 - ctrl.smoothX * 0.022 + Math.cos(elapsed * 0.65) * 0.012
      } else {
        rigRef.current.position.y = 0.04
        rigRef.current.rotation.set(0, ctrl.currentRotY, -0.032)
      }
    }

    if (shadowRef.current) {
      const mat = shadowRef.current.material as THREE.MeshBasicMaterial
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 1.15)
      mat.opacity = 0.62 - bob * 0.08
      shadowRef.current.scale.setScalar(1 - bob * 0.04)
    }

    // Subtle cool-air vapour tint slightly harmonised with active flavour
    if (coldAssets) {
      const tint = coldAssets.beadMaterial.uniforms.uTint.value as THREE.Color
      const rimCol = coldAssets.beadMaterial.uniforms.uRimColor.value as THREE.Color
      tint.lerp(new THREE.Color('#d8eef9').lerp(ctrl.targetPrimary, 0.12), Math.min(1, dt * 4))
      rimCol.lerp(new THREE.Color('#f4fbff').lerp(ctrl.targetSecondary, 0.08), Math.min(1, dt * 4))
    }

    // Animate sinking cold vapour wisps curling off the chilled can
    if (showDroplets && coldAssets) {
      for (let i = 0; i < VAPOUR_LAYOUT.length; i++) {
        const sprite = vapourSpritesRef.current[i]
        if (!sprite) continue
        const cfg = VAPOUR_LAYOUT[i]
        const mat = sprite.material as THREE.SpriteMaterial
        const t = reducedMotion
          ? cfg.phase
          : (elapsed * cfg.speed * 0.55 + cfg.phase) % 1

        if (cfg.kind === 'curtain') {
          // Cold air is heavy: curls off top shoulder, drifts outward & sinks downward
          const progress = t
          const envelope = Math.sin(progress * Math.PI)
          const y = 1.65 - progress * 3.35
          const swirl = reducedMotion ? 0 : Math.sin(elapsed * 0.7 + cfg.phase * 12) * 0.08
          sprite.position.set(
            cfg.x + cfg.driftX * progress * 1.35 + swirl,
            y,
            cfg.z + Math.cos(progress * Math.PI) * 0.08
          )
          const sc = cfg.scale * (0.72 + progress * 0.82)
          sprite.scale.set(sc * 1.05, sc * 1.28, 1)
          mat.rotation = cfg.rotStart + (reducedMotion ? 0 : elapsed * cfg.rotSpeed)
          mat.opacity = cfg.baseOpacity * envelope
        } else if (cfg.kind === 'pool') {
          // Dense vapour curls gently outwards over the base & contact shadow
          const envelope = Math.sin(t * Math.PI)
          const slide = (t - 0.5) * 1.15
          sprite.position.set(
            cfg.x + cfg.driftX * slide,
            cfg.y - Math.sin(t * Math.PI) * 0.08,
            cfg.z
          )
          const sc = cfg.scale * (0.88 + envelope * 0.42)
          sprite.scale.set(sc * 1.55, sc * 0.62, 1)
          mat.rotation = cfg.rotStart + (reducedMotion ? 0 : elapsed * cfg.rotSpeed * 0.6)
          mat.opacity = cfg.baseOpacity * (0.35 + envelope * 0.65)
        } else {
          // Soft backlit cryo halo drifting slowly behind shoulders
          const envelope = 0.6 + 0.4 * Math.sin(t * Math.PI * 2)
          sprite.position.set(
            cfg.x + Math.sin(t * Math.PI * 2) * 0.14,
            cfg.y - Math.cos(t * Math.PI * 2) * 0.18,
            cfg.z
          )
          const sc = cfg.scale * (0.95 + Math.sin(t * Math.PI * 2) * 0.12)
          sprite.scale.set(sc * 1.15, sc * 1.2, 1)
          mat.rotation = cfg.rotStart + (reducedMotion ? 0 : elapsed * cfg.rotSpeed * 0.5)
          mat.opacity = cfg.baseOpacity * envelope
        }
      }
    }
  })

  if (!template) return null

  return (
    <>
      <hemisphereLight args={['#fffaf4', '#2a1d14', 0.6]} />
      <directionalLight position={[-4.5, 5.4, 6.4]} intensity={2.35} color="#fff8ef" />
      <directionalLight position={[5.2, 2.2, 5.0]} intensity={1.05} color="#eaf5ff" />
      <directionalLight position={[0.4, 8.2, 1.5]} intensity={1.55} color="#ffffff" />

      <pointLight
        ref={rimPrimaryRef}
        position={[-3.8, 1.5, -3.4]}
        intensity={14}
        distance={16}
        decay={1.6}
        color={FLAVOR_MAP[activeFlavor].lightPrimary}
      />
      <pointLight
        ref={rimSecondaryRef}
        position={[3.8, -0.6, -3.4]}
        intensity={11}
        distance={16}
        decay={1.6}
        color={FLAVOR_MAP[activeFlavor].lightSecondary}
      />

      <group ref={rigRef}>
        <group
          scale={template.bodyScale}
          position={[
            -template.centerOffset.x * template.bodyScale,
            -template.centerOffset.y * template.bodyScale,
            -template.centerOffset.z * template.bodyScale,
          ]}
        >
          <mesh
            name="dudz-aluminum-body"
            geometry={template.aluminumBodyGeometry}
            material={template.aluminumMaterial}
          />
          <mesh name="dudz-label-sleeve" geometry={template.sleeveGeometry}>
            <meshPhysicalMaterial
              ref={sleeveMatRef}
              map={textures[activeFlavor] ?? null}
              metalness={0.2}
              roughness={0.4}
              clearcoat={0.24}
              clearcoatRoughness={0.26}
              envMapIntensity={0.95}
            />
          </mesh>
        </group>

        {template.tabGeometry && (
          <mesh
            name="dudz-pull-tab"
            geometry={template.tabGeometry}
            material={template.aluminumMaterial}
            position={template.tabTransform.pos}
            quaternion={template.tabTransform.quat}
            scale={template.tabTransform.scale}
          />
        )}

        {template.dropletsGeometry && showDroplets && coldAssets && (
          <mesh
            name="dudz-condensation"
            geometry={template.dropletsGeometry}
            material={coldAssets.beadMaterial}
            position={template.dropletsTransform.pos}
            quaternion={template.dropletsTransform.quat}
            scale={template.dropletsTransform.scale}
          />
        )}
      </group>

      {/* Real layered sinking cold vapour (cryo mist) curling around the chilled can */}
      {showDroplets && coldAssets && (
        <group ref={vapourGroupRef} name="dudz-cold-vapour">
          {VAPOUR_LAYOUT.map((cfg, i) => (
            <sprite
              key={i}
              ref={(el) => {
                vapourSpritesRef.current[i] = el
              }}
              position={[cfg.x, cfg.y, cfg.z]}
              scale={[cfg.scale, cfg.scale, 1]}
              renderOrder={cfg.kind === 'back' ? 0 : 2}
            >
              <spriteMaterial
                map={coldAssets.vapourTextures[cfg.variant]}
                color={cfg.kind === 'pool' ? '#eef7fd' : '#f2f9ff'}
                transparent
                opacity={cfg.baseOpacity}
                depthWrite={false}
                blending={THREE.NormalBlending}
              />
            </sprite>
          ))}
        </group>
      )}

      {coldAssets?.shadowTex && (
        <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.02, 0]}>
          <planeGeometry args={[3.3, 3.3]} />
          <meshBasicMaterial
            map={coldAssets.shadowTex}
            transparent
            opacity={0.62}
            depthWrite={false}
          />
        </mesh>
      )}
    </>
  )
}

export interface CanStageProps {
  activeFlavor: FlavorId
  viewAngle: CanViewAngle | null
  showDroplets: boolean
  reducedMotion: boolean
  onManualSpin: () => void
}

export function CanStage({
  activeFlavor,
  viewAngle,
  showDroplets,
  reducedMotion,
  onManualSpin,
}: CanStageProps) {
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState(10)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [contextLost, setContextLost] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  const flavor = FLAVOR_MAP[activeFlavor]

  const handleRetry = () => {
    setErrorMsg(null)
    setContextLost(false)
    setReady(false)
    setProgress(10)
    setRetryKey((k) => k + 1)
  }

  const fallback = (
    <div className="stage-fallback">
      <div className="stage-fallback__frame">
        <img src={flavor.canImageUrl} alt={`${flavor.name} 250 ml can`} />
      </div>
      <p className="hero-hint">{errorMsg ?? '3D view is unavailable in this browser.'}</p>
      <button type="button" className="btn-toggle" onClick={handleRetry}>
        Retry 3D view
      </button>
    </div>
  )

  if (errorMsg) {
    return fallback
  }

  return (
    <CanvasErrorBoundary key={retryKey} fallback={fallback}>
      <div className="relative h-full w-full" aria-label={`Interactive 3D DUDZ ${flavor.name} can`}>
        {/* Keep Canvas mounted while contextLost is true so webglcontextrestored can recover */}
        <Canvas
          key={retryKey}
          dpr={[1, 2]}
          camera={{ fov: 32, near: 0.1, far: 100, position: [0, 0.04, 8.45] }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'default',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
        >
          <CanRigScene
            activeFlavor={activeFlavor}
            viewAngle={viewAngle}
            showDroplets={showDroplets}
            reducedMotion={reducedMotion}
            onManualSpin={onManualSpin}
            onReady={() => setReady(true)}
            onLoadProgress={setProgress}
            onError={setErrorMsg}
            onContextStateChange={setContextLost}
          />
        </Canvas>

        {!ready && !errorMsg && (
          <div className="stage-loader" aria-live="polite">
            <span className="stage-loader__pill">Loading 3D can… {progress}%</span>
          </div>
        )}

        {contextLost && (
          <div className="stage-fallback stage-fallback--overlay" aria-live="polite">
            <div className="stage-fallback__frame">
              <img src={flavor.canImageUrl} alt={`${flavor.name} 250 ml can`} />
            </div>
            <p className="hero-hint">Restoring 3D view…</p>
            <button type="button" className="btn-toggle" onClick={handleRetry}>
              Retry 3D view
            </button>
          </div>
        )}
      </div>
    </CanvasErrorBoundary>
  )
}

import * as THREE from 'three'

/**
 * Generates a commercial beverage-shoot studio environment map using PMREMGenerator.
 * Long vertical softbox strips produce crisp specular ribbons along the brushed aluminum
 * lid, neck, rim, and satin-matte printed sleeve of the can.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  envMap: THREE.Texture
  dispose: () => void
} {
  const pmrem = new THREE.PMREMGenerator(renderer)

  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color('#141110')

  const disposables: Array<{ dispose: () => void }> = []

  const addPanel = (
    w: number,
    h: number,
    color: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h)
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(...pos)
    mesh.lookAt(...lookAt)
    envScene.add(mesh)
    disposables.push(geo, mat)
  }

  // Tall left & right softbox strips for crisp vertical metallic reflections
  addPanel(2.6, 18, '#fff7ed', 4.8, [-7.2, 1.5, 6.2])
  addPanel(2.1, 18, '#f0f9ff', 4.4, [7.5, 0.8, 5.5])
  // Bright edge rim kickers to separate the dark can cleanly from colored poster backdrops
  addPanel(1.5, 16, '#ffffff', 5.8, [-6.4, 2.0, -7.2])
  addPanel(1.6, 16, '#f8fafc', 5.2, [6.6, 1.5, -7.0])
  // Overhead softbox for gleaming lid & pull-tab
  addPanel(9.5, 9.5, '#ffffff', 3.4, [0, 9.4, 1.8])
  // Gentle front fill so blacks on the wrap remain velvety and crisp
  addPanel(10, 8, '#e8e5e0', 0.85, [0, 0.8, 11.5])
  // Subtle under-bounce for the bottom aluminum rim
  addPanel(10, 6, '#b0b5bd', 0.9, [0, -7.5, 5.5])

  const roomGeo = new THREE.BoxGeometry(26, 22, 26)
  const roomMat = new THREE.MeshBasicMaterial({
    color: '#181513',
    side: THREE.BackSide,
  })
  const room = new THREE.Mesh(roomGeo, roomMat)
  envScene.add(room)
  disposables.push(roomGeo, roomMat)

  const rt = pmrem.fromScene(envScene, 0.03)
  disposables.forEach((d) => d.dispose())
  pmrem.dispose()

  return {
    envMap: rt.texture,
    dispose: () => {
      rt.dispose()
    },
  }
}

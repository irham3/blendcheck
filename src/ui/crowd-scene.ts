import {
  BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Euler, Float32BufferAttribute, Fog, HemisphereLight,
  InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SpotLight, Vector3, WebGLRenderer,
} from 'three'

/** One umbrella: one wallet's deposit of one amount. */
export interface CrowdItem {
  key: string
  lit: boolean
}
export interface TagSpot {
  key: string
  x: number
  y: number
}
export interface CrowdScene {
  /** How far the umbrellas have opened, 0 to 1. */
  open: { value: number }
  show(items: CrowdItem[]): void
  resize(): void
  run(on: boolean): void
}
interface Options {
  still: boolean
  onFocus(x: number, y: number): void
  onTags(spots: TagSpot[], width: number, height: number): void
}
interface Umbrella extends CrowdItem {
  x: number
  z: number
  targetX: number
  targetZ: number
  glow: number
  seed: number
  grey: string
}

const NIGHT = '#08090b'
const GREYS = ['#7d8490', '#8d949f', '#6b727d', '#9ba1ab', '#747b86']
const LIT = new Color('#e6a413')
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const PANELS = 8
const MAX_UMBRELLAS = 64
const WIDE = 700

/** Eight panels that sag between their ribs, so each one catches the light differently. */
function canopy(): BufferGeometry {
  const across = 6
  const down = 8
  const positions: number[] = []
  const indices: number[] = []
  for (let panel = 0; panel < PANELS; panel++) {
    const base = positions.length / 3
    for (let v = 0; v <= down; v++) {
      for (let u = 0; u <= across; u++) {
        const angle = ((panel + u / across) / PANELS) * Math.PI * 2
        const t = v / down
        const sag = Math.sin((Math.PI * u) / across)
        const radius = t * (1 - 0.1 * sag * t)
        positions.push(Math.cos(angle) * radius, 0.42 * (1 - t ** 1.9) - 0.055 * sag * t, Math.sin(angle) * radius)
      }
    }
    for (let v = 0; v < down; v++) {
      for (let u = 0; u < across; u++) {
        const a = base + v * (across + 1) + u
        const c = a + across + 1
        indices.push(a, a + 1, c, a + 1, c + 1, c)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function crossing(): Mesh[] {
  const ground = new Mesh(new PlaneGeometry(90, 60), new MeshStandardMaterial({ color: '#191b1f', roughness: 0.95 }))
  const paint = new MeshStandardMaterial({ color: '#272a30', roughness: 0.95 })
  const stripe = new PlaneGeometry(1.15, 9)
  const stripes = Array.from({ length: 29 }, (_, index) => {
    const mesh = new Mesh(stripe, paint)
    mesh.position.set((index - 14) * 2.3, 0.01, 0)
    return mesh
  })
  const all = [ground, ...stripes]
  for (const mesh of all) {
    mesh.rotation.x = -Math.PI / 2
    mesh.receiveShadow = true
  }
  return all
}

function sunlight(): DirectionalLight {
  const sun = new DirectionalLight('#fff4de', 2.5)
  sun.position.set(-7, 13, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 40 })
  sun.shadow.radius = 5
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.06
  return sun
}

/** A night crossing seen from above. Throws when the browser has no WebGL. */
export function createCrowdScene(canvas: HTMLCanvasElement, { still, onFocus, onTags }: Options): CrowdScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  scene.background = new Color(NIGHT)
  scene.fog = new Fog(NIGHT, 19, 34)
  const camera = new PerspectiveCamera(30, 1, 0.1, 80)
  const lamp = new SpotLight('#ffe6a8', 0, 24, 0.27, 0.75, 1.2)
  lamp.position.set(0, 14, 2)
  scene.add(new HemisphereLight('#dfe6f2', '#1a1c20', 1.15), sunlight(), lamp, lamp.target, ...crossing())

  const tops = new InstancedMesh(canopy(), new MeshStandardMaterial({ roughness: 0.62, side: DoubleSide }), MAX_UMBRELLAS)
  tops.castShadow = tops.receiveShadow = true
  const poles = new InstancedMesh(new CylinderGeometry(0.025, 0.025, 1.45, 6).translate(0, -0.3, 0), new MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.4 }), MAX_UMBRELLAS)
  const bodies = new InstancedMesh(new CapsuleGeometry(0.24, 0.62, 4, 10).translate(0.1, -0.85, 0), new MeshStandardMaterial({ color: '#0d0e11', roughness: 0.9 }), MAX_UMBRELLAS)
  bodies.castShadow = true
  const parts = [tops, poles, bodies]
  for (const mesh of parts) {
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
  }

  const open = { value: still ? 1 : 0 }
  const matrix = new Matrix4()
  const turn = new Quaternion()
  const tilt = new Euler()
  const point = new Vector3()
  const scale = new Vector3()
  const colour = new Color()
  let crowd: Umbrella[] = []
  let litCount = 0
  let glow = 0
  let width = 1
  let height = 1
  let wide = true
  let running = false
  let frame = 0
  let last = 0
  let clock = 0

  /** Lit umbrellas huddle under the lamp; the rest spread around them in a sunflower pattern. */
  function arrange(): void {
    litCount = crowd.filter((umbrella) => umbrella.lit).length
    const clearing = litCount === 0 ? 0 : 1.12 * Math.sqrt(litCount - 0.5) + (litCount === 1 ? 2.1 : 1.5)
    let place = 0
    crowd.forEach((umbrella, index) => {
      if (umbrella.lit) {
        const radius = litCount > 1 ? 1.18 * Math.sqrt(place + 0.35) : 0
        const angle = place++ * GOLDEN_ANGLE
        umbrella.targetX = Math.cos(angle) * radius
        umbrella.targetZ = Math.sin(angle) * radius
        return
      }
      const radius = Math.sqrt(clearing ** 2 + 1.95 * (index + 0.6))
      const angle = index * GOLDEN_ANGLE + 0.6
      umbrella.targetX = Math.cos(angle) * radius * (wide ? 1.28 : 0.95)
      umbrella.targetZ = Math.sin(angle) * radius * 0.95
    })
    if (still) approach(1)
  }

  /** Moves everything the given share of the way to where it belongs. */
  function approach(share: number): void {
    for (const umbrella of crowd) {
      umbrella.x += (umbrella.targetX - umbrella.x) * share
      umbrella.z += (umbrella.targetZ - umbrella.z) * share
      umbrella.glow += (Number(umbrella.lit) - umbrella.glow) * share
    }
    glow += (Number(litCount > 0) - glow) * share
  }

  function paint(): void {
    const sway = still ? 0 : 1
    crowd.forEach((umbrella, index) => {
      const { seed } = umbrella
      const opened = Math.min(Math.max(open.value * 1.6 - (index * 0.6) / crowd.length, 0), 1)
      point.set(
        umbrella.x + Math.sin(clock * 0.35 + seed) * 0.13 * sway,
        1.55 + umbrella.glow * 0.25 + Math.sin(clock * 1.3 + seed * 3) * 0.025 * sway,
        umbrella.z + Math.cos(clock * 0.3 + seed * 2) * 0.11 * sway,
      )
      turn.setFromEuler(tilt.set(Math.sin(seed * 5) * 0.09, seed + Math.sin(clock * 0.25 + seed) * 0.25 * sway, Math.cos(seed * 7) * 0.09))
      const spread = 0.25 + 0.75 * opened
      tops.setMatrixAt(index, matrix.compose(point, turn, scale.set(spread, 1.6 - 0.6 * opened, spread)))
      tops.setColorAt(index, colour.set(umbrella.grey).lerp(LIT, umbrella.glow))
      matrix.compose(point, turn, scale.set(1, 1, 1))
      poles.setMatrixAt(index, matrix)
      bodies.setMatrixAt(index, matrix)
    })
    for (const mesh of parts) {
      mesh.count = crowd.length
      mesh.instanceMatrix.needsUpdate = true
    }
    if (tops.instanceColor) tops.instanceColor.needsUpdate = true
    lamp.intensity = glow * 90
    renderer.render(scene, camera)
    onTags(crowd.filter((umbrella) => !umbrella.lit && umbrella.glow <= 0.3).map((umbrella) => ({ key: umbrella.key, ...onScreen(umbrella.x, umbrella.z + 1.15) })), width, height)
  }

  function onScreen(x: number, z: number): { x: number; y: number } {
    point.set(x, 1.2, z).project(camera)
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height }
  }

  function tick(now: number): void {
    frame = running ? requestAnimationFrame(tick) : 0
    const elapsed = Math.min((now - last) / 1000, 0.05)
    last = now
    clock += elapsed
    approach(1 - Math.exp(-elapsed * 4.2))
    paint()
  }

  function resize(): void {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    wide = width > WIDE
    const short = height < 520
    const distance = !wide ? 21 : short ? 17 : 20
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.position.set(0, distance * 0.83, distance * 0.6)
    camera.lookAt(0, 0.6, 0)
    // The picture is shifted so the lit umbrellas sit clear of the headline and the panel.
    const shiftX = wide ? width * 0.285 : 0
    const shiftY = -height * (!wide ? 0.02 : short ? 0.2 : 0.11)
    camera.setViewOffset(width, height, -shiftX, -shiftY, width, height)
    camera.updateMatrixWorld()
    arrange()
    const focus = onScreen(0, litCount > 1 ? 1.25 * Math.sqrt(litCount) : 1.25)
    onFocus(focus.x, focus.y)
    if (!running) paint()
  }

  function show(items: CrowdItem[]): void {
    const known = new Map(crowd.map((umbrella) => [umbrella.key, umbrella]))
    // Only so many fit in the picture, and the lit ones must be among them.
    const shown = items.length > MAX_UMBRELLAS ? items.toSorted((a, b) => Number(b.lit) - Number(a.lit)).slice(0, MAX_UMBRELLAS) : items
    const arrivals: Umbrella[] = []
    crowd = shown.map(({ key, lit }, index) => {
      const before = known.get(key)
      if (before) return Object.assign(before, { lit })
      const arrival = { key, lit, x: 0, z: 0, targetX: 0, targetZ: 0, glow: 0, seed: (index * 2.399 + 0.7) % (Math.PI * 2), grey: GREYS[index % GREYS.length]! }
      arrivals.push(arrival)
      return arrival
    })
    arrange()
    for (const umbrella of arrivals) {
      const from = still ? 1 : 1.25
      umbrella.x = umbrella.targetX * from
      umbrella.z = umbrella.targetZ * from
    }
    resize()
  }

  function run(on: boolean): void {
    if (still || on === running) return
    running = on
    if (!on || frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  return { open, show, resize, run }
}

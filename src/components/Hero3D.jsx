import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

const COLORES = ['#ffffff', '#ffffff', '#7cd8d9', '#016d6e', '#293030', '#c7f1f1']
const TOTAL = 27

// Una huellita: almohadilla grande + cuatro dedos, extruida con bisel para que se vea "inflada".
function crearHuella() {
  const pad = new THREE.Shape()
  pad.moveTo(0, -0.62)
  pad.bezierCurveTo(0.55, -0.62, 0.7, -0.2, 0.48, 0.08)
  pad.bezierCurveTo(0.3, 0.3, 0.12, 0.22, 0, 0.22)
  pad.bezierCurveTo(-0.12, 0.22, -0.3, 0.3, -0.48, 0.08)
  pad.bezierCurveTo(-0.7, -0.2, -0.55, -0.62, 0, -0.62)
  const dedo = (x, y, rx, ry, rot) => {
    const s = new THREE.Shape()
    s.absellipse(x, y, rx, ry, 0, Math.PI * 2, false, rot)
    return s
  }
  const formas = [
    pad,
    dedo(-0.62, 0.42, 0.17, 0.23, 0.5),
    dedo(-0.24, 0.72, 0.18, 0.25, 0.15),
    dedo(0.24, 0.72, 0.18, 0.25, -0.15),
    dedo(0.62, 0.42, 0.17, 0.23, -0.5),
  ]
  const geo = new THREE.ExtrudeGeometry(formas, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 2,
    curveSegments: 10,
  })
  geo.center()
  return geo
}

function Huellas({ burst }) {
  const ref = useRef()
  const { viewport, pointer } = useThree()
  const geo = useMemo(crearHuella, [])
  const tmp = useMemo(() => new THREE.Object3D(), [])
  const listo = useRef(false)
  const datos = useMemo(
    () =>
      Array.from({ length: TOTAL }, (_, i) => ({
        x: (Math.random() - 0.5) * 16,
        y: (Math.random() - 0.5) * 10,
        z: -1.5 - Math.random() * 3,
        vx: 0,
        vy: 0,
        sube: 0.15 + Math.random() * 0.35,
        giro: Math.random() * Math.PI * 2,
        vg: (Math.random() - 0.5) * 0.6,
        esc: 0.22 + Math.random() * 0.32,
        fase: Math.random() * 10,
        color: COLORES[i % COLORES.length],
      })),
    [],
  )

  useEffect(() => {
    const c = new THREE.Color()
    datos.forEach((d, i) => ref.current.setColorAt(i, c.set(d.color)))
    ref.current.instanceColor.needsUpdate = true
  }, [datos])

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const t = state.clock.elapsedTime
    const w = viewport.width / 2 + 1.5
    const h = viewport.height / 2 + 1.5
    const px = (pointer.x * viewport.width) / 2
    const py = (pointer.y * viewport.height) / 2
    // Reparte las huellitas dentro de la pantalla real la primera vez.
    if (!listo.current) {
      datos.forEach((d) => {
        d.x = (Math.random() - 0.5) * 2 * w
        d.y = (Math.random() - 0.5) * 2 * h
      })
      listo.current = true
    }
    const b = burst.current
    const k = Math.min(1, 0.45 + viewport.width / 24)
    datos.forEach((d, i) => {
      // El cursor empuja las huellitas, como un soplido.
      const dx = d.x - px
      const dy = d.y - py
      const dist = Math.hypot(dx, dy) || 1
      if (dist < 2.2) {
        const f = (2.2 - dist) * 4 * dt
        d.vx += (dx / dist) * f
        d.vy += (dy / dist) * f
        d.vg += f * 2 * Math.sign(dx)
      }
      if (b.t > 0) {
        const bx = d.x - b.x
        const by = d.y - b.y
        const bd = Math.hypot(bx, by) || 1
        if (bd < 4) {
          const f = (4 - bd) * 0.9 * b.t
          d.vx += (bx / bd) * f
          d.vy += (by / bd) * f
        }
      }
      d.vx *= 0.94
      d.vy *= 0.94
      d.vg *= 0.98
      d.x += d.vx * dt + Math.sin(t * 0.6 + d.fase) * 0.004
      d.y += (d.sube + d.vy) * dt
      d.giro += (0.15 + d.vg) * dt
      if (d.y > h) {
        d.y = -h
        d.x = (Math.random() - 0.5) * w * 2
      }
      if (d.y < -h) d.y = h
      if (d.x > w) d.x = -w
      if (d.x < -w) d.x = w
      tmp.position.set(d.x, d.y, d.z)
      tmp.rotation.set(Math.sin(t * 0.5 + d.fase) * 0.5, Math.cos(t * 0.4 + d.fase) * 0.6, d.giro)
      tmp.scale.setScalar(d.esc * k)
      tmp.updateMatrix()
      ref.current.setMatrixAt(i, tmp.matrix)
    })
    if (b.t > 0) b.t = Math.max(0, b.t - dt * 3)
    ref.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[geo, undefined, TOTAL]}>
      <meshLambertMaterial />
    </instancedMesh>
  )
}

export default function Hero3D({ contenedor }) {
  const burst = useRef({ x: 0, y: 0, t: 0 })
  const [visible, setVisible] = useState(true)
  const [pestana, setPestana] = useState(true)

  useEffect(() => {
    const el = contenedor.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(el)
    const vis = () => setPestana(!document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', vis)
    }
  }, [contenedor])

  return (
    <div className="hero-3d">
      <Canvas
        eventSource={contenedor}
        eventPrefix="client"
        frameloop={visible && pestana ? 'always' : 'never'}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 9], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 6, 8]} intensity={2.2} />
        <directionalLight position={[-6, -2, 4]} intensity={0.6} color="#bff3ef" />
        <Explosion burst={burst} />
        <Huellas burst={burst} />
      </Canvas>
    </div>
  )
}

// Un clic en la portada lanza un "soplido" que dispersa las huellitas.
function Explosion({ burst }) {
  const { viewport, pointer, events } = useThree()
  useEffect(() => {
    const el = events.connected
    if (!el) return
    const onDown = () => {
      burst.current = {
        x: (pointer.x * viewport.width) / 2,
        y: (pointer.y * viewport.height) / 2,
        t: 1,
      }
    }
    el.addEventListener('pointerdown', onDown)
    return () => el.removeEventListener('pointerdown', onDown)
  }, [events.connected, pointer, viewport, burst])
  return null
}

import { useEffect } from 'react'

const HUELLA =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><ellipse cx="12" cy="15.5" rx="4.6" ry="3.8"/><ellipse cx="6" cy="10" rx="1.7" ry="2.2"/><ellipse cx="9.6" cy="6.2" rx="1.8" ry="2.4"/><ellipse cx="14.4" cy="6.2" rx="1.8" ry="2.4"/><ellipse cx="18" cy="10" rx="1.7" ry="2.2"/></svg>'

// Deja huellitas al mover el ratón, alternando pata izquierda y derecha.
export default function RastroHuellas() {
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const capa = document.createElement('div')
    capa.className = 'rastro'
    capa.setAttribute('aria-hidden', 'true')
    document.body.appendChild(capa)
    let ux = null
    let uy = null
    let lado = 1
    const mover = (e) => {
      if (ux === null) {
        ux = e.clientX
        uy = e.clientY
        return
      }
      const dx = e.clientX - ux
      const dy = e.clientY - uy
      if (Math.hypot(dx, dy) < 70) return
      const ang = Math.atan2(dy, dx)
      lado = -lado
      const ox = Math.cos(ang + Math.PI / 2) * 9 * lado
      const oy = Math.sin(ang + Math.PI / 2) * 9 * lado
      const p = document.createElement('span')
      p.innerHTML = HUELLA
      p.style.left = `${e.clientX + ox}px`
      p.style.top = `${e.clientY + oy}px`
      p.style.setProperty('--r', `${(ang * 180) / Math.PI + 90}deg`)
      capa.appendChild(p)
      setTimeout(() => p.remove(), 1400)
      ux = e.clientX
      uy = e.clientY
    }
    window.addEventListener('pointermove', mover, { passive: true })
    return () => {
      window.removeEventListener('pointermove', mover)
      capa.remove()
    }
  }, [])
  return null
}

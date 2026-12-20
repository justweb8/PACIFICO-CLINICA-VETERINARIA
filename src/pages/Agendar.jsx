import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina, Reveal } from '../components/ui'

const vacio = { nombre: '', telefono: '', mascota: '', especie: 'Perro', servicio: '', fecha: '', hora: '', notas: '' }
const limpiar = (s, max) => String(s).replace(/[<>]/g, '').slice(0, max).trim()
// Fecha y hora locales (Perú), no UTC: después de las 19:00 la fecha UTC ya es "mañana".
const dos = (n) => String(n).padStart(2, '0')
const fechaLocal = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
const DIAS = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados']
const fechaTexto = (iso) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function Component() {
  const [params] = useSearchParams()
  const c = useContenido()
  const { clinica, servicios, waLink, tel } = c
  const t = c.paginas.agendar
  const [f, setF] = useState(vacio)
  const [errores, setErrores] = useState({})
  const [hoy, setHoy] = useState('')

  // Lo que se puede precargar desde un enlace: servicios, ofertas y planes que existen (nada inventado en la URL).
  const conocidos = [...servicios.filter((s) => s.slug !== 'urgencias').map((s) => s.nombre), ...c.ofertas.map((o) => o.nombre), ...c.planes.map((p) => `Plan ${p.nombre}`)]
  const sinCitas = t.diasSinCitas ?? [0]

  useEffect(() => {
    const pre = limpiar(params.get('servicio') || '', 60)
    if (pre && conocidos.includes(pre)) setF((x) => ({ ...x, servicio: pre }))
    setHoy(fechaLocal(new Date()))
  }, [params])

  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value })
    if (errores[k]) setErrores({ ...errores, [k]: undefined })
  }

  const enviar = (e) => {
    e.preventDefault()
    const err = {}
    if (limpiar(f.nombre, 60).length < 2) err.nombre = 'Escribe tu nombre.'
    if (!/^[+\d][\d\s-]{6,17}$/.test(f.telefono.trim())) err.telefono = 'Escribe un teléfono válido.'
    if (limpiar(f.mascota, 40).length < 1) err.mascota = 'Escribe el nombre de tu mascota.'
    if (!f.servicio) err.servicio = 'Elige un servicio.'
    const ahora = new Date()
    const hoyLocal = fechaLocal(ahora)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha)) err.fecha = 'Elige una fecha.'
    else if (f.fecha < hoyLocal) err.fecha = 'La fecha ya pasó.'
    else {
      const [a, m, d] = f.fecha.split('-').map(Number)
      const dia = new Date(a, m - 1, d).getDay()
      if (sinCitas.includes(dia)) err.fecha = `Los ${DIAS[dia]} solo atendemos urgencias. Elige otro día o llámanos.`
    }
    if (!f.hora) err.hora = 'Elige una hora.'
    else if (!err.fecha && f.fecha === hoyLocal && f.hora <= `${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`)
      err.hora = 'Esa hora ya pasó. Elige una más tarde.'
    setErrores(err)
    if (Object.keys(err).length) return
    const msg =
      `Hola ${clinica.nombre}, quiero agendar una cita:\n` +
      `• Nombre: ${limpiar(f.nombre, 60)}\n` +
      `• Teléfono: ${limpiar(f.telefono, 20)}\n` +
      `• Mascota: ${limpiar(f.mascota, 40)} (${f.especie})\n` +
      `• Servicio: ${limpiar(f.servicio, 60)}\n` +
      `• Fecha: ${fechaTexto(f.fecha)} a las ${f.hora}` +
      (f.notas.trim() ? `\n• Notas: ${limpiar(f.notas, 400)}` : '')
    window.open(waLink(msg), '_blank', 'noopener,noreferrer')
  }

  const campo = (k, label, input) => (
    <label className={`campo ${errores[k] ? 'campo-error' : ''}`}>
      <span>{label}</span>
      {input}
      {errores[k] && (
        <small role="alert" id={`err-${k}`}>
          {errores[k]}
        </small>
      )}
    </label>
  )

  // Las urgencias no se agendan (se llama directo), por eso no están en la lista.
  const opcionesServ = servicios.filter((s) => s.slug !== 'urgencias').map((s) => s.nombre)
  if (f.servicio && !opcionesServ.includes(f.servicio)) opcionesServ.unshift(f.servicio)

  return (
    <>
      <Seo titulo={t.seoTitulo} descripcion={t.seoDescripcion} ruta="/agendar" schema={schemaMigas(c, [{ nombre: 'Agendar cita', ruta: '/agendar' }])} />
      <CabeceraPagina etiqueta={t.etiqueta} titulo={t.titulo} texto={t.texto} />
      <section className="seccion crema">
        <div className="contenedor agendar">
          <Reveal as="form" className="form" onSubmit={enviar} noValidate>
            <div className="form-grid">
              {campo('nombre', 'Tu nombre', <input value={f.nombre} onChange={set('nombre')} maxLength={60} autoComplete="name" aria-invalid={!!errores.nombre} />)}
              {campo(
                'telefono',
                'Teléfono',
                <input value={f.telefono} onChange={set('telefono')} maxLength={18} inputMode="tel" autoComplete="tel" placeholder="999 999 999" aria-invalid={!!errores.telefono} />,
              )}
              {campo('mascota', 'Nombre de tu mascota', <input value={f.mascota} onChange={set('mascota')} maxLength={40} aria-invalid={!!errores.mascota} />)}
              {campo(
                'especie',
                'Especie',
                <select value={f.especie} onChange={set('especie')}>
                  {t.especies.map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </select>,
              )}
              {campo(
                'servicio',
                'Servicio',
                <select value={f.servicio} onChange={set('servicio')} aria-invalid={!!errores.servicio}>
                  <option value="">Elige un servicio</option>
                  {opcionesServ.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>,
              )}
              {campo('fecha', 'Fecha', <input type="date" value={f.fecha} min={hoy || undefined} onChange={set('fecha')} aria-invalid={!!errores.fecha} />)}
              {campo(
                'hora',
                'Hora',
                <select value={f.hora} onChange={set('hora')} aria-invalid={!!errores.hora}>
                  <option value="">Elige una hora</option>
                  {t.horas.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>,
              )}
            </div>
            {campo('notas', 'Algo que debamos saber (opcional)', <textarea rows={3} value={f.notas} onChange={set('notas')} maxLength={400} />)}
            <button className="btn btn-primario btn-ancho" type="submit">
              <span>Enviar por WhatsApp</span>
              <Icon name="whatsapp" size={20} />
            </button>
            <p className="nota">{t.nota}</p>
          </Reveal>
          <Reveal delay={120} className="agendar-lado">
            <div className="urgencia-card">
              <Icon name="siren" size={36} />
              <h2>{t.urgenciaTitulo}</h2>
              <p>{t.urgenciaTexto}</p>
              <a className="btn btn-blanco btn-ancho" href={tel(clinica.telefonoUrgencias)}>
                <span>{clinica.telefonoUrgencias}</span>
                <Icon name="phone" size={18} />
              </a>
            </div>
            <ul className="horario horario-card">
              {clinica.horario.map((h) => (
                <li key={h.dias}>
                  <span>{h.dias}</span>
                  <b>{h.horas}</b>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  )
}

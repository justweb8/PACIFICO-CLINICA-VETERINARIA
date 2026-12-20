import { useState } from 'react'
import { useContenido } from '../contenido'
import Icon from '../components/Icon'
import Seo, { schemaMigas } from '../components/Seo'
import { CabeceraPagina } from '../components/ui'
import { PANEL_ACTIVO } from '../ajustes'

// Libro de Reclamaciones virtual (Código de Protección y Defensa del Consumidor, D.S. 011-2011-PCM).
// Con el panel encendido se guarda en la base de datos de Cloudflare y el dueño lo responde desde el panel.
// Con el panel apagado se envía a la clínica por WhatsApp (o correo) y el cliente imprime su constancia.

const vacio = {
  nombre: '',
  documentoTipo: 'DNI',
  documento: '',
  domicilio: '',
  telefono: '',
  email: '',
  menor: false,
  apoderado: '',
  bienTipo: 'Servicio',
  monto: '',
  bien: '',
  tipo: 'Reclamo',
  detalle: '',
  pedido: '',
  acepto: false,
}

const textoReclamo = (r, clinica) =>
  [
    `LIBRO DE RECLAMACIONES · ${r.tipo.toUpperCase()} ${r.codigo}`,
    `Fecha: ${new Date(r.fecha).toLocaleString('es-PE')}`,
    '',
    `Nombre: ${r.nombre}`,
    `${r.documentoTipo}: ${r.documento}`,
    `Domicilio: ${r.domicilio}`,
    `Teléfono: ${r.telefono}`,
    `Correo: ${r.email}`,
    r.menor ? `Menor de edad. Apoderado: ${r.apoderado}` : '',
    '',
    `${r.bienTipo}: ${r.bien}`,
    r.monto ? `Monto reclamado: ${clinica.moneda} ${r.monto}` : '',
    '',
    `Detalle: ${r.detalle}`,
    `Pedido: ${r.pedido}`,
  ]
    .filter((l, i, a) => l || a[i - 1])
    .join('\n')

export function Component() {
  const c = useContenido()
  const { legal, clinica } = c
  const [f, setF] = useState(vacio)
  const [errores, setErrores] = useState({})
  const [estado, setEstado] = useState('editando')
  const [registro, setRegistro] = useState(null)

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setF({ ...f, [k]: v })
    if (errores[k]) setErrores({ ...errores, [k]: undefined })
  }

  const enviar = async (e) => {
    e.preventDefault()
    const err = {}
    if (f.nombre.trim().length < 3) err.nombre = 'Escribe tu nombre completo.'
    if (!/^[A-Za-z0-9]{8,12}$/.test(f.documento.trim())) err.documento = 'Escribe un número de documento válido.'
    if (f.domicilio.trim().length < 5) err.domicilio = 'Escribe tu domicilio.'
    if (!/^[+\d][\d\s-]{6,17}$/.test(f.telefono.trim())) err.telefono = 'Escribe un teléfono válido.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) err.email = 'Escribe un correo válido.'
    if (f.menor && f.apoderado.trim().length < 3) err.apoderado = 'Escribe el nombre del padre, madre o apoderado.'
    if (f.bien.trim().length < 3) err.bien = 'Describe el producto o servicio.'
    if (f.detalle.trim().length < 10) err.detalle = 'Cuéntanos qué pasó.'
    if (f.pedido.trim().length < 3) err.pedido = 'Cuéntanos qué solución esperas.'
    if (!f.acepto) err.acepto = 'Debes aceptar para continuar.'
    setErrores(err)
    if (Object.keys(err).length) return
    if (!PANEL_ACTIVO) {
      // Sin panel: código y fecha en el navegador, y se envía a la clínica por WhatsApp (o correo).
      const fecha = new Date()
      const d2 = (n) => String(n).padStart(2, '0')
      const codigo = `${f.tipo === 'Queja' ? 'Q' : 'R'}-${fecha.getFullYear()}${d2(fecha.getMonth() + 1)}${d2(fecha.getDate())}-${d2(fecha.getHours())}${d2(fecha.getMinutes())}${Math.floor(Math.random() * 90 + 10)}`
      const reg = { ...f, codigo, fecha: fecha.toISOString() }
      setRegistro(reg)
      setEstado('listo')
      window.open(c.waLink(textoReclamo(reg, clinica)), '_blank', 'noopener')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setEstado('enviando')
    try {
      const r = await fetch('/api/reclamos', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(f),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'No se pudo registrar.')
      setRegistro({ ...f, codigo: d.codigo, fecha: d.fecha })
      setEstado('listo')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (er) {
      setEstado('editando')
      setErrores({ general: er.message === 'Failed to fetch' ? 'Sin conexión. Inténtalo de nuevo.' : er.message })
    }
  }

  const campo = (k, label, input, ancho) => (
    <label className={`campo ${errores[k] ? 'campo-error' : ''} ${ancho ? 'campo-ancho' : ''}`}>
      <span>{label}</span>
      {input}
      {errores[k] && <small role="alert">{errores[k]}</small>}
    </label>
  )

  return (
    <>
      <Seo
        titulo="Libro de Reclamaciones"
        descripcion={`Libro de Reclamaciones virtual de ${clinica.nombre}, conforme al Código de Protección y Defensa del Consumidor.`}
        ruta="/libro-de-reclamaciones"
        schema={schemaMigas(c, [{ nombre: 'Libro de Reclamaciones', ruta: '/libro-de-reclamaciones' }])}
      />
      <CabeceraPagina
        etiqueta="Legal"
        titulo="Libro de Reclamaciones"
        texto="Conforme a lo establecido en el Código de Protección y Defensa del Consumidor."
      />
      <section className="seccion crema">
        <div className="contenedor libro">
          <div className="libro-proveedor">
            <Icon name="book" size={40} />
            <div>
              <b>{legal.razonSocial}</b>
              <span>RUC {legal.ruc}</span>
              <span>{legal.direccionFiscal}</span>
            </div>
          </div>

          {estado === 'listo' && registro ? (
            <div className="libro-ok" role="status">
              <h2>
                <Icon name="check" size={26} /> Registramos tu {registro.tipo.toLowerCase()}
              </h2>
              <p>
                Código: <b>{registro.codigo}</b> · Fecha: {new Date(registro.fecha).toLocaleString('es-PE')}
              </p>
              {!PANEL_ACTIVO && (
                <p>
                  <b>Importante:</b> envíalo a la clínica con uno de estos botones para que quede registrado.
                </p>
              )}
              <p>Te responderemos a {registro.email} en un plazo máximo de 15 días hábiles. Guarda o imprime esta constancia.</p>
              <dl>
                <dt>Consumidor</dt>
                <dd>
                  {registro.nombre} · {registro.documentoTipo} {registro.documento}
                </dd>
                <dt>{registro.bienTipo}</dt>
                <dd>
                  {registro.bien}
                  {registro.monto ? ` · Monto: ${clinica.moneda} ${registro.monto}` : ''}
                </dd>
                <dt>Detalle</dt>
                <dd>{registro.detalle}</dd>
                <dt>Pedido</dt>
                <dd>{registro.pedido}</dd>
              </dl>
              <div className="libro-acciones">
                {!PANEL_ACTIVO && (
                  <>
                    <a className="btn btn-primario" href={c.waLink(textoReclamo(registro, clinica))} target="_blank" rel="noopener noreferrer">
                      <Icon name="whatsapp" size={18} />
                      <span>Enviar por WhatsApp</span>
                    </a>
                    <a
                      className="btn btn-secundario"
                      href={`mailto:${clinica.email}?subject=${encodeURIComponent(`Libro de Reclamaciones ${registro.codigo}`)}&body=${encodeURIComponent(textoReclamo(registro, clinica))}`}
                    >
                      <span>Enviar por correo</span>
                    </a>
                  </>
                )}
                <button className="btn btn-secundario" onClick={() => window.print()}>
                  <span>Imprimir constancia</span>
                </button>
              </div>
            </div>
          ) : (
            <form className="form" onSubmit={enviar} noValidate>
              <h2 className="titulo-md">1. Tus datos</h2>
              <div className="form-grid">
                {campo('nombre', 'Nombre completo', <input value={f.nombre} onChange={set('nombre')} maxLength={100} autoComplete="name" />, true)}
                {campo(
                  'documentoTipo',
                  'Tipo de documento',
                  <select value={f.documentoTipo} onChange={set('documentoTipo')}>
                    <option>DNI</option>
                    <option>Carné de extranjería</option>
                    <option>Pasaporte</option>
                    <option>RUC</option>
                  </select>,
                )}
                {campo('documento', 'Número de documento', <input value={f.documento} onChange={set('documento')} maxLength={12} />)}
                {campo(
                  'domicilio',
                  'Domicilio',
                  <input value={f.domicilio} onChange={set('domicilio')} maxLength={160} autoComplete="street-address" />,
                  true,
                )}
                {campo(
                  'telefono',
                  'Teléfono',
                  <input value={f.telefono} onChange={set('telefono')} maxLength={18} inputMode="tel" autoComplete="tel" />,
                )}
                {campo(
                  'email',
                  'Correo electrónico',
                  <input type="email" value={f.email} onChange={set('email')} maxLength={120} autoComplete="email" />,
                )}
              </div>
              <label className="check">
                <input type="checkbox" checked={f.menor} onChange={set('menor')} /> Soy menor de edad
              </label>
              {f.menor &&
                campo('apoderado', 'Nombre del padre, madre o apoderado', <input value={f.apoderado} onChange={set('apoderado')} maxLength={100} />)}

              <h2 className="titulo-md">2. Producto o servicio</h2>
              <div className="form-grid">
                {campo(
                  'bienTipo',
                  'Tipo',
                  <select value={f.bienTipo} onChange={set('bienTipo')}>
                    <option>Servicio</option>
                    <option>Producto</option>
                  </select>,
                )}
                {campo(
                  'monto',
                  `Monto reclamado (${clinica.moneda}, opcional)`,
                  <input value={f.monto} onChange={set('monto')} maxLength={10} inputMode="decimal" />,
                )}
                {campo(
                  'bien',
                  'Descripción',
                  <input value={f.bien} onChange={set('bien')} maxLength={200} placeholder="Ej.: Baño y corte del 20 de octubre" />,
                  true,
                )}
              </div>

              <h2 className="titulo-md">3. Detalle</h2>
              <div className="libro-tipo" role="radiogroup" aria-label="Tipo">
                {[
                  ['Reclamo', 'Disconformidad con un producto o servicio.'],
                  ['Queja', 'Malestar con la atención, no con el producto o servicio.'],
                ].map(([v, d]) => (
                  <label key={v} className={f.tipo === v ? 'on' : ''}>
                    <input type="radio" name="tipo" value={v} checked={f.tipo === v} onChange={set('tipo')} />
                    <b>{v}</b>
                    <small>{d}</small>
                  </label>
                ))}
              </div>
              {campo('detalle', 'Detalle', <textarea rows={5} value={f.detalle} onChange={set('detalle')} maxLength={2000} />)}
              {campo('pedido', 'Pedido (qué solución esperas)', <textarea rows={3} value={f.pedido} onChange={set('pedido')} maxLength={1000} />)}

              <label className={`check ${errores.acepto ? 'campo-error' : ''}`}>
                <input type="checkbox" checked={f.acepto} onChange={set('acepto')} /> Declaro que los datos son verdaderos y acepto que{' '}
                {clinica.nombre} los use solo para atender este reclamo.
              </label>
              {errores.acepto && <small className="error-suelto">{errores.acepto}</small>}
              {errores.general && (
                <p className="error-suelto" role="alert">
                  {errores.general}
                </p>
              )}

              <button className="btn btn-primario btn-ancho" type="submit" disabled={estado === 'enviando'}>
                <span>{estado === 'enviando' ? 'Enviando…' : 'Registrar'}</span>
                <Icon name="arrow" size={18} />
              </button>
              <p className="nota">
                La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una
                denuncia ante el INDECOPI. El proveedor debe responder en un plazo no mayor a 15 días hábiles.
              </p>
            </form>
          )}
        </div>
      </section>
    </>
  )
}

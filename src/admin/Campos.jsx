import { useRef, useState } from 'react'
import Icon, { nombresIconos } from '../components/Icon'

// Motor de formularios del panel: dibuja cada campo del esquema y devuelve el valor nuevo.

export const leer = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? o : o[k]), obj)

export function poner(obj, ruta, valor) {
  const [k, ...resto] = ruta.split('.')
  const copia = Array.isArray(obj) ? [...obj] : { ...obj }
  copia[k] = resto.length ? poner(obj?.[k] ?? {}, resto.join('.'), valor) : valor
  return copia
}

// Reduce la foto en el navegador antes de subirla: más rápida para el dueño y para la página.
async function procesarImagen(archivo, max, transparente) {
  const url = URL.createObjectURL(archivo)
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = () => mal(new Error('No se pudo leer la imagen. Prueba con JPG o PNG.'))
      i.src = url
    })
    const escala = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * escala)
    const h = Math.round(img.naturalHeight * escala)
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    cv.getContext('2d').drawImage(img, 0, 0, w, h)
    const comoBlob = (tipo, q) => new Promise((ok) => cv.toBlob(ok, tipo, q))
    let blob = await comoBlob('image/webp', 0.84)
    // Navegadores sin WebP: PNG si necesita transparencia, si no JPG.
    if (!blob || blob.type !== 'image/webp') blob = await comoBlob(transparente ? 'image/png' : 'image/jpeg', 0.86)
    return { blob, w, h }
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function subir(blob) {
  const fd = new FormData()
  fd.append('archivo', blob, 'foto')
  const r = await fetch('/api/imagenes', { method: 'POST', body: fd })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'No se pudo subir la imagen.')
  return d.url
}

function CampoImagen({ def, valor, cambiar, ponerRaiz }) {
  const input = useRef()
  const [estado, setEstado] = useState('')
  const elegir = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    if (!archivo.type.startsWith('image/')) return setEstado('Elige un archivo de imagen.')
    setEstado('Subiendo…')
    try {
      const { blob, w, h } = await procesarImagen(archivo, def.max || 1600, def.transparente)
      const url = await subir(blob)
      const cambios = {}
      if (def.variante) {
        const chica = await procesarImagen(archivo, def.variante.max, def.transparente)
        cambios[def.variante.k] = await subir(chica.blob)
      }
      if (def.medidas) {
        cambios[def.medidas.ancho] = w
        cambios[def.medidas.alto] = h
      }
      if (Object.keys(cambios).length) ponerRaiz({ [def.k]: url, ...cambios })
      else cambiar(url)
      setEstado('')
    } catch (er) {
      setEstado(er.message)
    }
  }
  return (
    <div className={`a-img ${def.transparente ? 'a-img-trans' : ''}`}>
      <div className="a-img-vista">{valor ? <img src={valor} alt="" /> : <Icon name="paw" size={34} />}</div>
      <div className="a-img-acc">
        <button type="button" className="a-btn" onClick={() => input.current.click()} disabled={estado === 'Subiendo…'}>
          {estado === 'Subiendo…' ? 'Subiendo…' : valor ? 'Cambiar foto' : 'Subir foto'}
        </button>
        {valor && !def.medidas && (
          <button type="button" className="a-btn a-btn-suave" onClick={() => cambiar('')}>
            Quitar
          </button>
        )}
        {estado && estado !== 'Subiendo…' && <small className="a-error">{estado}</small>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={elegir} />
      </div>
    </div>
  )
}

function CampoIcono({ valor, cambiar }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <div className="a-icono">
      <button type="button" className="a-btn a-btn-suave" onClick={() => setAbierto(!abierto)}>
        <Icon name={valor} size={20} /> {abierto ? 'Cerrar' : 'Elegir ícono'}
      </button>
      {abierto && (
        <div className="a-iconos">
          {nombresIconos.map((n) => (
            <button
              key={n}
              type="button"
              className={n === valor ? 'on' : ''}
              title={n}
              onClick={() => {
                cambiar(n)
                setAbierto(false)
              }}
            >
              <Icon name={n} size={22} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Lista({ def, valor = [], cambiar }) {
  const mover = (i, d) => {
    const v = [...valor]
    ;[v[i], v[i + d]] = [v[i + d], v[i]]
    cambiar(v)
  }
  const Entrada = def.largo ? 'textarea' : 'input'
  return (
    <div className="a-lista">
      {valor.map((x, i) => (
        <div key={i} className="a-lista-fila">
          <span className="a-num">{i + 1}</span>
          <Entrada
            value={x}
            rows={def.largo ? 2 : undefined}
            placeholder={def.placeholder}
            onChange={(e) => cambiar(valor.map((y, j) => (j === i ? e.target.value : y)))}
          />
          <div className="a-mini">
            <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">
              ↑
            </button>
            <button type="button" onClick={() => mover(i, 1)} disabled={i === valor.length - 1} aria-label="Bajar">
              ↓
            </button>
            <button type="button" onClick={() => cambiar(valor.filter((_, j) => j !== i))} aria-label="Quitar" className="a-quitar">
              ✕
            </button>
          </div>
        </div>
      ))}
      {(!def.max || valor.length < def.max) && (
        <button type="button" className="a-agregar" onClick={() => cambiar([...valor, ''])}>
          + Agregar
        </button>
      )}
    </div>
  )
}

function Coleccion({ def, valor = [], cambiar, ponerRaiz }) {
  const [abierto, setAbierto] = useState(null)
  const mover = (i, d) => {
    const v = [...valor]
    ;[v[i], v[i + d]] = [v[i + d], v[i]]
    cambiar(v)
    if (abierto === i) setAbierto(i + d)
  }
  const quitar = (i) => {
    const nombre = def.tituloItem?.(valor[i]) || `elemento ${i + 1}`
    if (!window.confirm(`¿Eliminar "${nombre}"? Podrás recuperarlo desde Historial después de guardar.`)) return
    cambiar(valor.filter((_, j) => j !== i))
    setAbierto(null)
  }
  const duplicar = (i) => {
    const copia = { ...structuredClone(valor[i]), ...(valor[i].id ? { id: def.nuevo().id } : {}), ...('slug' in valor[i] ? { slug: '' } : {}) }
    const v = [...valor]
    v.splice(i + 1, 0, copia)
    cambiar(v)
    setAbierto(i + 1)
  }
  return (
    <div className="a-col">
      {valor.map((item, i) => (
        <div key={i} className={`a-item ${abierto === i ? 'on' : ''}`}>
          <div className="a-item-cab">
            <button type="button" className="a-item-tit" onClick={() => setAbierto(abierto === i ? null : i)} aria-expanded={abierto === i}>
              {item.foto ? (
                <img src={item.foto} alt="" />
              ) : item.icono ? (
                <Icon name={item.icono} size={20} />
              ) : (
                <span className="a-num">{i + 1}</span>
              )}
              <span>{def.tituloItem?.(item) || `Elemento ${i + 1}`}</span>
            </button>
            <div className="a-mini">
              <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">
                ↑
              </button>
              <button type="button" onClick={() => mover(i, 1)} disabled={i === valor.length - 1} aria-label="Bajar">
                ↓
              </button>
              <button type="button" onClick={() => duplicar(i)} aria-label="Duplicar" title="Duplicar">
                ⧉
              </button>
              <button type="button" onClick={() => quitar(i)} aria-label="Eliminar" className="a-quitar">
                ✕
              </button>
            </div>
          </div>
          {abierto === i && (
            <div className="a-item-cuerpo">
              {def.campos.map((c) => (
                <Campo
                  key={c.k}
                  def={c}
                  valor={item[c.k]}
                  cambiar={(v) => cambiar(valor.map((x, j) => (j === i ? { ...x, [c.k]: v } : x)))}
                  ponerRaiz={ponerRaiz}
                />
              ))}
            </div>
          )}
        </div>
      ))}
      <button
        type="button"
        className="a-agregar"
        onClick={() => {
          cambiar([...valor, def.nuevo()])
          setAbierto(valor.length)
        }}
      >
        + Agregar {def.label.toLowerCase().replace(/s$/, '')}
      </button>
    </div>
  )
}

// Un campo del esquema. `valor` es el valor actual; `cambiar(v)` lo reemplaza;
// `ponerRaiz({ruta: valor})` cambia varias rutas del contenido a la vez (para fotos con versión móvil).
export function Campo({ def, valor, cambiar, ponerRaiz, raiz }) {
  if (def.tipo === 'titulo') return <h3 className="a-sep">{def.label}</h3>
  if (def.tipo === 'grupo') return <Grupo def={def} raiz={raiz} ponerRaiz={ponerRaiz} />

  let control
  switch (def.tipo) {
    case 'parrafo':
      control = <textarea rows={def.filas || 3} value={valor ?? ''} maxLength={def.max} onChange={(e) => cambiar(e.target.value)} />
      break
    case 'numero':
      control = (
        <input
          type="number"
          step={def.paso || 'any'}
          value={valor ?? 0}
          onChange={(e) => cambiar(e.target.value === '' ? 0 : Number(e.target.value))}
        />
      )
      break
    case 'fecha':
      control = <input type="date" value={valor ?? ''} onChange={(e) => cambiar(e.target.value)} />
      break
    case 'sino':
      control = (
        <button type="button" role="switch" aria-checked={!!valor} className={`a-switch ${valor ? 'on' : ''}`} onClick={() => cambiar(!valor)}>
          <span />
          {valor ? 'Sí' : 'No'}
        </button>
      )
      break
    case 'opciones':
      control = (
        <select value={valor ?? ''} onChange={(e) => cambiar(e.target.value)}>
          {def.opciones.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      )
      break
    case 'estrellas':
      control = (
        <div className="a-estrellas">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className={n <= valor ? 'on' : ''} onClick={() => cambiar(n)} aria-label={`${n} estrellas`}>
              ★
            </button>
          ))}
        </div>
      )
      break
    case 'vector':
      control = (
        <div className="a-vector">
          {Array.from({ length: def.n }, (_, i) => (
            <input
              key={i}
              type="number"
              step="0.001"
              value={valor?.[i] ?? 0}
              onChange={(e) => cambiar(Array.from({ length: def.n }, (_, j) => (j === i ? Number(e.target.value) : (valor?.[j] ?? 0))))}
            />
          ))}
        </div>
      )
      break
    case 'icono':
      control = <CampoIcono valor={valor} cambiar={cambiar} />
      break
    case 'imagen':
      control = <CampoImagen def={def} valor={valor} cambiar={cambiar} ponerRaiz={ponerRaiz} />
      break
    case 'lista':
      control = <Lista def={def} valor={valor} cambiar={cambiar} />
      break
    case 'coleccion':
      control = <Coleccion def={def} valor={valor} cambiar={cambiar} ponerRaiz={ponerRaiz} />
      break
    default:
      control = (
        <div className={def.prefijo ? 'a-prefijo' : undefined}>
          {def.prefijo && <span>{def.prefijo}</span>}
          <input
            value={valor ?? ''}
            placeholder={def.placeholder}
            maxLength={def.max}
            onChange={(e) => cambiar(def.filtro ? def.filtro(e.target.value) : e.target.value)}
          />
        </div>
      )
  }

  const bloque = def.tipo === 'coleccion' || def.tipo === 'lista'
  return (
    <div className={`a-campo ${bloque ? 'a-campo-bloque' : ''}`}>
      <span className="a-label">
        {def.label}
        {def.max && typeof valor === 'string' && (!def.tipo || def.tipo === 'texto' || def.tipo === 'parrafo') && (
          <small className={valor.length > def.max * 0.95 ? 'a-alerta' : ''}>
            {valor.length}/{def.max}
          </small>
        )}
      </span>
      {control}
      {def.ayuda && <small className="a-ayuda">{def.ayuda}</small>}
    </div>
  )
}

function Grupo({ def, raiz, ponerRaiz }) {
  const [abierto, setAbierto] = useState(!def.plegado)
  return (
    <div className="a-grupo">
      <button type="button" className="a-grupo-cab" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
        {abierto ? '▾' : '▸'} {def.label}
      </button>
      {abierto && (
        <div className="a-grupo-cuerpo">
          {def.ayuda && <small className="a-ayuda">{def.ayuda}</small>}
          {def.campos.map((c) => (
            <Campo key={c.k} def={c} valor={leer(raiz, c.k)} cambiar={(v) => ponerRaiz({ [c.k]: v })} ponerRaiz={ponerRaiz} raiz={raiz} />
          ))}
        </div>
      )}
    </div>
  )
}

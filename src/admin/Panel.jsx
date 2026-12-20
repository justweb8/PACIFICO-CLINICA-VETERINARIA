import { useCallback, useEffect, useMemo, useState } from 'react'
import { Head } from 'vite-react-ssg'
import base from '../contenido.json'
import { combinar } from '../combinar'
import Icon from '../components/Icon'
import { Campo, leer, poner } from './Campos'
import { secciones } from './esquema'
import './admin.css'

// Panel de administración (/admin). Solo entra el dueño: la cuenta se crea con el código de activación
// que se configura en Cloudflare. Todo lo que se guarda aquí se publica en la página.

const BORRADOR = 'vetcan-panel-borrador'
const extras = [
  { id: 'reclamos', titulo: 'Reclamos', icono: 'book' },
  { id: 'historial', titulo: 'Historial', icono: 'clock' },
  { id: 'cuenta', titulo: 'Mi cuenta', icono: 'lock' },
]

const api = async (url, opciones = {}) => {
  const r = await fetch(url, {
    ...opciones,
    headers: opciones.body ? { 'content-type': 'application/json', ...opciones.headers } : opciones.headers,
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) {
    const e = new Error(d.error || `Error ${r.status}`)
    e.estado = r.status
    throw e
  }
  return d
}

const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'servicio'

// Antes de guardar: los servicios y guías nuevos reciben su dirección web a partir del nombre o título.
const conSlug = (lista = [], nombre) => {
  const usados = new Set()
  return lista.map((s) => {
    let slug = s.slug || slugify(nombre(s))
    let n = 2
    while (usados.has(slug)) slug = `${s.slug || slugify(nombre(s))}-${n++}`
    usados.add(slug)
    return { ...s, slug }
  })
}

function completar(c) {
  return { ...c, servicios: conSlug(c.servicios, (s) => s.nombre), consejos: conSlug(c.consejos, (g) => g.titulo) }
}

export function Component() {
  const [fase, setFase] = useState('cargando') // cargando | login | listo | sin-servidor
  const [email, setEmail] = useState('')

  useEffect(() => {
    api('/api/sesion')
      .then((d) => {
        setEmail(d.email)
        setFase('listo')
      })
      .catch((e) => setFase(e.estado === 401 ? 'login' : 'sin-servidor'))
  }, [])

  return (
    <div className="admin">
      <Head>
        <title>Panel · VetCan</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {fase === 'cargando' && <p className="a-centro">Cargando panel…</p>}
      {fase === 'sin-servidor' && (
        <div className="a-login">
          <h1>El panel no está conectado</h1>
          <p>
            No se pudo hablar con el servidor. En tu PC, abre el panel con <code>npm run panel</code>. En internet, revisa la conexión con Cloudflare
            (PANEL.md).
          </p>
        </div>
      )}
      {fase === 'login' && (
        <Acceso
          alEntrar={(e) => {
            setEmail(e)
            setFase('listo')
          }}
        />
      )}
      {fase === 'listo' && <Editor email={email} alSalir={() => setFase('login')} />}
    </div>
  )
}

function Acceso({ alEntrar }) {
  const [modo, setModo] = useState('entrar')
  const [f, setF] = useState({ email: '', clave: '', codigo: '', clave2: '' })
  const [msg, setMsg] = useState('')
  const [enviando, setEnviando] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const enviar = async (e) => {
    e.preventDefault()
    setMsg('')
    if (modo === 'activar' && f.clave !== f.clave2) return setMsg('Las contraseñas no coinciden.')
    setEnviando(true)
    try {
      const d =
        modo === 'entrar'
          ? await api('/api/login', { method: 'POST', body: JSON.stringify({ email: f.email, clave: f.clave }) })
          : await api('/api/activar', { method: 'POST', body: JSON.stringify({ email: f.email, clave: f.clave, codigo: f.codigo.trim() }) })
      alEntrar(d.email)
    } catch (er) {
      setMsg(er.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className="a-login" onSubmit={enviar}>
      <img src={base.clinica.logoIcono} alt="" width="64" height="64" />
      <h1>{modo === 'entrar' ? 'Panel de administración' : 'Activar o recuperar cuenta'}</h1>
      {modo === 'activar' && <p>Escribe el código de activación que te dieron, tu correo autorizado y una contraseña nueva.</p>}
      {modo === 'activar' && (
        <label>
          <span>Código de activación</span>
          <input value={f.codigo} onChange={set('codigo')} autoComplete="one-time-code" required />
        </label>
      )}
      <label>
        <span>Correo</span>
        <input type="email" value={f.email} onChange={set('email')} autoComplete="username" required />
      </label>
      <label>
        <span>{modo === 'entrar' ? 'Contraseña' : 'Contraseña nueva'}</span>
        <input
          type="password"
          value={f.clave}
          onChange={set('clave')}
          autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
          required
        />
      </label>
      {modo === 'activar' && (
        <>
          <label>
            <span>Repite la contraseña</span>
            <input type="password" value={f.clave2} onChange={set('clave2')} autoComplete="new-password" required />
          </label>
          <small>Mínimo 10 caracteres, con letras y números.</small>
        </>
      )}
      {msg && (
        <p className="a-error" role="alert">
          {msg}
        </p>
      )}
      <button className="a-btn a-btn-grande" disabled={enviando}>
        {enviando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Guardar y entrar'}
      </button>
      <button type="button" className="a-enlace" onClick={() => setModo(modo === 'entrar' ? 'activar' : 'entrar')}>
        {modo === 'entrar' ? '¿Primera vez o olvidaste tu contraseña?' : 'Volver a iniciar sesión'}
      </button>
    </form>
  )
}

function Editor({ email, alSalir }) {
  const [datos, setDatos] = useState(null)
  const [guardadoJson, setGuardadoJson] = useState('')
  const [version, setVersion] = useState(0)
  const [vista, setVista] = useState('general')
  const [aviso, setAviso] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [borrador, setBorrador] = useState(null)
  const [menu, setMenu] = useState(false)

  const cargar = useCallback(async () => {
    let c = base
    let v = 0
    try {
      const d = await api('/api/contenido')
      c = combinar(base, d.contenido)
      v = d.version
    } catch (e) {
      if (e.estado !== 404) throw e
    }
    const { version: _, ...limpio } = c
    setDatos(limpio)
    setGuardadoJson(JSON.stringify(limpio))
    setVersion(v)
    try {
      const b = JSON.parse(localStorage.getItem(BORRADOR) || 'null')
      if (b && b.version === v && JSON.stringify(b.datos) !== JSON.stringify(limpio)) setBorrador(b)
    } catch {
      /* sin almacenamiento */
    }
  }, [])

  useEffect(() => {
    cargar().catch((e) => setAviso({ tipo: 'error', texto: e.message }))
  }, [cargar])

  const actualJson = useMemo(() => (datos ? JSON.stringify(datos) : ''), [datos])
  const sucio = datos && actualJson !== guardadoJson

  // Copia local de lo que no se ha guardado, por si se cierra la pestaña sin querer.
  useEffect(() => {
    if (!sucio) return
    const id = setTimeout(() => {
      try {
        localStorage.setItem(BORRADOR, JSON.stringify({ version, datos }))
      } catch {
        /* sin almacenamiento */
      }
    }, 800)
    return () => clearTimeout(id)
  }, [actualJson, sucio, version, datos])

  useEffect(() => {
    const avisar = (e) => {
      if (sucio) e.preventDefault()
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sucio])

  const ponerRaiz = useCallback((cambios) => setDatos((d) => Object.entries(cambios).reduce((o, [k, v]) => poner(o, k, v), d)), [])

  const guardar = async () => {
    setGuardando(true)
    setAviso(null)
    try {
      const listo = completar(datos)
      const d = await api('/api/contenido', { method: 'PUT', body: JSON.stringify({ contenido: listo, version }) })
      setDatos(listo)
      setGuardadoJson(JSON.stringify(listo))
      setVersion(d.version)
      try {
        localStorage.removeItem(BORRADOR)
      } catch {
        /* sin almacenamiento */
      }
      setAviso({ tipo: 'ok', texto: '¡Listo! Los cambios ya están en la página.' })
    } catch (e) {
      if (e.estado === 401) {
        setAviso({ tipo: 'error', texto: 'Tu sesión terminó. Tus cambios siguen aquí: inicia sesión en otra pestaña y vuelve a guardar.' })
      } else setAviso({ tipo: 'error', texto: e.message })
    } finally {
      setGuardando(false)
    }
  }

  const salir = async () => {
    if (sucio && !window.confirm('Tienes cambios sin guardar. ¿Salir de todas formas?')) return
    await api('/api/sesion', { method: 'DELETE' }).catch(() => {})
    alSalir()
  }

  if (!datos) return aviso ? <p className="a-centro a-error">{aviso.texto}</p> : <p className="a-centro">Cargando contenido…</p>

  const seccion = secciones.find((s) => s.id === vista)

  return (
    <div className="a-marco">
      <header className="a-top">
        <button className="a-menu" onClick={() => setMenu(!menu)} aria-label="Secciones" aria-expanded={menu}>
          <Icon name={menu ? 'x' : 'menu'} />
        </button>
        <span className="a-marca">
          <img src={datos.clinica.logoIcono} alt="" width="32" height="32" /> Panel
        </span>
        <a className="a-ver" href="/" target="_blank" rel="noopener">
          Ver página ↗
        </a>
        <span className={`a-estado ${sucio ? 'sucio' : ''}`}>{sucio ? 'Cambios sin guardar' : 'Todo guardado'}</span>
        <button className="a-btn a-guardar" onClick={guardar} disabled={!sucio || guardando}>
          {guardando ? 'Guardando…' : 'Guardar y publicar'}
        </button>
      </header>

      <nav className={`a-lado ${menu ? 'on' : ''}`} aria-label="Secciones del panel">
        {secciones.map((s) => (
          <button
            key={s.id}
            className={vista === s.id ? 'on' : ''}
            onClick={() => {
              setVista(s.id)
              setMenu(false)
              window.scrollTo(0, 0)
            }}
          >
            <Icon name={s.icono} size={20} /> {s.titulo}
          </button>
        ))}
        <hr />
        {extras.map((s) => (
          <button
            key={s.id}
            className={vista === s.id ? 'on' : ''}
            onClick={() => {
              setVista(s.id)
              setMenu(false)
              window.scrollTo(0, 0)
            }}
          >
            <Icon name={s.icono} size={20} /> {s.titulo}
          </button>
        ))}
      </nav>

      <main className="a-main">
        {borrador && (
          <div className="a-aviso">
            Tienes cambios sin guardar de la última vez.
            <button
              className="a-btn"
              onClick={() => {
                setDatos(borrador.datos)
                setBorrador(null)
              }}
            >
              Recuperarlos
            </button>
            <button
              className="a-btn a-btn-suave"
              onClick={() => {
                localStorage.removeItem(BORRADOR)
                setBorrador(null)
              }}
            >
              Descartar
            </button>
          </div>
        )}
        {aviso && (
          <div className={`a-aviso a-aviso-${aviso.tipo}`} role="status">
            {aviso.texto}
            <button className="a-cerrar" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
              ✕
            </button>
          </div>
        )}

        {seccion && (
          <>
            <h1>{seccion.titulo}</h1>
            {seccion.descripcion && <p className="a-desc">{seccion.descripcion}</p>}
            <div className="a-form">
              {seccion.campos.map((c, i) => (
                <Campo
                  key={c.k || `${c.tipo}-${i}`}
                  def={c}
                  valor={c.k ? leer(datos, c.k) : undefined}
                  cambiar={(v) => ponerRaiz({ [c.k]: v })}
                  ponerRaiz={ponerRaiz}
                  raiz={datos}
                />
              ))}
            </div>
          </>
        )}
        {vista === 'reclamos' && <Reclamos />}
        {vista === 'historial' && (
          <Historial
            alRestaurar={async () => {
              await cargar()
              setAviso({ tipo: 'ok', texto: 'Versión restaurada y publicada.' })
            }}
            sucio={sucio}
          />
        )}
        {vista === 'cuenta' && <Cuenta email={email} alSalir={salir} />}
      </main>
    </div>
  )
}

// 15 días hábiles (lunes a viernes) desde la fecha del reclamo.
function plazo(iso) {
  const d = new Date(iso)
  let n = 0
  while (n < 15) {
    d.setDate(d.getDate() + 1)
    if (d.getDay() !== 0 && d.getDay() !== 6) n++
  }
  return d
}

function Reclamos() {
  const [lista, setLista] = useState(null)
  const [abierto, setAbierto] = useState(null)
  const [error, setError] = useState('')

  const cargar = () =>
    api('/api/reclamos')
      .then((d) => setLista(d.reclamos))
      .catch((e) => setError(e.message))
  useEffect(() => {
    cargar()
  }, [])

  const responder = async (r, estado, respuesta) => {
    try {
      await api(`/api/reclamos/${r.id}`, { method: 'PUT', body: JSON.stringify({ estado, respuesta }) })
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <h1>Libro de Reclamaciones</h1>
      <p className="a-desc">
        Los reclamos y quejas que llegan desde la página. Por ley debes responder en un máximo de 15 días hábiles, al correo del cliente.
      </p>
      {error && <p className="a-error">{error}</p>}
      {!lista && !error && <p>Cargando…</p>}
      {lista?.length === 0 && <p className="a-vacio">Todavía no hay reclamos. ¡Bien!</p>}
      <div className="a-col">
        {lista?.map((r) => {
          const limite = plazo(r.creado)
          const vencido = r.estado !== 'atendido' && limite < new Date()
          return (
            <div key={r.id} className={`a-item ${abierto === r.id ? 'on' : ''}`}>
              <div className="a-item-cab">
                <button className="a-item-tit" onClick={() => setAbierto(abierto === r.id ? null : r.id)}>
                  <span className={`a-pill ${r.estado === 'atendido' ? 'ok' : vencido ? 'mal' : ''}`}>
                    {r.estado === 'atendido' ? 'Atendido' : vencido ? 'Vencido' : 'Pendiente'}
                  </span>
                  <span>
                    {r.codigo} · {r.datos.nombre}
                  </span>
                </button>
                <small>{new Date(r.creado).toLocaleDateString('es-PE')}</small>
              </div>
              {abierto === r.id && <DetalleReclamo r={r} limite={limite} responder={responder} />}
            </div>
          )
        })}
      </div>
    </>
  )
}

function DetalleReclamo({ r, limite, responder }) {
  const [texto, setTexto] = useState(r.respuesta || '')
  const d = r.datos
  return (
    <div className="a-item-cuerpo a-reclamo">
      <dl>
        <dt>Tipo</dt>
        <dd>{d.tipo}</dd>
        <dt>Cliente</dt>
        <dd>
          {d.nombre} · {d.documentoTipo} {d.documento}
          {d.menor && ` · Menor de edad (apoderado: ${d.apoderado})`}
        </dd>
        <dt>Contacto</dt>
        <dd>
          <a href={`mailto:${d.email}?subject=${encodeURIComponent(`Respuesta a su ${d.tipo.toLowerCase()} ${r.codigo}`)}`}>{d.email}</a> ·{' '}
          {d.telefono}
        </dd>
        <dt>Domicilio</dt>
        <dd>{d.domicilio}</dd>
        <dt>{d.bienTipo}</dt>
        <dd>
          {d.bien}
          {d.monto && ` · Monto: ${d.monto}`}
        </dd>
        <dt>Detalle</dt>
        <dd>{d.detalle}</dd>
        <dt>Pedido</dt>
        <dd>{d.pedido}</dd>
        <dt>Responder antes del</dt>
        <dd>{limite.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</dd>
      </dl>
      <label className="a-campo">
        <span className="a-label">Respuesta / acciones tomadas</span>
        <textarea rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <small className="a-ayuda">Envía también esta respuesta al correo del cliente (clic en su correo).</small>
      </label>
      <div className="a-fila">
        <button className="a-btn" onClick={() => responder(r, 'atendido', texto)}>
          Guardar y marcar atendido
        </button>
        {r.estado === 'atendido' && (
          <button className="a-btn a-btn-suave" onClick={() => responder(r, 'pendiente', texto)}>
            Volver a pendiente
          </button>
        )}
      </div>
    </div>
  )
}

function Historial({ alRestaurar, sucio }) {
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api('/api/historial')
      .then((d) => setLista(d.versiones))
      .catch((e) => setError(e.message))
  }, [])
  const restaurar = async (v) => {
    const extra = sucio ? '\n\nOjo: perderás los cambios que aún no guardaste.' : ''
    if (!window.confirm(`¿Volver a la versión del ${new Date(v.creado).toLocaleString('es-PE')}? Se publicará de inmediato.${extra}`)) return
    try {
      await api('/api/historial', { method: 'POST', body: JSON.stringify({ id: v.id }) })
      await alRestaurar()
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <>
      <h1>Historial</h1>
      <p className="a-desc">Cada vez que guardas se crea una copia. Si algo salió mal, vuelve a una versión anterior.</p>
      {error && <p className="a-error">{error}</p>}
      {lista?.length === 0 && <p className="a-vacio">Aún no has guardado cambios.</p>}
      <ul className="a-historial">
        {lista?.map((v, i) => (
          <li key={v.id}>
            <span>
              <b>Versión {v.version}</b>
              {i === 0 && <span className="a-pill ok">Publicada</span>}
              <small>
                {new Date(v.creado).toLocaleString('es-PE')} · {v.autor}
              </small>
            </span>
            {i > 0 && (
              <button className="a-btn a-btn-suave" onClick={() => restaurar(v)}>
                Restaurar
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

function Cuenta({ email, alSalir }) {
  const [f, setF] = useState({ actual: '', nueva: '', nueva2: '' })
  const [msg, setMsg] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const cambiar = async (e) => {
    e.preventDefault()
    if (f.nueva !== f.nueva2) return setMsg({ tipo: 'error', texto: 'Las contraseñas nuevas no coinciden.' })
    try {
      await api('/api/clave', { method: 'POST', body: JSON.stringify({ actual: f.actual, nueva: f.nueva }) })
      setF({ actual: '', nueva: '', nueva2: '' })
      setMsg({ tipo: 'ok', texto: 'Contraseña cambiada.' })
    } catch (er) {
      setMsg({ tipo: 'error', texto: er.message })
    }
  }
  return (
    <>
      <h1>Mi cuenta</h1>
      <p className="a-desc">Entraste como {email}.</p>
      <form className="a-form a-form-chico" onSubmit={cambiar}>
        <h3 className="a-sep">Cambiar contraseña</h3>
        <label className="a-campo">
          <span className="a-label">Contraseña actual</span>
          <input type="password" value={f.actual} onChange={set('actual')} autoComplete="current-password" required />
        </label>
        <label className="a-campo">
          <span className="a-label">Contraseña nueva</span>
          <input type="password" value={f.nueva} onChange={set('nueva')} autoComplete="new-password" required />
        </label>
        <label className="a-campo">
          <span className="a-label">Repite la contraseña nueva</span>
          <input type="password" value={f.nueva2} onChange={set('nueva2')} autoComplete="new-password" required />
          <small className="a-ayuda">Mínimo 10 caracteres, con letras y números.</small>
        </label>
        {msg && <p className={msg.tipo === 'ok' ? 'a-ok' : 'a-error'}>{msg.texto}</p>}
        <button className="a-btn">Cambiar contraseña</button>
      </form>
      <button className="a-btn a-btn-suave a-salir" onClick={alSalir}>
        Cerrar sesión
      </button>
    </>
  )
}

import Icon from './Icon'

const PASOS = [
  { key: 'procesando', label: 'Procesando el pago' },
  { key: 'confirmado', label: 'Pago confirmado' },
  { key: 'completado', label: 'Pago realizado correctamente' },
]

export default function PagoModal({ pagoPaso }) {
  if (!pagoPaso) return null
  const pasoIdx = pagoPaso === 'procesando' ? 0 : pagoPaso === 'confirmado' ? 1 : 2
  return (
    <div className="pago-modal-velo" role="dialog" aria-modal="true" aria-labelledby="pago-modal-titulo">
      <div className="pago-modal">
        <div className={`pago-modal-icono ${pagoPaso === 'completado' ? 'ok' : ''}`} aria-hidden="true">
          {pagoPaso === 'completado' ? <Icon name="check" size={30} /> : <span className="pago-spinner" />}
        </div>
        <h2 id="pago-modal-titulo">
          {pagoPaso === 'procesando'
            ? 'Procesando el pago...'
            : pagoPaso === 'confirmado'
              ? 'Pago confirmado'
              : 'Pago realizado correctamente'}
        </h2>
        <ol className="pago-pasos">
          {PASOS.map((paso, idx) => {
            const estado = idx < pasoIdx || pagoPaso === 'completado' ? 'ok' : idx === pasoIdx ? 'on' : ''
            return (
              <li key={paso.key} className={estado}>
                <span className="pago-paso-dot">
                  {estado === 'ok' ? <Icon name="check" size={14} /> : idx + 1}
                </span>
                <span>{paso.label}</span>
              </li>
            )
          })}
        </ol>
        <p className="pago-modal-aviso">
          No recargues ni actualices la página. Estamos procesando tu pago de forma segura.
        </p>
      </div>
    </div>
  )
}

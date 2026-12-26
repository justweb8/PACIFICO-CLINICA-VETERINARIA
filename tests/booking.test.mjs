import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveBookingPricing } from '../src/lib/bookingPricing.js'
import {
  formatoMinutero,
  soloAlfanum,
  soloCorreo,
  soloLetras,
  soloNumeros,
  soloRazonSocial,
} from '../src/lib/checkoutValidators.js'
import { docTypeButtonLabel, docTypeTitle } from '../src/lib/comprobantePdf.js'

test('resolveBookingPricing calcula adelanto, saldo restante en clínica y modos de pago', () => {
  const consulta = {
    price: 50,
    duration: 20,
    web_payment_mode: 'deposit',
    web_deposit_amount: 20,
    price_by: [],
    prices: [],
  }
  assert.deepEqual(resolveBookingPricing(consulta, '1', 'mediano', 'corto'), {
    servicePrice: 50,
    payNow: 20,
    balanceDue: 30,
    duration: 20,
    payMode: 'deposit',
  })

  const banoFull = {
    price: 45,
    duration: 60,
    web_payment_mode: 'full',
    web_deposit_amount: 0,
    price_by: [],
    prices: [],
  }
  assert.deepEqual(resolveBookingPricing(banoFull, '1', 'mediano', 'corto'), {
    servicePrice: 45,
    payNow: 45,
    balanceDue: 0,
    duration: 60,
    payMode: 'full',
  })

  const gratis = {
    price: 35,
    duration: 30,
    web_payment_mode: 'none',
    web_deposit_amount: 20,
    price_by: [],
    prices: [],
  }
  assert.deepEqual(resolveBookingPricing(gratis, '2', 'mediano', 'corto'), {
    servicePrice: 35,
    payNow: 0,
    balanceDue: 35,
    duration: 30,
    payMode: 'none',
  })

  // Tope: si el adelanto configurado excede el precio del servicio, cobra solo hasta el precio
  assert.deepEqual(
    resolveBookingPricing({ ...consulta, price: 15, web_deposit_amount: 20 }, '1', 'mediano', 'corto'),
    {
      servicePrice: 15,
      payNow: 15,
      balanceDue: 0,
      duration: 20,
      payMode: 'deposit',
    },
  )
})

test('resolveBookingPricing toma tarifas diferenciadas por especie, tamaño y pelo', () => {
  const banoVar = {
    price: 40,
    duration: 45,
    web_payment_mode: 'deposit',
    web_deposit_amount: 20,
    price_by: ['species', 'size', 'coat'],
    prices: [
      { species_group: 'dog', size: 'grande', coat: 'largo', price: 85, duration: 90 },
      { species_group: 'cat', size: 'mediano', coat: 'corto', price: 55, duration: 45 },
    ],
  }

  assert.deepEqual(resolveBookingPricing(banoVar, '1', 'grande', 'largo'), {
    servicePrice: 85,
    payNow: 20,
    balanceDue: 65,
    duration: 90,
    payMode: 'deposit',
  })

  assert.deepEqual(resolveBookingPricing(banoVar, '2', 'mediano', 'corto'), {
    servicePrice: 55,
    payNow: 20,
    balanceDue: 35,
    duration: 45,
    payMode: 'deposit',
  })
})

test('validadores de entrada y minutero de 10 minutos filtran correctamente', () => {
  assert.equal(soloLetras('Carlos 123 Mendoza!'), 'Carlos  Mendoza')
  assert.equal(soloNumeros('942-111-222abc', 9), '942111222')
  assert.equal(soloCorreo('carlos.qa+1@correo.com '), 'carlos.qa+1@correo.com')
  assert.equal(soloRazonSocial('CLINICA S.A.C. 2026'), 'CLINICA S.A.C. 2026')
  assert.equal(soloAlfanum('Jr. Marañón 320 <script>'), 'Jr. Marañón 320 script')
  assert.equal(formatoMinutero(600), '10:00')
  assert.equal(formatoMinutero(65), '01:05')
  assert.equal(formatoMinutero(-3), '00:00')
})

test('comprobantePdf devuelve títulos y etiquetas correctas para Boleta, Factura y Nota', () => {
  assert.equal(docTypeTitle('01'), 'FACTURA ELECTRÓNICA')
  assert.equal(docTypeTitle('03'), 'BOLETA DE VENTA ELECTRÓNICA')
  assert.equal(docTypeTitle('00'), 'NOTA DE VENTA')
  assert.equal(docTypeButtonLabel('01'), 'Descargar Factura (PDF)')
  assert.equal(docTypeButtonLabel('03'), 'Descargar Boleta (PDF)')
  assert.equal(docTypeButtonLabel('00'), 'Descargar Comprobante (PDF)')
})

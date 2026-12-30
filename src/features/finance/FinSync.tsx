import { useFinSync, useInvoiceSync } from './useFinance'

/** Os próximos vencimentos nascem ao abrir o app, em qualquer página: o Calendário e os avisos já contam com eles (31/12). */
export default function FinSync() {
  useFinSync()
  useInvoiceSync()
  return null
}

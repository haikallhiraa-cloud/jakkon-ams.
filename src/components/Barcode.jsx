import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'
export default function Barcode({ value, height = 50 }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) try { JsBarcode(ref.current, value, { format: 'CODE128', width: 2, height, displayValue: true, fontSize: 14, margin: 4 }) } catch { /* nilai tidak valid */ }
  }, [value, height])
  return <svg ref={ref} className="max-w-full" />
}

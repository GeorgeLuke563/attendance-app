"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

/** A Code 128 barcode, which standard USB/Bluetooth scanners read out of the box. */
export function Barcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    try {
      JsBarcode(ref.current, value, { format: "CODE128", height: 50, width: 2, fontSize: 14, margin: 6 });
    } catch {
      // Leave the barcode blank if the value can't be encoded.
    }
  }, [value]);
  return <svg ref={ref} className="mx-auto mt-2 max-w-full" />;
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn">
      Print
    </button>
  );
}

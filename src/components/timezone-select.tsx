"use client";

import { useEffect, useRef } from "react";

/** Time zone picker; when no value is saved yet it defaults to the browser's zone. */
export function TimeZoneSelect({ zones, value }: { zones: string[]; value?: string }) {
  const ref = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (value || !ref.current) return;
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zones.includes(browserZone)) ref.current.value = browserZone;
  }, [value, zones]);

  return (
    <select ref={ref} name="timeZone" defaultValue={value ?? "UTC"} className="input">
      {zones.map((z) => (
        <option key={z} value={z}>
          {z.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}

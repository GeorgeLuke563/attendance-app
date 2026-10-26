"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { checkInAction } from "@/app/actions/kiosk";
import type { CheckInResult } from "@/lib/attendance";

const RESULT_MS = 3500;
// Barcode scanners "type" a whole code in a few milliseconds per character;
// people take far longer. Anything slower than this between keys is typing.
const SCAN_MAX_GAP_MS = 50;

/** Short beep: high for success, low for an error. */
function beep(ok: boolean) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    osc.onended = () => ctx.close();
  } catch {
    // Audio is optional.
  }
}

export function KioskClient({ schoolName }: { schoolName: string }) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [now, setNow] = useState<Date | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Timing of physical key presses, and whether the on-screen keypad was used,
  // for the code currently being entered.
  const keyTimes = useRef<number[]>([]);
  const usedKeypad = useRef(false);

  // Live clock.
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Keep the input focused so a barcode scanner (which types like a keyboard
  // and presses Enter) always lands in it.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.activeElement !== inputRef.current) inputRef.current?.focus();
    }, 500);
    return () => clearInterval(t);
  }, []);

  // Clear the result card after a few seconds.
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), RESULT_MS);
    return () => clearTimeout(t);
  }, [result]);

  // Stop taps on the keypad or result screen from taking focus off the input,
  // so a scan straight after a tap is never lost.
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  function resetEntry() {
    keyTimes.current = [];
    usedKeypad.current = false;
  }

  function entrySource(): "scan" | "typed" {
    const t = keyTimes.current;
    if (usedKeypad.current || t.length < 3) return "typed";
    const maxGap = Math.max(...t.slice(1).map((v, i) => v - t[i]));
    return maxGap <= SCAN_MAX_GAP_MS ? "scan" : "typed";
  }

  function submit(value: string) {
    const trimmed = value.trim();
    if (!trimmed || pending) return;
    const source = entrySource();
    setCode("");
    resetEntry();
    startTransition(async () => {
      let res: CheckInResult;
      try {
        res = await checkInAction(trimmed, source);
      } catch {
        res = { ok: false, error: "Something went wrong. Please try again." };
      }
      setResult(res);
      beep(res.ok);
    });
  }

  function press(key: string) {
    if (key !== "enter") usedKeypad.current = true;
    if (key === "clear") {
      setCode("");
      resetEntry();
    } else if (key === "back") setCode((c) => c.slice(0, -1));
    else if (key === "enter") submit(code);
    else setCode((c) => (c + key).slice(0, 32));
    inputRef.current?.focus();
  }

  const tone = !result
    ? ""
    : !result.ok
      ? "bg-red-600"
      : result.already
        ? "bg-sky-600"
        : result.status === "late"
          ? "bg-amber-500"
          : "bg-green-600";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-700 to-brand-500 px-4 py-10 text-white select-none">
      <div className="absolute top-4 right-4 flex gap-2">
        <Link href="/kiosk/exit" className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/20">
          Exit kiosk
        </Link>
      </div>

      <div className="mb-8 text-center">
        <p className="text-lg font-medium text-white/80">{schoolName}</p>
        <p className="mt-2 text-6xl font-semibold tabular-nums sm:text-7xl" suppressHydrationWarning>
          {now ? now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : " "}
        </p>
        <p className="mt-1 text-white/80" suppressHydrationWarning>
          {now ? now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : " "}
        </p>
      </div>

      <div className="w-full max-w-md rounded-2xl bg-white p-6 text-gray-900 shadow-2xl">
        <h1 className="text-center text-xl font-semibold">Scan your ID card or enter your PIN</h1>
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit(code);
          }}
        >
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (!e.target.value) resetEntry();
            }}
            onKeyDown={(e) => {
              if (e.key.length === 1) keyTimes.current.push(e.timeStamp);
              else if (e.key === "Backspace") usedKeypad.current = true;
            }}
            autoFocus
            // Hide the on-screen keyboard; the keypad and scanner provide input.
            inputMode="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Student ID or PIN"
            className="w-full rounded-xl border-2 border-gray-200 px-4 py-4 text-center text-3xl tracking-[0.3em] outline-none focus:border-brand-500"
            style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
            placeholder="••••"
          />
        </form>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"].map((k) => (
            <button
              key={k}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => press(k)}
              className="rounded-xl bg-gray-100 py-4 text-2xl font-medium text-gray-800 active:bg-gray-200"
            >
              {k === "clear" ? "C" : k === "back" ? "⌫" : k}
            </button>
          ))}
        </div>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => press("enter")}
          disabled={pending || !code}
          className="mt-3 w-full rounded-xl bg-brand-600 py-4 text-xl font-semibold text-white disabled:opacity-50"
        >
          {pending ? "Checking in…" : "Check in"}
        </button>
      </div>

      {result && (
        <div
          role="status"
          onMouseDown={keepFocus}
          onClick={() => setResult(null)}
          className={`fixed inset-0 z-10 flex flex-col items-center justify-center px-6 text-center ${tone}`}
        >
          <div className="text-8xl">{result.ok ? "✓" : "✕"}</div>
          {result.ok ? (
            <>
              <p className="mt-4 text-4xl font-semibold sm:text-5xl">
                {result.already ? "Already checked in" : `Welcome, ${result.name.split(" ")[0]}!`}
              </p>
              <p className="mt-3 text-2xl text-white/90">{result.name}</p>
              <p className="mt-2 text-xl text-white/90">
                {result.already ? `Checked in at ${result.time}` : result.status === "late" ? `Late — ${result.time}` : `On time — ${result.time}`}
              </p>
            </>
          ) : (
            <p className="mt-4 max-w-xl text-3xl font-semibold">{result.error}</p>
          )}
        </div>
      )}
    </main>
  );
}

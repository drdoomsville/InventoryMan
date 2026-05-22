"use client";

import { useState } from "react";

const PIN_LENGTH = 6;
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PinKeypad({ name = "pin" }: { name?: string }) {
  const [pin, setPin] = useState("");

  const append = (d: string) => {
    if (pin.length >= PIN_LENGTH) return;
    setPin(pin + d);
  };
  const backspace = () => setPin(pin.slice(0, -1));
  const clear = () => setPin("");

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={pin} />
      <div
        className="flex justify-center gap-2"
        aria-label={`PIN entered: ${pin.length} of ${PIN_LENGTH} digits`}
      >
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <div
            key={i}
            className="w-8 h-8 border-2 rounded-full flex items-center justify-center text-xl"
          >
            {pin.length > i ? "•" : ""}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {DIGITS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => append(d)}
            className="min-h-14 text-2xl border rounded font-medium active:bg-gray-200"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={clear}
          className="min-h-14 text-sm border rounded text-gray-600 active:bg-gray-200"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => append("0")}
          className="min-h-14 text-2xl border rounded font-medium active:bg-gray-200"
        >
          0
        </button>
        <button
          type="button"
          onClick={backspace}
          className="min-h-14 text-sm border rounded text-gray-600 active:bg-gray-200"
          aria-label="Delete last digit"
        >
          ⌫
        </button>
      </div>
    </div>
  );
}

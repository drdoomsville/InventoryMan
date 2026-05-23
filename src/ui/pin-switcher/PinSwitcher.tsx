"use client";

import { useEffect, useRef, useState } from "react";
import { PinKeypad } from "@/ui/pin-keypad/PinKeypad";
import { submitPin } from "@/app/(auth)/pin/actions";

export function PinSwitcher({ name, role }: { name: string; role: string }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  // Close on Escape when the modal is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 text-sm rounded px-2 py-1 hover:bg-gray-100"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="font-medium text-gray-900">{name}</span>
        <span className="px-2 py-0.5 bg-gray-100 rounded uppercase text-xs">
          {role}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Switch user"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-lg p-4 max-w-xs w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <h2 className="font-medium">Switch user</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="text-gray-500 hover:text-gray-900 text-xl leading-none w-6 h-6 flex items-center justify-center"
              >
                ×
              </button>
            </div>
            <form action={submitPin}>
              <PinKeypad name="pin" />
              <button
                type="submit"
                className="w-full min-h-12 mt-3 bg-blue-600 text-white rounded font-medium"
              >
                Switch
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

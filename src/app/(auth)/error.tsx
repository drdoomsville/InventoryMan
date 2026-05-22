"use client";

import { useEffect } from "react";

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("auth error:", error);
  }, [error]);

  return (
    <div className="max-w-sm mx-auto mt-20 space-y-4 text-center">
      <h1 className="text-xl font-semibold">Sign-in failed</h1>
      <p className="text-red-600">{error.message || "Something went wrong"}</p>
      <button
        type="button"
        onClick={reset}
        className="w-full min-h-12 bg-blue-600 text-white rounded font-medium"
      >
        Try again
      </button>
    </div>
  );
}

import { submitPin } from "./actions";
import { PinKeypad } from "@/ui/pin-keypad/PinKeypad";

export default function PinPage() {
  return (
    <form action={submitPin} className="max-w-xs mx-auto mt-12 space-y-4">
      <h1 className="text-xl font-semibold text-center">Enter your PIN</h1>
      <PinKeypad name="pin" />
      <button
        type="submit"
        className="w-full min-h-14 bg-blue-600 text-white rounded text-lg font-medium"
      >
        Sign in
      </button>
    </form>
  );
}

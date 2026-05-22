import { login } from "./actions";

export default function LoginPage() {
  return (
    <form action={login} className="max-w-sm mx-auto mt-20 space-y-3">
      <h1 className="text-2xl font-semibold">Owner Login</h1>
      <input
        name="email"
        type="email"
        required
        autoComplete="email"
        className="w-full p-3 border rounded"
        placeholder="email"
      />
      <input
        name="password"
        type="password"
        required
        autoComplete="current-password"
        className="w-full p-3 border rounded"
        placeholder="password"
      />
      <button className="w-full p-3 bg-blue-600 text-white rounded">Sign in</button>
    </form>
  );
}

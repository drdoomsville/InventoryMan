export function DateRangePicker({ from, to }: { from: string; to: string }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-2 mb-4">
      <label className="text-sm">
        <span className="block text-gray-700">From</span>
        <input
          type="date"
          name="from"
          defaultValue={from}
          className="p-2 border rounded"
        />
      </label>
      <label className="text-sm">
        <span className="block text-gray-700">To</span>
        <input
          type="date"
          name="to"
          defaultValue={to}
          className="p-2 border rounded"
        />
      </label>
      <button
        type="submit"
        className="px-3 py-2 bg-gray-800 text-white rounded text-sm"
      >
        Apply
      </button>
    </form>
  );
}

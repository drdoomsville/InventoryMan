export function detectCycle(graph: Map<string, string[]>, start: string): string[] | null {
  const path: string[] = [];
  const onPath = new Set<string>();
  function dfs(node: string): string[] | null {
    if (onPath.has(node)) return [...path, node];
    path.push(node); onPath.add(node);
    for (const child of graph.get(node) ?? []) {
      const c = dfs(child);
      if (c) return c;
    }
    path.pop(); onPath.delete(node);
    return null;
  }
  return dfs(start);
}

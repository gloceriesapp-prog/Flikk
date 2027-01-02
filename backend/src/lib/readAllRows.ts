// Supabase returns at most 1,000 rows a request. Lists that must be complete
// (6,000 products and growing) are read a page at a time. The query needs a
// stable order.

export const ROWS_PER_READ = 1000;

export async function readAllRows<T, E = unknown>(
  read: (from: number, to: number) => PromiseLike<{ data: unknown; error: E | null }>,
): Promise<{ data: T[]; error: E | null }> {
  const data: T[] = [];
  for (let from = 0; ; from += ROWS_PER_READ) {
    const page = await read(from, from + ROWS_PER_READ - 1);
    if (page.error) return { data: [], error: page.error };
    const rows = (page.data ?? []) as T[];
    data.push(...rows);
    if (rows.length < ROWS_PER_READ) return { data, error: null };
  }
}

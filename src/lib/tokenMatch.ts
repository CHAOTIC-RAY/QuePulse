// These providers show the current token, but not a reliable contiguous sequence.
const exactSources = new Set(['caretrust', 'aaah', 'krh', 'noonu']);
export const isExactCallSource = (source?: string | null) => exactSources.has(source ?? '');

export function isExactTokenMatch(target: string, current: string): boolean {
  const normalize = (value: string) => value.trim().toUpperCase();
  return /\d/.test(current) && normalize(target) === normalize(current);
}

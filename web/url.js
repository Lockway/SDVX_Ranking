export function readState(search) {
  const params = new URLSearchParams(search), raw = params.get('page') ?? '';
  return {query: (params.get('q') ?? '').trim().toUpperCase(), page: /^\d+$/.test(raw) && +raw >= 1 ? +raw - 1 : 0};
}
export function writeState({query, page}) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (page > 0) params.set('page', page + 1);
  const text = params.toString();
  return text ? `?${text}` : '';
}

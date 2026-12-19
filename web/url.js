// The view kept in the address bar: a search or a tier filter, and the page within it.
export function readState(search) {
  const params = new URLSearchParams(search),
    raw = params.get('page') ?? '';
  return {
    query: (params.get('q') ?? '').trim().toUpperCase(),
    tier: (params.get('tier') ?? '').trim().toLowerCase(),
    page: /^\d+$/.test(raw) && +raw >= 1 ? +raw - 1 : 0,
  };
}
export function writeState({query, tier, page}) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  else if (tier) params.set('tier', tier);
  if (page > 0) params.set('page', page + 1);
  const text = params.toString();
  return text ? `?${text}` : '';
}

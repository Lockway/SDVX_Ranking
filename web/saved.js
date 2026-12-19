// The players a visitor pinned: themself and a few rivals. Kept in this browser only; nothing is sent anywhere.

export const MAX_RIVALS = 5;
const ID = /^SV-\d{4}-\d{4}$/;
const KEY = 'players';

// Reads what was stored, keeping only what is still valid. A player is you or a rival, never both.
export function parseSaved(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  const valid = id => typeof id === 'string' && ID.test(id);
  const me = valid(data?.me) ? data.me : null;
  const rivals = Array.isArray(data?.rivals) ? [...new Set(data.rivals)].filter(id => valid(id) && id !== me) : [];
  return {me, rivals: rivals.slice(0, MAX_RIVALS)};
}

export function toggleMe({me, rivals}, id) {
  return {me: me === id ? null : id, rivals: rivals.filter(r => r !== id)};
}

export function toggleRival({me, rivals}, id) {
  if (rivals.includes(id)) return {me, rivals: rivals.filter(r => r !== id)};
  if (rivals.length >= MAX_RIVALS) return {me, rivals};
  return {me: me === id ? null : me, rivals: [...rivals, id]};
}

export function loadSaved() {
  try { return parseSaved(localStorage.getItem(KEY)); } catch { return parseSaved(null); }
}

export function storeSaved(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: the pins last for this visit */ }
}

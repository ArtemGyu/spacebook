export const DRAFT_KEY = 'spacebook:draft:v1';
const version = 1;
const historyLimit = 5;

const emptyState = () => ({data: null, past: [], future: []});
let storedValue;
let edit;

function normalizeDraft(data) {
  if (!Number.isSafeInteger(data?.spaceId) || data.spaceId < 1) return null;
  return {
    spaceId: data.spaceId,
    date: typeof data.date === 'string' ? data.date : '',
    startHour: Number.isFinite(data.startHour) ? data.startHour : null,
    hours: Number.isFinite(data.hours) ? data.hours : null,
    people: Number.isFinite(data.people) ? data.people : null,
    serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds.filter(id => typeof id === 'string') : [],
  };
}

function normalizeHistory(value, limit) {
  if (!Array.isArray(value) || limit === 0) return [];
  return value.slice(-limit).map(normalizeDraft).filter(Boolean);
}

function load() {
  try {
    storedValue = localStorage.getItem(DRAFT_KEY);
    const saved = JSON.parse(storedValue);
    const data = normalizeDraft(saved?.data);
    if (saved?.version !== version || !data) return emptyState();

    const past = normalizeHistory(saved.past, historyLimit);
    const future = normalizeHistory(saved.future, historyLimit - past.length);
    return {data, past, future};
  } catch {
    return emptyState();
  }
}

let state = load();
export const getDraft = () => state.data;
export const canUndo = () => state.past.length > 0;
export const canRedo = () => state.future.length > 0;

export function persistDraft() {
  try {
    const value = JSON.stringify({version, ...state});
    localStorage.setItem(DRAFT_KEY, value);
    storedValue = value;
  } catch {
    // Keep the draft usable in this tab when storage is disabled.
  }
}

function setState(next) {
  state = next;
  persistDraft();
  return state.data;
}

function sameDraft(a, b) {
  return a.spaceId === b.spaceId && a.date === b.date && a.startHour === b.startHour &&
    a.hours === b.hours && a.people === b.people && a.serviceIds.length === b.serviceIds.length &&
    a.serviceIds.every((id, index) => id === b.serviceIds[index]);
}

function recordChange(next, field) {
  if (sameDraft(next, state.data)) return;

  // Consecutive input events in one field edit share its starting snapshot.
  const start = field && edit?.field === field ? edit.start : state;
  edit = field ? {field, start} : null;
  if (sameDraft(next, start.data)) {
    setState(start);
    return;
  }

  setState({data: next, past: [...start.past, start.data].slice(-historyLimit), future: []});
}

export function finishDraftEdit() {
  edit = null;
}

export function updateDraft(changes, field) {
  recordChange({...state.data, ...changes}, field);
}

export function selectRoom(room, keepParameters = false) {
  const defaults = {date: '', startHour: 9, hours: 1, people: 1, serviceIds: []};
  const values = keepParameters && state.data ? state.data : defaults;
  const selected = {
    ...values,
    spaceId: room.id,
    serviceIds: [...new Set(values.serviceIds.filter(id => room.services.includes(id)))],
  };
  finishDraftEdit();
  if (keepParameters && state.data) recordChange(selected);
  else setState({data: selected, past: [], future: []});
}

export function undoDraft() {
  finishDraftEdit();
  if (!canUndo()) return;
  const {data, past, future} = state;
  return setState({data: past.at(-1), past: past.slice(0, -1), future: [...future, data]});
}

export function redoDraft() {
  finishDraftEdit();
  if (!canRedo()) return;
  const {data, past, future} = state;
  return setState({data: future.at(-1), past: [...past, data], future: future.slice(0, -1)});
}

export function resetDraft(submitted = state.data) {
  if (state.data !== submitted) return;
  state = emptyState();
  finishDraftEdit();
  try {
    // A different tab may have saved a newer draft while this tab was submitting.
    if (localStorage.getItem(DRAFT_KEY) === storedValue) localStorage.removeItem(DRAFT_KEY);
  } catch {
    // The in-memory draft has already been cleared.
  }
}

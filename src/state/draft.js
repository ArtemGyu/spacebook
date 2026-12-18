export const DRAFT_KEY = 'spacebook:draft:v1';
const version = 1;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY));
    const data = saved?.data;
    if (saved?.version !== version || !Number.isSafeInteger(data?.spaceId) || data.spaceId < 1) {
      return null;
    }

    return {
      spaceId: data.spaceId,
      date: typeof data.date === 'string' ? data.date : '',
      startHour: Number.isFinite(data.startHour) ? data.startHour : null,
      hours: Number.isFinite(data.hours) ? data.hours : null,
      people: Number.isFinite(data.people) ? data.people : null,
      serviceIds: Array.isArray(data.serviceIds) ? data.serviceIds.filter(id => typeof id === 'string') : [],
    };
  } catch {
    return null;
  }
}

let draft = load();
export const getDraft = () => draft;

export function saveDraft(next) {
  draft = next;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({version, data: draft}));
  } catch {
    // Keep the draft usable in this tab when storage is disabled.
  }
}

export function updateDraft(changes) {
  saveDraft({...draft, ...changes});
}

export function selectRoom(room, keepParameters = false) {
  const defaults = {date: '', startHour: 9, hours: 1, people: 1, serviceIds: []};
  const values = keepParameters && draft ? draft : defaults;
  saveDraft({
    ...values,
    spaceId: room.id,
    serviceIds: [...new Set(values.serviceIds.filter(id => room.services.includes(id)))],
  });
}

export function resetDraft(submitted = draft) {
  if (draft !== submitted) return;
  draft = null;
  try {
    // A different tab may have saved a newer draft while this tab was submitting.
    const saved = load();
    if (saved && Object.keys(saved).every(key => JSON.stringify(saved[key]) === JSON.stringify(submitted?.[key]))) {
      localStorage.removeItem(DRAFT_KEY);
    }
  } catch {
    // The in-memory draft has already been cleared.
  }
}

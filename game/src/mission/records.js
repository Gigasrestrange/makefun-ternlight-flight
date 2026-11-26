// Best scores per mission, kept in the browser's local storage when it allows.

const KEY = 'ternlight.records.v1';

export function loadRecords() {
  try {
    return JSON.parse(globalThis.localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

/** Keep `total` if it beats the stored best for the mission. Returns true for a new record. */
export function saveRecord(records, missionId, total, medal) {
  const best = records[missionId];
  if (best && best.total >= total) return false;
  records[missionId] = { total, medal };
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    // Private windows may refuse storage; the record then lasts for this visit only.
  }
  return true;
}

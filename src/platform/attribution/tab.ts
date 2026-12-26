import { readFromTab, removeFromTab, saveInTab } from '../consent/session.ts';

// Withdrawal must work even when the script that captures the campaign fails to load.
const storageKey = 'campaign';

export function clearTabCampaign() {
  return removeFromTab(storageKey);
}

export function readTabCampaign() {
  return readFromTab(storageKey);
}

export function saveTabCampaign(touch: { fields: Record<string, string>; expires: number }) {
  return saveInTab(storageKey, touch);
}

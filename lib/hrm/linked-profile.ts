import { useSyncExternalStore } from 'react';

type ProfileId = 'hh' | 'avito';
const changeEvent = 'hrm-profile-link-change';

export function isProfileLinked(id: ProfileId) {
  return localStorage.getItem('hrm.profile.linked.' + id) === '1';
}

export function setProfileLinked(id: ProfileId, linked: boolean) {
  const key = 'hrm.profile.linked.' + id;
  if (linked) localStorage.setItem(key, '1');
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event(changeEvent));
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useLinkedProfiles() {
  const hh = useSyncExternalStore(subscribe, () => isProfileLinked('hh'), () => false);
  const avito = useSyncExternalStore(subscribe, () => isProfileLinked('avito'), () => false);
  return { hh, avito };
}

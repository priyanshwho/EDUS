import { useCallback, useEffect, useRef, useState } from 'react';
import { announcementService, userService, resourceService } from '../services';

import { Activity } from './useActivity';

function useFeed(load, enabled) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const version = ++revision.current;
    try {
      const result = await load();
      if (version === revision.current) {
        setItems(result);
        setFailed(false);
      }
    } catch {
      if (version === revision.current) setFailed(true);
    }
  }, [enabled, load]);

  useEffect(() => {
    if (!enabled) return;
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [enabled, refresh]);

  function update(fn) {
    revision.current++;
    setItems(fn);
  }
  return { items, failed, refresh, update };
}

const loadInbox = async () => (await announcementService.inbox()).announcements;
const loadSaved = async () => (await userService.savedList()).saved.map(row => row.resources);

export function ActivityProvider({ user, children }) {
  const inbox = useFeed(loadInbox, !!user);
  const saved = useFeed(loadSaved, !!user);
  const [pending, setPending] = useState([]);
  const [error, setError] = useState('');
  const unread = inbox.items?.filter(item => !item.is_read).length || 0;

  async function markRead(id) {
    await announcementService.read(id);
    inbox.update(items => items.map(item => item.id === id ? { ...item, is_read: true } : item));
  }

  async function toggle(resource, isSaved) {
    const { id } = resource;
    setError('');
    setPending(ids => [...ids, id]);
    try {
      if (isSaved) await resourceService.unsave(id);
      else await resourceService.save(id);
      saved.update(items => isSaved ? items.filter(r => r.id !== id)
        : [resource, ...items.filter(r => r.id !== id)]);
    } catch (err) {
      if (err.status !== 409) setError('Could not update saved resources. Please try again.');
      saved.refresh();
    } finally {
      setPending(ids => ids.filter(value => value !== id));
    }
  }

  return (
    <Activity.Provider value={{ inbox, saved, unread, markRead, pending, toggle }}>
      {children}
      {error && <button role="alert" onClick={() => setError('')}
        className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] bg-n-7 text-red-300 p-4 rounded-xl">{error} ×</button>}
    </Activity.Provider>
  );
}

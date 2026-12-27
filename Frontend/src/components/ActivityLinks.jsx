import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Bookmark, ChevronRight } from 'lucide-react';
import { useActivity } from '../context/useActivity';

export default function ActivityLinks({ onClose }) {
  const { unread, inbox: { refresh } } = useActivity();
  useEffect(() => { refresh(); }, [refresh]);
  const row = 'flex items-center gap-3 px-5 py-2.5 hover:bg-n-6/50 focus-visible:bg-n-6/50 text-sm text-n-1 transition-colors';
  return (
    <section className="py-2">
      <h2 className="px-5 py-1 text-[10px] uppercase font-semibold tracking-wider text-n-4">My Activity</h2>
      <Link to="/announcements" onClick={onClose} className={row}>
        <Bell size={17} className="text-color-1" /> Announcements
        <span className="ml-auto flex items-center gap-2">
          {unread > 0 && <span aria-label={unread + ' unread'} className="rounded-full bg-color-1/20 text-color-1 px-2 py-0.5 text-xs">{unread}</span>}
          <ChevronRight size={14} className="text-n-4" />
        </span>
      </Link>
      <Link to="/saved" onClick={onClose} className={row}>
        <Bookmark size={17} className="text-amber-300" /> Saved Resources
        <ChevronRight size={14} className="ml-auto text-n-4" />
      </Link>
    </section>
  );
}

export function SaveButton({ resource, label = false }) {
  const { saved, pending, toggle } = useActivity();
  const active = saved.items?.some(item => item.id === resource.id);
  const retry = !saved.items && saved.failed;
  const text = retry ? 'Retry loading saved resources' : active ? 'Remove from saved' : 'Save';
  return (
    <button type="button" title={text} aria-label={text} aria-pressed={!!active}
      disabled={(!saved.items && !retry) || pending.includes(resource.id)}
      onClick={() => retry ? saved.refresh() : toggle(resource, active)}
      className={'flex items-center justify-center gap-2 h-10 shrink-0 rounded-xl border text-sm transition hover:text-amber-300 disabled:opacity-50 ' +
        (label ? 'px-4 ' : 'w-10 ') + (active ? 'bg-amber-400/10 border-amber-400/40 text-amber-300' : 'bg-n-8 border-n-6 text-n-3')}>
      <Bookmark size={16} fill={active ? 'currentColor' : 'none'} />
      {label && text}
    </button>
  );
}

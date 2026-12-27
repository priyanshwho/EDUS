import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Bookmark, ChevronDown, Download, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useActivity } from '../context/useActivity';
import { SaveButton } from '../components/ActivityLinks';
import { announcementService, resourceService } from '../services';
import { formatDate, resourceTypeLabel } from '../utils/format';
import { getStaticResources } from '../utils/staticResources';

const card = 'rounded-2xl bg-n-7 border border-n-6 p-5';
const field = 'w-full rounded-xl bg-n-8 border border-n-6 p-3 focus:border-color-1';

function Composer({ refresh }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = form.get('title').trim();
    const content = form.get('content').trim();
    if (!title || !content) return setError('Enter a title and message.');
    setBusy(true);
    setError('');
    try {
      await announcementService.create({ title, content });
      setOpen(false);
      await refresh();
    } catch {
      setError('Could not publish. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return open ? (
    <form className={card + ' space-y-3'} onSubmit={submit}>
      <input className={field} name="title" aria-label="Title" placeholder="Title" required maxLength={180} />
      <textarea className={field} name="content" aria-label="Message" placeholder="Message" required rows={4} maxLength={10000} />
      <p className="text-sm text-n-3">Visible to everyone</p>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <div className="flex items-center gap-5">
        <button disabled={busy} className="rounded-xl bg-color-1 text-n-8 px-4 py-2 font-semibold">{busy ? 'Publishing…' : 'Publish'}</button>
        <button type="button" disabled={busy} onClick={() => { setOpen(false); setError(''); }}>Cancel</button>
      </div>
    </form>
  ) : (
    <button className="flex items-center gap-2 text-color-1 font-semibold" onClick={() => setOpen(true)}>
      <Plus size={18} /> New announcement
    </button>
  );
}

function Announcement({ item }) {
  const { markRead } = useActivity();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  async function expand() {
    setOpen(!open);
    if (open || item.is_read) return;
    setFailed(false);
    try { await markRead(item.id); } catch { setFailed(true); }
  }
  return (
    <article className={card}>
      <button className="flex w-full items-center gap-3 text-left" aria-expanded={open} onClick={expand}>
        <span className="flex-1 min-w-0 break-words">
          <span className="block text-xs text-n-3 mb-2">
            {!item.is_read && <span className="mr-3 font-semibold text-cyan-300">Unread</span>}
            {item.author || 'EduSphere'} {item.role && <span className="capitalize">· {item.role}</span>} · {formatDate(item.created_at)}
          </span>
          <span className="font-semibold">{item.title}</span>
          {item.subject && <span className="block text-sm mt-1 text-color-1">{item.subject}</span>}
        </span>
        <ChevronDown size={18} className={open ? 'rotate-180' : ''} />
      </button>
      {open && <p className="mt-4 pt-4 border-t border-n-6 text-n-2 whitespace-pre-wrap break-words">{item.content}</p>}
      {failed && <p role="alert" className="text-red-300">Could not mark as read. Reopen to retry.</p>}
    </article>
  );
}

function SavedItem({ item }) {
  const [error, setError] = useState(false);
  async function download() {
    setError(false);
    try {
      const { resource } = await resourceService.getBySlug(item.slug, { download: '1' });
      if (!resource.signedUrl) throw new Error();
      window.location.assign(resource.signedUrl);
    } catch { setError(true); }
  }
  return (
    <article className={card + ' flex items-center gap-3'}>
      <div className="flex-1 min-w-0 break-words">
        <p className="text-xs text-n-3 mb-2">{resourceTypeLabel(item.resource_type)} · {item.subjects?.name_full}</p>
        <Link className="font-semibold hover:text-color-1" to={'/resource/' + encodeURIComponent(item.slug)}>{item.title}</Link>
        <div className="flex flex-wrap gap-4 mt-3 text-sm text-cyan-300">
          <Link to={'/resource/' + encodeURIComponent(item.slug)}>Open</Link>
          {item.aws_s3_key && <button className="flex items-center gap-1" onClick={download}><Download size={14} /> Download</button>}
        </div>
        {error && <p role="alert" className="text-red-300">Download failed. Please try again.</p>}
      </div>
      <SaveButton resource={item} />
    </article>
  );
}

export default function ActivityPage({ saved = false }) {
  const { isAdmin, isProfessor } = useAuth();
  const activity = useActivity();
  const { items, failed, refresh } = saved ? activity.saved : activity.inbox;
  useEffect(() => { refresh(); }, [refresh]);
  const entries = useMemo(() => {
    if (!saved || !items?.some(item => item.isStatic)) return items;
    const catalog = new Map(getStaticResources().map(item => [item.id, item]));
    return items.map(item => item.isStatic ? catalog.get(item.id) : item).filter(Boolean);
  }, [items, saved]);
  const Icon = saved ? Bookmark : Bell;
  return (
    <div className="mx-auto max-w-3xl px-5 pt-10 pb-32 min-h-[70vh] space-y-4 text-n-1">
      <h1 className="flex items-center gap-3 font-bold text-2xl sm:text-3xl mb-7">
        <Icon className={saved ? 'text-amber-300' : 'text-color-1'} /> {saved ? 'Saved Resources' : 'Announcements'}
      </h1>
      {!saved && (isAdmin || isProfessor) && <Composer refresh={refresh} />}
      {failed && <p role="alert">Could not refresh. <button className="text-color-1" onClick={refresh}>Try again</button></p>}
      {!entries && !failed && <p role="status">Loading…</p>}
      {entries?.length === 0 && !failed && <p className={card + ' text-n-3'}>
        {saved ? <>No saved resources yet. <Link className="text-cyan-300" to="/dashboard/student">Browse resources</Link></> : 'No announcements yet.'}
      </p>}
      {entries?.map(item => saved ? <SavedItem key={item.id} item={item} /> : <Announcement key={item.id} item={item} />)}
    </div>
  );
}

// ⌘K / Ctrl+K palette (client/design/Search.dc.html): one box searching jobs,
// companies, notes and contacts via GET /api/search, plus quick navigation.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Command } from 'cmdk';
import {
  BriefcaseBusiness,
  Building2,
  FileText,
  LayoutDashboard,
  NotebookPen,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useSearch } from '@/hooks/api';
import { useDebounced } from '@/hooks/use-utils';
import { Avatar, Spinner } from '@/components/common';
import { StatusDot } from '@/components/status';
import { label } from '@/lib/constants';

const itemClass =
  'flex cursor-pointer items-center gap-3 rounded-full px-3 py-2.5 text-sm outline-none data-[selected=true]:bg-surface';
const groupClass =
  '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-sand-700 [&_[cmdk-group-heading]]:uppercase';

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query.trim(), 200);
  const { data, isFetching } = useSearch(debounced);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  const hasQuery = debounced.length > 0;
  const results = hasQuery ? data : undefined;
  const total = results
    ? results.jobs.length + results.companies.length + results.notes.length + results.contacts.length
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[12%] translate-y-0 gap-0 overflow-hidden rounded-4xl bg-cream p-0 sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Search jobs, companies, notes and contacts</DialogDescription>
        <Command shouldFilter={false} loop className="flex flex-col">
          <div className="flex items-center gap-3 border-b border-border px-5">
            <Search className="size-5 text-sand-700" strokeWidth={2.75} />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search jobs, companies, notes, contacts…"
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-sand-600"
            />
            {isFetching && <Spinner className="text-sand-700" />}
            <kbd className="hidden rounded-md bg-surface px-2 py-0.5 text-[11px] font-bold sm:inline">esc</kbd>
          </div>
          <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto p-2">
            {hasQuery && !isFetching && total === 0 && (
              <Command.Empty className="px-4 py-10 text-center text-sm text-sand-700">
                No matches for “{debounced}”.
              </Command.Empty>
            )}

            {!hasQuery && (
              <Command.Group heading="Go to" className={groupClass}>
                <Command.Item className={itemClass} onSelect={() => go('/jobs/new')}>
                  <Plus className="size-4" strokeWidth={2.75} /> Add a job
                </Command.Item>
                <Command.Item className={itemClass} onSelect={() => go('/')}>
                  <LayoutDashboard className="size-4" strokeWidth={2.75} /> Dashboard
                </Command.Item>
                <Command.Item className={itemClass} onSelect={() => go('/jobs')}>
                  <BriefcaseBusiness className="size-4" strokeWidth={2.75} /> All jobs
                </Command.Item>
                <Command.Item className={itemClass} onSelect={() => go('/companies')}>
                  <Building2 className="size-4" strokeWidth={2.75} /> Companies
                </Command.Item>
                <Command.Item className={itemClass} onSelect={() => go('/contacts')}>
                  <Users className="size-4" strokeWidth={2.75} /> Contacts
                </Command.Item>
                <Command.Item className={itemClass} onSelect={() => go('/cover-letters')}>
                  <FileText className="size-4" strokeWidth={2.75} /> Cover letters
                </Command.Item>
              </Command.Group>
            )}

            {results && results.jobs.length > 0 && (
              <Command.Group heading={`Jobs · ${results.jobs.length}`} className={groupClass}>
                {results.jobs.map((j) => (
                  <Command.Item key={j.id} value={`job-${j.id}`} className={itemClass} onSelect={() => go(`/jobs/${j.id}`)}>
                    <Avatar name={j.company_name} single size="sm" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">{j.job_title}</span>
                      <span className="truncate text-xs text-sand-700">
                        {j.company_name}
                        {j.location && ` · ${j.location}`}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <StatusDot status={j.applied_status} />
                      {j.applied_status}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {results && results.companies.length > 0 && (
              <Command.Group heading={`Companies · ${results.companies.length}`} className={groupClass}>
                {results.companies.map((c) => (
                  <Command.Item
                    key={c.id}
                    value={`company-${c.id}`}
                    className={itemClass}
                    onSelect={() => go(`/companies?open=${c.id}`)}
                  >
                    <Avatar name={c.company_name} single size="sm" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">{c.company_name}</span>
                      <span className="truncate text-xs text-sand-700">
                        {[c.industry, c.location].filter(Boolean).join(' · ') || 'Company'}
                      </span>
                    </span>
                    <span className="text-xs text-sand-700">
                      {c.job_count} job{c.job_count === 1 ? '' : 's'}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {results && results.notes.length > 0 && (
              <Command.Group heading={`Notes · ${results.notes.length}`} className={groupClass}>
                {results.notes.map((n) => (
                  <Command.Item
                    key={n.id}
                    value={`note-${n.id}`}
                    className={itemClass}
                    onSelect={() => go(`/jobs/${n.job_id}?tab=notes`)}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface">
                      <NotebookPen className="size-4" strokeWidth={2.75} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{n.note}</span>
                      <span className="truncate text-xs text-sand-700">
                        {n.job_title} · {n.company_name}
                      </span>
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {results && results.contacts.length > 0 && (
              <Command.Group heading={`Contacts · ${results.contacts.length}`} className={groupClass}>
                {results.contacts.map((c) => (
                  <Command.Item
                    key={c.id}
                    value={`contact-${c.id}`}
                    className={itemClass}
                    onSelect={() => go(`/contacts?open=${c.id}`)}
                  >
                    <Avatar name={c.name} size="sm" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">{c.name}</span>
                      <span className="truncate text-xs text-sand-700">
                        {[c.job_title ?? label(c.role), c.company_name].filter(Boolean).join(' at ')}
                      </span>
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
          <div className="hidden items-center gap-4 border-t border-border px-5 py-2.5 text-xs text-sand-700 sm:flex">
            <span>
              <kbd className="rounded bg-surface px-1.5 font-bold">↑↓</kbd> Move
            </span>
            <span>
              <kbd className="rounded bg-surface px-1.5 font-bold">↵</kbd> Open
            </span>
            <span className="ml-auto">Searching jobs, companies, notes and contacts</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

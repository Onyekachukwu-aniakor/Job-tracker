// client/design/Contacts.dc.html: GET /api/contacts (role tabs, company filter,
// search), POST/PATCH/DELETE /api/contacts.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BriefcaseBusiness, ChevronRight, Mail, Pencil, Phone, Plus, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useCompanies, useContacts, useDeleteContact } from '@/hooks/api';
import { useDebounced, useIsWide } from '@/hooks/use-utils';
import { getErrorMessage } from '@/lib/api';
import { CONTACT_ROLES, label, type ContactRole } from '@/lib/constants';
import { formatLongDate } from '@/lib/format';
import type { ContactListItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Avatar, EmptyState, Kicker, PageHeader, RowSkeletons } from '@/components/common';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { StatusLabel } from '@/components/status';
import { ContactDialog } from '@/components/forms/contact-dialog';

const ANY = '__any';

function Detail({ label: l, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-background px-4 py-3">
      <span className="text-xs text-sand-700">{l}</span>
      <span className="truncate text-sm font-bold">{children}</span>
    </div>
  );
}

function ContactPanel({
  contact,
  onEdit,
  onDeleted,
  inSheet,
}: {
  contact: ContactListItem;
  onEdit: () => void;
  onDeleted: () => void;
  inSheet?: boolean;
}) {
  const del = useDeleteContact();
  const Title = inSheet ? SheetTitle : 'h2';
  const Desc = inSheet ? SheetDescription : 'p';
  return (
    <div className="flex flex-col gap-5 rounded-4xl bg-surface p-6">
      <div className="relative flex flex-col items-start gap-3 overflow-hidden">
        <Avatar name={contact.name} size="xl" />
        <div className="flex flex-col gap-0.5">
          <Title className="font-heading text-[28px] leading-tight font-normal">{contact.name}</Title>
          <Desc className="text-sm text-sand-800">
            {[contact.job_title, contact.company_name].filter(Boolean).join(' at ')}
          </Desc>
        </div>
        {contact.role && <span className="rounded-full bg-terracotta-100 px-2.5 py-0.5 text-xs font-semibold text-terracotta-800">{label(contact.role)}</span>}
      </div>
      <div className="flex gap-2">
        {contact.email && (
          <Button asChild className="flex-1">
            <a href={`mailto:${contact.email}`}>
              <Mail strokeWidth={2.75} /> Email
            </a>
          </Button>
        )}
        {contact.phone && (
          <Button asChild variant="dark" className="flex-1">
            <a href={`tel:${contact.phone}`}>
              <Phone strokeWidth={2.75} /> Call
            </a>
          </Button>
        )}
      </div>
      <div className="grid gap-2">
        <Detail label="Email">{contact.email || '—'}</Detail>
        <Detail label="Phone">{contact.phone || '—'}</Detail>
        <Detail label="Last contact">{contact.last_contacted ? formatLongDate(contact.last_contacted) : '—'}</Detail>
      </div>
      {contact.job_id && contact.linked_job_title && (
        <div className="flex flex-col gap-2">
          <Kicker>Linked job</Kicker>
          <Link to={`/jobs/${contact.job_id}`} className="flex items-center gap-3 rounded-full bg-background py-2 pr-4 pl-2 hover:bg-sand-200">
            <Avatar name={contact.company_name} single size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-bold">{contact.linked_job_title}</span>
              {contact.linked_job_status && <StatusLabel status={contact.linked_job_status} className="text-xs" />}
            </span>
            <ChevronRight className="size-4 text-sand-500" strokeWidth={2.75} />
          </Link>
        </div>
      )}
      {contact.notes && (
        <div className="flex flex-col gap-2">
          <Kicker>Notes</Kicker>
          <p className="text-sm leading-relaxed whitespace-pre-line">{contact.notes}</p>
        </div>
      )}
      <div className="flex gap-2">
        <Button variant="outline" onClick={onEdit}>
          <Pencil strokeWidth={2.75} /> Edit
        </Button>
        <ConfirmDialog
          title={`Delete ${contact.name}?`}
          description="This can’t be undone."
          onConfirm={() =>
            del.mutate(contact.id, {
              onSuccess: () => {
                toast.success('Contact deleted');
                onDeleted();
              },
              onError: (err) => toast.error(getErrorMessage(err)),
            })
          }
          trigger={
            <Button variant="ghost" className="text-destructive">
              <Trash2 strokeWidth={2.75} /> Delete
            </Button>
          }
        />
      </div>
    </div>
  );
}

export default function ContactsPage() {
  const isWide = useIsWide();
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const [role, setRole] = useState<ContactRole | undefined>();
  const [companyId, setCompanyId] = useState<string | undefined>();
  const [searchText, setSearchText] = useState('');
  const search = useDebounced(searchText.trim(), 250);
  const [dialog, setDialog] = useState<{ open: boolean; contact: ContactListItem | null }>({ open: false, contact: null });

  const { data: all = [], isPending } = useContacts({ company_id: companyId, search: search || undefined });
  const { data: companies = [] } = useCompanies();

  const counts = useMemo(() => {
    const c: Record<string, number> = { All: all.length };
    for (const r of CONTACT_ROLES) c[r] = all.filter((x) => x.role === r).length;
    return c;
  }, [all]);
  const contacts = role ? all.filter((c) => c.role === role) : all;
  const selected = all.find((c) => c.id === openId) ?? null;

  const setOpen = (id: string | null) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (id) next.set('open', id);
      else next.delete('open');
      return next;
    });

  // Wide screens always show a contact in the side panel.
  useEffect(() => {
    if (isWide && !isPending && contacts.length && !contacts.some((c) => c.id === openId)) setOpen(contacts[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWide, isPending, contacts.length, role]);

  return (
    <div className={cn('grid gap-6', isWide && selected && 'xl:grid-cols-[minmax(0,1fr)_380px]')}>
      <div className="flex min-w-0 flex-col gap-5">
        <PageHeader
          title="Contacts"
          count={counts.All}
          actions={
            <Button onClick={() => setDialog({ open: true, contact: null })}>
              <Plus strokeWidth={2.75} /> Add contact
            </Button>
          }
        />

        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <div className="flex w-max gap-1 rounded-full bg-surface p-1">
            {([undefined, ...CONTACT_ROLES] as (ContactRole | undefined)[]).map((r) => (
              <button
                key={r ?? 'all'}
                type="button"
                onClick={() => setRole(r)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap',
                  r === role ? 'bg-cream shadow-soft-sm' : 'hover:bg-sand-300/50',
                )}
              >
                {r ?? 'All'} <span className="font-normal text-sand-700">{counts[r ?? 'All']}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="relative flex min-w-0 flex-1 basis-60 items-center">
            <Search className="pointer-events-none absolute left-4 size-4 text-sand-700" strokeWidth={2.75} />
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search contacts"
              className="bg-transparent pl-11"
              aria-label="Search contacts"
            />
          </label>
          <Select value={companyId ?? ANY} onValueChange={(v) => setCompanyId(v === ANY ? undefined : v)}>
            <SelectTrigger className="h-11 min-w-44" aria-label="Filter by company">
              <span className="text-sand-800">Company:</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.company_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isPending ? (
          <RowSkeletons rows={6} />
        ) : contacts.length === 0 ? (
          <EmptyState
            icon={Users}
            title={search || role || companyId ? 'No contacts match' : 'No contacts yet'}
            description="Recruiters, hiring managers, referrals and interviewers you meet along the way."
            action={
              <Button onClick={() => setDialog({ open: true, contact: null })}>
                <Plus strokeWidth={2.75} /> Add contact
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col gap-1">
            {contacts.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setOpen(c.id)}
                  className={cn(
                    'grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-full py-2 pr-5 pl-2 text-left text-sm transition-colors md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_120px]',
                    c.id === openId && isWide ? 'bg-surface ring-2 ring-terracotta ring-inset' : i % 2 === 0 ? 'bg-surface hover:bg-sand-300/40' : 'hover:bg-surface',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={c.name} />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-bold">{c.name}</span>
                      <span className="truncate text-[12.5px] text-sand-700">
                        {[c.job_title, c.company_name].filter(Boolean).join(' at ')}
                      </span>
                    </span>
                  </span>
                  <span className="hidden min-w-0 items-center gap-1.5 truncate text-[13px] text-sand-800 md:flex">
                    {c.linked_job_title ? (
                      <>
                        <BriefcaseBusiness className="size-3.5 shrink-0" strokeWidth={2.75} />
                        <span className="truncate">{c.linked_job_title}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className="justify-self-end rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold">
                    {c.role ? label(c.role) : 'Contact'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {isWide && selected && (
        <aside className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] self-start overflow-y-auto rounded-4xl xl:block">
          <ContactPanel contact={selected} onEdit={() => setDialog({ open: true, contact: selected })} onDeleted={() => setOpen(null)} />
        </aside>
      )}

      {!isWide && (
        <Sheet open={!!selected} onOpenChange={(o) => !o && setOpen(null)}>
          <SheetContent side="right" className="w-full overflow-y-auto border-none bg-cream p-3 sm:max-w-md">
            {selected && (
              <ContactPanel
                inSheet
                contact={selected}
                onEdit={() => setDialog({ open: true, contact: selected })}
                onDeleted={() => setOpen(null)}
              />
            )}
          </SheetContent>
        </Sheet>
      )}

      <ContactDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        contact={dialog.contact}
        onSaved={(c) => setOpen(c.id)}
      />
    </div>
  );
}

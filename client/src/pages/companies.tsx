// client/design/Companies.dc.html: GET /api/companies, GET /api/companies/:id,
// POST/PATCH /api/companies.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Building2, ChevronRight, ExternalLink, Globe, Pencil, Plus, Search, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCompanies, useCompany } from '@/hooks/api';
import { useDebounced } from '@/hooks/use-utils';
import { label } from '@/lib/constants';
import { formatDate, prettyUrl, timeAgo } from '@/lib/format';
import type { CompanyListItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, EmptyState, Kicker, PageHeader, RowSkeletons } from '@/components/common';
import { StatusDot, StatusLabel } from '@/components/status';
import { CompanyDialog } from '@/components/forms/company-dialog';
import { ContactDialog } from '@/components/forms/contact-dialog';

type SortKey = 'name' | 'jobs' | 'recent';

function CompanyPanel({ id, onEdit }: { id: string; onEdit: () => void }) {
  const { data: company, isPending } = useCompany(id);
  const [contactOpen, setContactOpen] = useState(false);
  if (isPending || !company)
    return (
      <div className="flex flex-col gap-4 p-6">
        <Skeleton className="h-14 w-2/3 rounded-full bg-surface" />
        <Skeleton className="h-40 rounded-3xl bg-surface" />
      </div>
    );

  return (
    <div className="flex flex-col gap-6 p-6 pt-8">
      <div className="flex items-center gap-3">
        <Avatar name={company.company_name} single size="xl" />
        <div className="flex min-w-0 flex-1 flex-col">
          <SheetTitle className="truncate font-heading text-[28px] font-normal">{company.company_name}</SheetTitle>
          <SheetDescription className="truncate text-sm text-sand-800">
            {[company.industry, company.location].filter(Boolean).join(' · ') || 'Company'}
          </SheetDescription>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="dark" size="sm" onClick={onEdit}>
          <Pencil strokeWidth={2.75} /> Edit
        </Button>
        <Button asChild size="sm">
          <Link to="/jobs/new">
            <Plus strokeWidth={2.75} /> Add job
          </Link>
        </Button>
        {company.website && (
          <Button asChild variant="outline" size="sm">
            <a href={company.website} target="_blank" rel="noreferrer">
              <Globe strokeWidth={2.75} /> {prettyUrl(company.website)}
            </a>
          </Button>
        )}
      </div>
      {company.about && <p className="text-[15px] leading-relaxed whitespace-pre-line">{company.about}</p>}

      <section className="flex flex-col gap-2">
        <Kicker>Jobs · {company.jobs.length}</Kicker>
        {company.jobs.length === 0 ? (
          <p className="text-sm text-sand-700">No jobs at this company yet.</p>
        ) : (
          company.jobs.map((j) => (
            <Link key={j.id} to={`/jobs/${j.id}`} className="flex items-center gap-3 rounded-full bg-surface py-2.5 pr-4 pl-4 hover:bg-sand-300/50">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-bold">{j.job_title}</span>
                <span className="text-xs text-sand-700">
                  {j.applied_date ? `Applied ${formatDate(j.applied_date)}` : `Updated ${timeAgo(j.updated_at)}`}
                </span>
              </span>
              <StatusLabel status={j.applied_status} />
              <ChevronRight className="size-4 text-sand-500" strokeWidth={2.75} />
            </Link>
          ))
        )}
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center">
          <Kicker>Contacts · {company.contacts.length}</Kicker>
          <Button variant="ghost" size="xs" className="ml-auto" onClick={() => setContactOpen(true)}>
            <UserPlus strokeWidth={2.75} /> Add
          </Button>
        </div>
        {company.contacts.length === 0 ? (
          <p className="text-sm text-sand-700">No contacts saved.</p>
        ) : (
          company.contacts.map((c) => (
            <Link key={c.id} to={`/contacts?open=${c.id}`} className="flex items-center gap-3 rounded-full bg-surface py-2 pr-4 pl-2 hover:bg-sand-300/50">
              <Avatar name={c.name} size="sm" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-bold">{c.name}</span>
                <span className="truncate text-xs text-sand-700">{[c.job_title, label(c.role)].filter(Boolean).join(' · ') || 'Contact'}</span>
              </span>
            </Link>
          ))
        )}
      </section>
      <ContactDialog open={contactOpen} onOpenChange={setContactOpen} defaultCompany={company} />
    </div>
  );
}

export default function CompaniesPage() {
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const [searchText, setSearchText] = useState('');
  const search = useDebounced(searchText.trim(), 250);
  const [sort, setSort] = useState<SortKey>('name');
  const [dialog, setDialog] = useState<{ open: boolean; company: CompanyListItem | null }>({ open: false, company: null });
  const { data: companies, isPending } = useCompanies(search || undefined);
  const { data: allCompanies } = useCompanies();

  const sorted = useMemo(() => {
    const list = [...(companies ?? [])];
    if (sort === 'jobs') list.sort((a, b) => b.job_count - a.job_count || a.company_name.localeCompare(b.company_name));
    if (sort === 'recent')
      list.sort((a, b) => (b.last_activity ?? '').localeCompare(a.last_activity ?? '') || a.company_name.localeCompare(b.company_name));
    return list;
  }, [companies, sort]);

  const mostActive = useMemo(
    () =>
      [...(allCompanies ?? [])]
        .filter((c) => c.job_count > 0)
        .sort((a, b) => b.job_count + b.interview_count - (a.job_count + a.interview_count))[0],
    [allCompanies],
  );

  const setOpen = (id: string | null) =>
    setParams((p) => {
      const next = new URLSearchParams(p);
      if (id) next.set('open', id);
      else next.delete('open');
      return next;
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Companies"
        count={allCompanies?.length}
        actions={
          <Button onClick={() => setDialog({ open: true, company: null })}>
            <Plus strokeWidth={2.75} /> Add company
          </Button>
        }
      />

      {mostActive && !search && (
        <button
          type="button"
          onClick={() => setOpen(mostActive.id)}
          className="relative grid cursor-pointer gap-5 overflow-hidden rounded-4xl bg-ink p-6 text-left text-cream sm:p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
        >
          <span className="absolute -top-24 -right-20 size-64 rounded-full bg-terracotta" />
          <div className="relative flex items-center gap-4">
            <Avatar name={mostActive.company_name} single size="xl" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs font-bold tracking-[0.06em] text-sand-300 uppercase">Most active</span>
              <span className="truncate font-heading text-3xl">{mostActive.company_name}</span>
              <span className="truncate text-sm text-sand-300">
                {[mostActive.industry, mostActive.location].filter(Boolean).join(' · ') || prettyUrl(mostActive.website)}
              </span>
            </div>
          </div>
          <div className="relative flex flex-wrap gap-2.5">
            {[
              [mostActive.job_count, 'Jobs tracked'],
              [mostActive.contact_count, 'Contacts'],
              [mostActive.interview_count, 'Interviews'],
            ].map(([n, l]) => (
              <span key={l} className="flex min-w-24 flex-col rounded-3xl bg-sand-800 px-4 py-3">
                <span className="font-heading text-2xl leading-none">{n}</span>
                <span className="text-xs text-sand-300">{l}</span>
              </span>
            ))}
          </div>
        </button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl">All companies</h2>
        <label className="relative flex w-full items-center sm:w-80">
          <Search className="pointer-events-none absolute left-4 size-4 text-sand-700" strokeWidth={2.75} />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search by name, industry or location"
            className="h-10 bg-transparent pl-11"
            aria-label="Search companies"
          />
        </label>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger className="h-10 border-none bg-transparent font-semibold hover:bg-surface" aria-label="Sort companies">
            <span className="font-normal text-sand-800">Sort</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="name">Name A–Z</SelectItem>
            <SelectItem value="jobs">Most jobs</SelectItem>
            <SelectItem value="recent">Recently active</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isPending ? (
        <RowSkeletons rows={5} />
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={search ? 'No companies match' : 'No companies yet'}
          description={search ? 'Try a different search.' : 'Companies you add here (or while adding a job) show up in this list.'}
          action={
            !search && (
              <Button onClick={() => setDialog({ open: true, company: null })}>
                <Plus strokeWidth={2.75} /> Add company
              </Button>
            )
          }
        />
      ) : (
        <div className="flex flex-col gap-1">
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_80px_22px] gap-4 px-4 pb-2 text-xs font-semibold text-sand-700 md:grid">
            <span>Company</span>
            <span>Industry</span>
            <span>Location</span>
            <span className="text-right">Jobs</span>
            <span />
          </div>
          {sorted.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpen(c.id)}
              className={cn(
                'grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-full py-2 pr-5 pl-2 text-left text-sm transition-colors hover:bg-sand-300/40 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_80px_22px]',
                i % 2 === 0 && 'bg-surface',
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={c.company_name} single />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-bold">{c.company_name}</span>
                  <span className="flex items-center gap-1 text-xs text-sand-700">
                    {c.statuses.slice(0, 4).map((s) => (
                      <StatusDot key={s} status={s} />
                    ))}
                    {c.website ? (
                      <span className="ml-1 flex items-center gap-1 truncate">
                        <ExternalLink className="size-3" strokeWidth={2.75} /> {prettyUrl(c.website)}
                      </span>
                    ) : (
                      <span className="md:hidden">{[c.industry, c.location].filter(Boolean).join(' · ')}</span>
                    )}
                  </span>
                </span>
              </span>
              <span className="hidden truncate text-sand-800 md:block">{c.industry || '—'}</span>
              <span className="hidden truncate text-sand-800 md:block">{c.location || '—'}</span>
              <span className="text-right font-bold tabular-nums">
                {c.job_count}
                <span className="font-normal text-sand-700 md:hidden"> jobs</span>
              </span>
              <ChevronRight className="hidden size-4 text-sand-500 md:block" strokeWidth={2.75} />
            </button>
          ))}
        </div>
      )}

      <Sheet open={!!openId} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto border-none bg-cream sm:max-w-md md:rounded-l-4xl">
          {openId && (
            <CompanyPanel
              id={openId}
              onEdit={() => {
                const c = allCompanies?.find((x) => x.id === openId) ?? null;
                setDialog({ open: true, company: c });
              }}
            />
          )}
        </SheetContent>
      </Sheet>

      <CompanyDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        company={dialog.company}
        onSaved={(c) => !dialog.company && setOpen(c.id)}
      />
    </div>
  );
}

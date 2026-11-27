// Type-ahead company picker (Add Job design): pick a saved company or create
// one on the spot. GET /api/companies?search=, POST /api/companies.
import { useEffect, useRef, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useCompanies, useSaveCompany } from '@/hooks/api';
import { useDebounced } from '@/hooks/use-utils';
import { getErrorMessage } from '@/lib/api';
import { Avatar, Spinner } from '@/components/common';

export interface PickedCompany {
  id: string;
  company_name: string;
  industry?: string | null;
  location?: string | null;
}

export function CompanyPicker({
  value,
  onChange,
  invalid,
  id,
}: {
  value: PickedCompany | null;
  onChange: (c: PickedCompany | null) => void;
  invalid?: boolean;
  id?: string;
}) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const search = useDebounced(text.trim(), 200);
  const { data: companies = [], isFetching } = useCompanies(search || undefined);
  const save = useSaveCompany();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const options = companies.slice(0, 6);
  const exact = options.some((c) => c.company_name.toLowerCase() === text.trim().toLowerCase());
  const canCreate = text.trim().length > 0 && !exact;
  const total = options.length + (canCreate ? 1 : 0);

  const pick = (c: PickedCompany) => {
    onChange(c);
    setText('');
    setOpen(false);
  };

  const create = () =>
    save.mutate(
      { company_name: text.trim() },
      {
        onSuccess: (c) => {
          toast.success(`Added ${c.company_name}`);
          pick(c);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );

  if (value) {
    return (
      <div className="flex h-12 items-center gap-3 rounded-full bg-background py-1 pr-2 pl-1.5 ring-2 ring-terracotta">
        <Avatar name={value.company_name} single size="sm" />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-sm font-bold">{value.company_name}</span>
          {(value.industry || value.location) && (
            <span className="truncate text-xs text-sand-700">{[value.industry, value.location].filter(Boolean).join(' · ')}</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="grid size-8 cursor-pointer place-items-center rounded-full hover:bg-surface"
          aria-label="Change company"
        >
          <X className="size-4" strokeWidth={2.75} />
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-sand-700" strokeWidth={2.75} />
      <input
        id={id}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setHighlight(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlight((h) => Math.min(h + 1, total - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlight((h) => Math.max(h - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (highlight < options.length) pick(options[highlight]);
            else if (canCreate) create();
          } else if (e.key === 'Escape') setOpen(false);
        }}
        role="combobox"
        aria-expanded={open}
        aria-invalid={invalid}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search your companies or type a new one"
        className={cn(
          'h-12 w-full rounded-full border border-input bg-background pr-10 pl-11 text-base caret-terracotta outline-none placeholder:text-sand-600 hover:border-ink/45 focus-visible:border-terracotta focus-visible:ring-2 focus-visible:ring-terracotta/25 md:text-sm',
          invalid && 'border-destructive',
        )}
      />
      {(isFetching || save.isPending) && <Spinner className="absolute top-1/2 right-4 -translate-y-1/2 text-sand-700" />}
      {open && total > 0 && (
        <div role="listbox" className="absolute inset-x-0 top-full z-20 mt-2 flex flex-col rounded-3xl bg-cream p-1.5 shadow-soft-lg">
          {options.map((c, i) => (
            <button
              key={c.id}
              type="button"
              role="option"
              aria-selected={i === highlight}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(c)}
              className={cn('flex cursor-pointer items-center gap-3 rounded-full px-2.5 py-2 text-left', i === highlight && 'bg-surface')}
            >
              <Avatar name={c.company_name} single size="sm" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-bold">{c.company_name}</span>
                <span className="truncate text-xs text-sand-700">
                  {[c.industry, c.location, `${c.job_count} job${c.job_count === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
                </span>
              </span>
              {i === highlight && <Check className="mr-1.5 ml-auto size-4 text-sage-700" strokeWidth={2.75} />}
            </button>
          ))}
          {canCreate && (
            <button
              type="button"
              role="option"
              aria-selected={highlight === options.length}
              onMouseEnter={() => setHighlight(options.length)}
              onClick={create}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-full px-2.5 py-2 text-left text-sm',
                highlight === options.length && 'bg-surface',
              )}
            >
              <span className="grid size-8 place-items-center rounded-full border-2 border-dashed border-border">
                <Plus className="size-3.5" strokeWidth={2.75} />
              </span>
              Add “<b>{text.trim()}</b>” as a new company
            </button>
          )}
        </div>
      )}
    </div>
  );
}

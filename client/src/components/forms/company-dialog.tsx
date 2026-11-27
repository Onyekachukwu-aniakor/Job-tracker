// Add/edit a company: POST /api/companies, PATCH /api/companies/:id
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useSaveCompany } from '@/hooks/api';
import { getErrorMessage, getFieldErrors } from '@/lib/api';
import type { Company } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, Spinner } from '@/components/common';

export function CompanyDialog({
  open,
  onOpenChange,
  company,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company?: Company | null;
  onSaved?: (c: Company) => void;
}) {
  const save = useSaveCompany();
  const [values, setValues] = useState({ company_name: '', industry: '', location: '', website: '', about: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setValues({
      company_name: company?.company_name ?? '',
      industry: company?.industry ?? '',
      location: company?.location ?? '',
      website: company?.website ?? '',
      about: company?.about ?? '',
    });
    setErrors({});
  }, [open, company]);

  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!values.company_name.trim()) errs.company_name = 'Add the company name';
    let website = values.website.trim();
    if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    save.mutate(
      {
        id: company?.id,
        company_name: values.company_name.trim(),
        industry: values.industry.trim() || null,
        location: values.location.trim() || null,
        website: website || null,
        about: values.about.trim() || null,
      },
      {
        onSuccess: (saved) => {
          toast.success(company ? 'Company updated' : `${saved.company_name} added`);
          onSaved?.(saved);
          onOpenChange(false);
        },
        onError: (err) => {
          setErrors(getFieldErrors(err));
          toast.error(getErrorMessage(err));
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{company ? 'Edit company' : 'Add a company'}</DialogTitle>
          <DialogDescription>Saved companies can be picked when you add a job.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Field label="Company name" htmlFor="co-name" error={errors.company_name}>
            <Input id="co-name" value={values.company_name} onChange={set('company_name')} placeholder="Orchard" aria-invalid={!!errors.company_name} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Industry" htmlFor="co-industry">
              <Input id="co-industry" value={values.industry} onChange={set('industry')} placeholder="Developer tools" />
            </Field>
            <Field label="Location" htmlFor="co-location">
              <Input id="co-location" value={values.location} onChange={set('location')} placeholder="San Francisco" />
            </Field>
          </div>
          <Field label="Website" htmlFor="co-website" error={errors.website}>
            <Input id="co-website" inputMode="url" value={values.website} onChange={set('website')} placeholder="orchard.dev" aria-invalid={!!errors.website} />
          </Field>
          <Field label="About" htmlFor="co-about">
            <Textarea id="co-about" value={values.about} onChange={set('about')} placeholder="What they do, culture, anything useful." />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Spinner />}
              {company ? 'Save' : 'Add company'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

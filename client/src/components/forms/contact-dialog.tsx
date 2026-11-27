// Add/edit a contact: POST /api/contacts, PATCH /api/contacts/:id.
// Company is required; the job list comes from GET /api/companies/:id.
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCompany, useSaveContact } from '@/hooks/api';
import { getErrorMessage, getFieldErrors } from '@/lib/api';
import { CONTACT_ROLES, type ContactRole } from '@/lib/constants';
import { todayISO } from '@/lib/format';
import type { Contact } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChipGroup, Field, Spinner } from '@/components/common';
import { CompanyPicker, type PickedCompany } from '@/components/company-picker';

const NO_JOB = '__none';

export function ContactDialog({
  open,
  onOpenChange,
  contact,
  defaultCompany,
  defaultJobId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: (Contact & { company_name?: string }) | null;
  defaultCompany?: PickedCompany | null;
  defaultJobId?: string | null;
  onSaved?: (c: Contact) => void;
}) {
  const save = useSaveContact();
  const [company, setCompany] = useState<PickedCompany | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<ContactRole | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [lastContacted, setLastContacted] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { data: companyDetail } = useCompany(company?.id);

  useEffect(() => {
    if (!open) return;
    setCompany(
      contact ? { id: contact.company_id, company_name: contact.company_name ?? 'Company' } : (defaultCompany ?? null),
    );
    setJobId(contact ? contact.job_id : (defaultJobId ?? null));
    setName(contact?.name ?? '');
    setRole(contact?.role ?? null);
    setJobTitle(contact?.job_title ?? '');
    setEmail(contact?.email ?? '');
    setPhone(contact?.phone ?? '');
    setLastContacted(contact?.last_contacted ?? '');
    setNotes(contact?.notes ?? '');
    setErrors({});
  }, [open, contact, defaultCompany, defaultJobId]);

  // Fill in the real company name once loaded (editing from a list without it).
  useEffect(() => {
    if (companyDetail && company && company.id === companyDetail.id && company.company_name !== companyDetail.company_name)
      setCompany({ id: companyDetail.id, company_name: companyDetail.company_name, industry: companyDetail.industry, location: companyDetail.location });
  }, [companyDetail, company]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Add their name';
    if (!company) errs.company_id = 'Pick or add a company';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = 'Enter a valid email';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    save.mutate(
      {
        id: contact?.id,
        company_id: company!.id,
        job_id: jobId,
        name: name.trim(),
        role,
        job_title: jobTitle.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        last_contacted: lastContacted || null,
        notes: notes.trim() || null,
      },
      {
        onSuccess: (saved) => {
          toast.success(contact ? 'Contact updated' : `${saved.name} added`);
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

  const jobs = companyDetail?.jobs ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{contact ? 'Edit contact' : 'Add a contact'}</DialogTitle>
          <DialogDescription>Recruiters, hiring managers, referrals and interviewers.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="ct-name" error={errors.name}>
              <Input id="ct-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Shah" aria-invalid={!!errors.name} />
            </Field>
            <Field label="Job title" htmlFor="ct-title">
              <Input id="ct-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Design Director" />
            </Field>
          </div>
          <Field label="Role">
            <ChipGroup ariaLabel="Role" options={CONTACT_ROLES} value={role} onChange={setRole} allowNone />
          </Field>
          <Field label="Company" error={errors.company_id}>
            <CompanyPicker
              value={company}
              onChange={(c) => {
                setCompany(c);
                setJobId(null);
              }}
              invalid={!!errors.company_id}
            />
          </Field>
          {company && (
            <Field label="Linked job (optional)">
              <Select value={jobId ?? NO_JOB} onValueChange={(v) => setJobId(v === NO_JOB ? null : v)}>
                <SelectTrigger className="w-full" aria-label="Linked job">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_JOB}>Not linked to a job</SelectItem>
                  {jobs.map((j) => (
                    <SelectItem key={j.id} value={j.id}>
                      {j.job_title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" htmlFor="ct-email" error={errors.email}>
              <Input id="ct-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="priya@orchard.dev" aria-invalid={!!errors.email} />
            </Field>
            <Field label="Phone" htmlFor="ct-phone" error={errors.phone}>
              <Input id="ct-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(415) 555-0142" aria-invalid={!!errors.phone} />
            </Field>
            <Field label="Last contact" htmlFor="ct-last">
              <Input id="ct-last" type="date" max={todayISO()} value={lastContacted} onChange={(e) => setLastContacted(e.target.value)} />
            </Field>
          </div>
          <Field label="Notes" htmlFor="ct-notes">
            <Textarea id="ct-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Prefers email. Met at the design meetup." />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Spinner />}
              {contact ? 'Save' : 'Add contact'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

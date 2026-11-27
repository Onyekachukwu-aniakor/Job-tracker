import { useState, type ReactNode } from 'react';
import { CalendarClock, Eye, EyeOff, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Logo } from '@/components/logo';

/** Split screen: decorative brand panel (desktop) + form card. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-ink p-10 text-cream lg:m-4 lg:flex lg:flex-col lg:rounded-4xl xl:p-14">
        <span className="absolute -top-24 -right-24 size-96 rounded-full bg-terracotta" />
        <span className="absolute top-40 right-56 size-32 rounded-full bg-cream/10" />
        <span className="absolute -bottom-32 -left-20 size-[26rem] rounded-full bg-sage/80" />
        <Logo className="relative" />
        <div className="relative mt-auto flex max-w-md flex-col gap-6">
          <h2 className="text-5xl leading-[1.05]">Every application, in one calm place.</h2>
          <p className="text-lg text-sand-300">
            Track roles, deadlines, interviews, contacts and the cover letter you sent, so nothing slips through.
          </p>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 rounded-full bg-cream py-2 pr-5 pl-2 text-ink shadow-soft-lg">
              <span className="flex size-11 flex-col items-center justify-center rounded-full bg-terracotta leading-none text-cream">
                <b>28</b>
                <span className="text-[9px] font-bold">NOV</span>
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-bold">Design Lead · Pollen Health</span>
                <span className="text-xs text-sand-700">Deadline in 2 days</span>
              </span>
              <CalendarClock className="ml-auto size-4 text-terracotta-700" strokeWidth={2.75} />
            </div>
            <div className="ml-10 flex items-center gap-3 rounded-full bg-sage-100 py-2 pr-5 pl-2 text-sage-900">
              <span className="grid size-11 place-items-center rounded-full bg-sage text-cream">
                <Sparkles className="size-5" strokeWidth={2.75} />
              </span>
              <span className="text-sm font-semibold">Offer received · respond by Mon</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-8 sm:px-10 lg:py-12">
        <Logo className="lg:hidden" />
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-8 py-10">
          <div className="flex flex-col gap-2">
            <h1 className="text-[36px] leading-[1.05] sm:text-[42px]">{title}</h1>
            <p className="text-[15px] text-sand-700">{subtitle}</p>
          </div>
          {children}
        </div>
        <p className="text-center text-xs text-sand-600">© {new Date().getFullYear()} Job Tracker</p>
      </main>
    </div>
  );
}

/** Password input with show/hide toggle. */
export function PasswordInput({ className, ...props }: React.ComponentProps<'input'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className={cn('pr-12', className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-sand-700 hover:bg-surface"
      >
        {visible ? <EyeOff className="size-4" strokeWidth={2.75} /> : <Eye className="size-4" strokeWidth={2.75} />}
      </button>
    </div>
  );
}

/** 0–4 score: length, mixed case, digit, symbol. */
export function passwordScore(pw: string): number {
  if (!pw) return 0;
  let s = pw.length >= 8 ? 1 : 0;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

export function PasswordStrength({ password }: { password: string }) {
  const score = passwordScore(password);
  const labels = ['Too short', 'Okay', 'Good', 'Strong', 'Very strong'];
  const colors = ['bg-sand-300', 'bg-terracotta-300', 'bg-terracotta', 'bg-sage', 'bg-sage-700'];
  if (!password) return null;
  return (
    <div className="flex items-center gap-3 px-1" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < score ? colors[score] : 'bg-sand-200')} />
        ))}
      </div>
      <span className="text-xs font-semibold text-sand-700">{labels[score]}</span>
    </div>
  );
}

import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, MailCheck, Send } from 'lucide-react';
import { useForgotPassword } from '@/hooks/api';
import { getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Spinner } from '@/components/common';
import { AuthLayout } from './auth-layout';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email')),
});
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit((values) =>
    forgot.mutate(values, {
      onSuccess: () => setSentTo(values.email),
      onError: (err) => setError('root', { message: getErrorMessage(err) }),
    }),
  );

  if (sentTo) {
    return (
      <AuthLayout title="Check your inbox" subtitle="If an account exists for that email, a reset link is on its way.">
        <div className="flex flex-col items-start gap-5 rounded-4xl bg-sage-100 p-6 text-sage-900">
          <span className="grid size-14 place-items-center rounded-full bg-sage text-cream">
            <MailCheck className="size-6" strokeWidth={2.75} />
          </span>
          <p className="text-[15px] leading-relaxed">
            We sent instructions to <b>{sentTo}</b>. The link works once and expires in 60 minutes. Don’t see it? Check
            your spam folder.
          </p>
          <Button variant="outline" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
        <Link to="/login" className="flex items-center gap-2 self-center text-sm font-bold text-terracotta-700 hover:underline">
          <ArrowLeft className="size-4" strokeWidth={2.75} /> Back to log in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your account email and we’ll send you a link to reset it.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root && (
          <p role="alert" className="rounded-3xl bg-terracotta-100 px-5 py-3 text-sm font-semibold text-terracotta-800">
            {errors.root.message}
          </p>
        )}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={forgot.isPending}>
          {forgot.isPending ? <Spinner /> : <Send strokeWidth={2.75} />}
          {forgot.isPending ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
      <Link to="/login" className="flex items-center gap-2 self-center text-sm font-bold text-terracotta-700 hover:underline">
        <ArrowLeft className="size-4" strokeWidth={2.75} /> Back to log in
      </Link>
    </AuthLayout>
  );
}

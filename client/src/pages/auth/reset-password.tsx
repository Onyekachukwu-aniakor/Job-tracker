import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useResetPassword } from '@/hooks/api';
import { getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Field, Spinner } from '@/components/common';
import { AuthLayout, PasswordInput, PasswordStrength } from './auth-layout';

const schema = z
  .object({
    password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use 72 characters or fewer'),
    confirm: z.string().min(1, 'Repeat your new password'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords don’t match' });
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const navigate = useNavigate();
  const reset = useResetPassword();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(({ password }) =>
    reset.mutate(
      { token, password },
      {
        onSuccess: () => {
          toast.success('Password updated. Log in with your new password.');
          navigate('/login', { replace: true });
        },
        onError: (err) => setError('root', { message: getErrorMessage(err) }),
      },
    ),
  );

  if (!validToken) {
    return (
      <AuthLayout title="Link not valid" subtitle="This reset link is incomplete or has been mistyped.">
        <div className="flex items-start gap-4 rounded-4xl bg-terracotta-100 p-6 text-terracotta-900">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={2.75} />
          <p className="text-[15px]">Open the link from your email again, or request a new one.</p>
        </div>
        <Button asChild size="lg">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Pick something you haven’t used here before.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root && (
          <div role="alert" className="rounded-3xl bg-terracotta-100 px-5 py-3 text-sm font-semibold text-terracotta-800">
            {errors.root.message}{' '}
            <Link to="/forgot-password" className="underline">
              Request a new link
            </Link>
          </div>
        )}
        <Field label="New password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            autoFocus
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </Field>
        <PasswordStrength password={watch('password') ?? ''} />
        <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm?.message}>
          <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm')} />
        </Field>
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={reset.isPending}>
          {reset.isPending ? <Spinner /> : <KeyRound strokeWidth={2.75} />}
          {reset.isPending ? 'Saving…' : 'Update password'}
        </Button>
      </form>
    </AuthLayout>
  );
}

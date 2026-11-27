import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { useLogin } from '@/hooks/api';
import { getErrorMessage } from '@/lib/api';
import { firstName } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Spinner } from '@/components/common';
import { AuthLayout, PasswordInput } from './auth-layout';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email')),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const login = useLogin();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: (user) => {
        toast.success(`Welcome back, ${firstName(user.name)}!`);
        navigate(from, { replace: true });
      },
      onError: (err) => setError('root', { message: getErrorMessage(err) }),
    }),
  );

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to pick up where you left off.">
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
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Your password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </Field>
        <Link to="/forgot-password" className="-mt-1 self-end px-1 text-sm font-bold text-terracotta-700 hover:underline">
          Forgot password?
        </Link>
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={login.isPending}>
          {login.isPending ? <Spinner /> : <ArrowRight strokeWidth={2.75} />}
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="text-center text-sm text-sand-700">
        New here?{' '}
        <Link to="/register" className="font-bold text-terracotta-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

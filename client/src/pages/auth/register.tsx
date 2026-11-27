import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { useRegister } from '@/hooks/api';
import { getErrorMessage, getFieldErrors } from '@/lib/api';
import { firstName } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Spinner } from '@/components/common';
import { AuthLayout, PasswordInput, PasswordStrength } from './auth-layout';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  email: z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email')),
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use 72 characters or fewer'),
});
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const registerUser = useRegister();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });
  const password = watch('password') ?? '';

  const onSubmit = handleSubmit((values) =>
    registerUser.mutate(values, {
      onSuccess: (user) => {
        toast.success(`Welcome, ${firstName(user.name)}! Your tracker is ready.`);
        navigate('/', { replace: true });
      },
      onError: (err) => {
        const fields = getFieldErrors(err);
        if (Object.keys(fields).length) {
          for (const [k, msg] of Object.entries(fields)) setError(k as keyof Values, { message: msg });
        } else {
          setError('root', { message: getErrorMessage(err) });
        }
      },
    }),
  );

  return (
    <AuthLayout title="Create your account" subtitle="Free and private. Only you can see your applications.">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {errors.root && (
          <p role="alert" className="rounded-3xl bg-terracotta-100 px-5 py-3 text-sm font-semibold text-terracotta-800">
            {errors.root.message}{' '}
            {errors.root.message?.includes('already exists') && (
              <Link to="/login" className="underline">
                Log in instead
              </Link>
            )}
          </p>
        )}
        <Field label="Name" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" autoFocus placeholder="Maya Reyes" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters.">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Create a password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </Field>
        <PasswordStrength password={password} />
        <Button type="submit" size="lg" className="mt-2 w-full" disabled={registerUser.isPending}>
          {registerUser.isPending ? <Spinner /> : <Check strokeWidth={2.75} />}
          {registerUser.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="text-center text-sm text-sand-700">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-terracotta-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}

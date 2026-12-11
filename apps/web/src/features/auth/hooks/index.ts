import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api';
import {
  useAuthConfigQuery,
  useChangePasswordMutation,
  useLoginMutation,
  useRegisterMutation,
} from '../api';
import { changePasswordSchema, loginSchema, registerSchema } from '../schemas';

function mapFirstFieldError(
  issues: ReadonlyArray<{ path: Array<string | number>; message: string }>,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!next[key]) {
      next[key] = issue.message;
    }
  }
  return next;
}

export function useLoginForm(onAuthenticated: () => void) {
  const configQuery = useAuthConfigQuery();
  const loginMutation = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(mapFirstFieldError(parsed.error.issues));
      return;
    }
    setErrors({});
    try {
      await loginMutation.mutateAsync(parsed.data);
      onAuthenticated();
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : 'Unable to sign in';
      setErrors({ form: message });
      toast.error(message);
    }
  };

  return {
    configQuery,
    email,
    setEmail,
    password,
    setPassword,
    errors,
    isSubmitting: loginMutation.isPending,
    submit,
  };
}

export function useRegisterForm(onAuthenticated: () => void) {
  const configQuery = useAuthConfigQuery();
  const registerMutation = useRegisterMutation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const setupTokenRequired = configQuery.data?.setupTokenRequired ?? false;
    if (setupTokenRequired && setupToken.trim().length === 0) {
      setErrors({ setupToken: 'Setup token is required' });
      return;
    }

    const parsed = registerSchema.safeParse({
      name,
      email,
      password,
      setupToken: setupToken.trim() ? setupToken.trim() : undefined,
    });
    if (!parsed.success) {
      setErrors(mapFirstFieldError(parsed.error.issues));
      return;
    }

    setErrors({});
    try {
      await registerMutation.mutateAsync(parsed.data);
      toast.success('Account created');
      onAuthenticated();
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : 'Unable to register';
      setErrors({ form: message });
      toast.error(message);
    }
  };

  return {
    configQuery,
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    setupToken,
    setSetupToken,
    errors,
    isSubmitting: registerMutation.isPending,
    submit,
  };
}

export function useChangePasswordForm(onSuccess: () => void) {
  const mutation = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const reset = () => {
    setCurrentPassword('');
    setNewPassword('');
    setErrors({});
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
    });
    if (!parsed.success) {
      setErrors(mapFirstFieldError(parsed.error.issues));
      return;
    }
    setErrors({});
    try {
      await mutation.mutateAsync(parsed.data);
      toast.success('Password updated');
      reset();
      onSuccess();
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to update password';
      setErrors({ form: message });
      toast.error(message);
    }
  };

  return {
    currentPassword,
    setCurrentPassword,
    newPassword,
    setNewPassword,
    errors,
    isSubmitting: mutation.isPending,
    submit,
    reset,
  };
}

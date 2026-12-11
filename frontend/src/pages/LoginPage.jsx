import { useState } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { Field, FormError } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await api('/auth/login', { method: 'POST', body: form });
      login(result.token, result.user);
      toast.success(`Welcome back, ${result.user.fullName}.`);
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Use the account given to you by the owner or manager."
      footer={
        <p>
          Accounts are created by the owner or manager. Contact them if you need access or a
          password reset.
        </p>
      }
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <FormError error={error} />

        <Field label="Username" htmlFor="username" required>
          <input
            id="username"
            className="input"
            autoComplete="username"
            value={form.username}
            onChange={update('username')}
            placeholder="e.g. owner"
            autoFocus
          />
        </Field>

        <Field label="Password" htmlFor="password" required>
          <div className="input-with-action">
            <input
              id="password"
              className="input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={update('password')}
              placeholder="Enter your password"
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          <LogIn size={18} aria-hidden="true" />
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}

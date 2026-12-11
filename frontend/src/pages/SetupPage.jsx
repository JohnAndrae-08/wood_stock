import { useState } from 'react';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { Field, FormError } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';

export default function SetupPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);

    if (form.password !== form.confirmPassword) {
      setError({ message: 'The passwords do not match.', details: [] });
      return;
    }
    if (form.password.length < 8) {
      setError({
        message: 'Use a password with at least 8 characters.',
        details: [],
      });
      return;
    }

    setBusy(true);
    try {
      const result = await api('/setup/owner', {
        method: 'POST',
        body: {
          fullName: form.fullName,
          username: form.username,
          password: form.password,
        },
      });
      login(result.token, result.user);
      toast.success('Owner account created. Welcome to WOODSTOCK.');
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create the first owner account"
      subtitle="This safe setup step only appears while the system has no users."
      footer={
        <p>
          No shared or hard-coded password is installed. The account you create here has full
          owner/manager access.
        </p>
      }
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <FormError error={error} />

        <Field label="Full name" htmlFor="fullName" required>
          <input
            id="fullName"
            className="input"
            value={form.fullName}
            onChange={update('fullName')}
            placeholder="e.g. Maria Santos"
            autoFocus
          />
        </Field>

        <Field
          label="Username"
          htmlFor="username"
          required
          hint="Letters, numbers, dots, underscores, and hyphens only."
        >
          <input
            id="username"
            className="input"
            value={form.username}
            onChange={update('username')}
            placeholder="e.g. owner"
            autoComplete="username"
          />
        </Field>

        <div className="form-grid two">
          <Field label="Password" htmlFor="password" required hint="At least 8 characters.">
            <input
              id="password"
              className="input"
              type="password"
              value={form.password}
              onChange={update('password')}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirmPassword" required>
            <input
              id="confirmPassword"
              className="input"
              type="password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              autoComplete="new-password"
            />
          </Field>
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <KeyRound size={18} /> : <CheckCircle2 size={18} />}
          {busy ? 'Creating account…' : 'Create owner account'}
        </button>
      </form>
    </AuthLayout>
  );
}

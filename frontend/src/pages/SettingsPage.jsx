import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  KeyRound,
  Layers,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  ErrorState,
  Field,
  FormError,
  LoadingBlock,
  Modal,
  PageHeader,
  SectionCard,
  StatusBadge,
} from '../components/ui.jsx';
import { api, fieldError } from '../lib/api.js';
import { formatDate } from '../lib/format.js';

const emptyUnit = { id: null, name: '', abbreviation: '', active: true };

export default function SettingsPage() {
  const { hasPermission, user, refresh } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('settings.manage');

  const [settings, setSettings] = useState(null);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [companyName, setCompanyName] = useState('');
  const [companyError, setCompanyError] = useState(null);
  const [companyBusy, setCompanyBusy] = useState(false);

  const [unitEditor, setUnitEditor] = useState(null);
  const [unitError, setUnitError] = useState(null);
  const [unitBusy, setUnitBusy] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirm: '',
  });
  const [passwordError, setPasswordError] = useState(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState(null);
  const [usernameBusy, setUsernameBusy] = useState(false);

  useEffect(() => {
    setUsername(user?.username ?? '');
  }, [user?.username]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsResult, unitsResult] = await Promise.all([
        api('/settings'),
        api('/units?active=all'),
      ]);
      setSettings(settingsResult.settings);
      setCompanyName(settingsResult.settings.companyName);
      setUnits(unitsResult.units);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveCompany = async (event) => {
    event.preventDefault();
    setCompanyError(null);
    if (companyName.trim().length < 2) {
      setCompanyError(new Error('Company name must be at least 2 characters.'));
      return;
    }
    setCompanyBusy(true);
    try {
      const result = await api('/settings', {
        method: 'PATCH',
        body: { companyName: companyName.trim() },
      });
      setSettings(result.settings);
      setCompanyName(result.settings.companyName);
      toast.success('Company settings saved.');
    } catch (requestError) {
      setCompanyError(requestError);
    } finally {
      setCompanyBusy(false);
    }
  };

  const openAddUnit = () => {
    setUnitError(null);
    setUnitEditor({ ...emptyUnit, mode: 'create' });
  };

  const openEditUnit = (unit) => {
    setUnitError(null);
    setUnitEditor({ ...unit, mode: 'edit' });
  };

  const submitUnit = async () => {
    setUnitError(null);
    if (unitEditor.name.trim().length < 1) {
      setUnitError(new Error('Unit name is required.'));
      return;
    }
    if (unitEditor.abbreviation.trim().length < 1) {
      setUnitError(new Error('Abbreviation is required.'));
      return;
    }
    setUnitBusy(true);
    try {
      if (unitEditor.mode === 'create') {
        await api('/units', {
          method: 'POST',
          body: {
            name: unitEditor.name.trim(),
            abbreviation: unitEditor.abbreviation.trim(),
          },
        });
        toast.success('Unit added.');
      } else {
        await api(`/units/${unitEditor.id}`, {
          method: 'PATCH',
          body: {
            name: unitEditor.name.trim(),
            abbreviation: unitEditor.abbreviation.trim(),
            active: unitEditor.active,
          },
        });
        toast.success('Unit updated.');
      }
      setUnitEditor(null);
      const unitsResult = await api('/units?active=all');
      setUnits(unitsResult.units);
    } catch (requestError) {
      setUnitError(requestError);
    } finally {
      setUnitBusy(false);
    }
  };

  const updatePassword = (field) => (event) =>
    setPasswordForm((current) => ({ ...current, [field]: event.target.value }));

  const submitPassword = async (event) => {
    event.preventDefault();
    setPasswordError(null);
    if (passwordForm.newPassword.length < 8) {
      setPasswordError(new Error('New password must be at least 8 characters.'));
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirm) {
      setPasswordError(new Error('The two new passwords do not match.'));
      return;
    }
    setPasswordBusy(true);
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
      });
      toast.success('Your password has been changed.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (requestError) {
      setPasswordError(requestError);
    } finally {
      setPasswordBusy(false);
    }
  };

  const submitUsername = async (event) => {
    event.preventDefault();
    setUsernameError(null);
    const next = username.trim();
    if (next.length < 3) {
      setUsernameError(new Error('Username must be at least 3 characters.'));
      return;
    }
    if (next.length > 32) {
      setUsernameError(new Error('Username must be 32 characters or fewer.'));
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(next)) {
      setUsernameError(
        new Error('Username may use letters, numbers, dots, underscores, and hyphens only.')
      );
      return;
    }
    if (next === user?.username) {
      setUsernameError(new Error('Choose a username different from your current one.'));
      return;
    }
    setUsernameBusy(true);
    try {
      const result = await api('/auth/change-username', {
        method: 'POST',
        body: { username: next },
      });
      await refresh();
      setUsername(result.user.username);
      toast.success('Your username has been changed. Use it the next time you sign in.');
    } catch (requestError) {
      setUsernameError(requestError);
    } finally {
      setUsernameBusy(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading settings…" />;
  if (error) return <ErrorState error={error} onRetry={load} />;

  return (
    <div className="stack-lg">
      <PageHeader
        title="Settings"
        description="Company information, measurement units, and your own account security."
      />

      <SectionCard
        title="Company profile"
        description="The company name appears on printed reports."
        actions={
          <span className="section-icon">
            <Building2 size={19} aria-hidden="true" />
          </span>
        }
      >
        <form className="form-stack" onSubmit={saveCompany}>
          <FormError error={companyError} />
          <Field
            label="Company name"
            htmlFor="company-name"
            hint={canManage ? undefined : 'Only the owner can change company settings.'}
            required
          >
            <input
              id="company-name"
              className="input"
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              disabled={!canManage}
              maxLength={120}
            />
          </Field>
          {canManage ? (
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={companyBusy}>
                <Save size={17} aria-hidden="true" />
                {companyBusy ? 'Saving…' : 'Save company profile'}
              </button>
            </div>
          ) : null}
        </form>
      </SectionCard>

      <SectionCard
        title="Measurement units"
        description="Orders and deliveries always keep the unit recorded on each line. Units cannot be deactivated while active lumber types use them."
        actions={
          canManage ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={openAddUnit}>
              <Plus size={16} aria-hidden="true" />
              Add unit
            </button>
          ) : (
            <span className="section-icon">
              <Layers size={19} aria-hidden="true" />
            </span>
          )
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Unit</th>
                <th>Abbreviation</th>
                <th>Status</th>
                <th>Updated</th>
                {canManage ? <th className="actions-col">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {units.map((unit) => (
                <tr key={unit.id} className={unit.active ? '' : 'row-muted'}>
                  <td className="cell-primary">{unit.name}</td>
                  <td>{unit.abbreviation}</td>
                  <td>
                    <StatusBadge
                      status={unit.active ? 'active' : 'inactive'}
                      label={unit.active ? 'Active' : 'Inactive'}
                    />
                  </td>
                  <td>{formatDate(unit.updatedAt)}</td>
                  {canManage ? (
                    <td className="actions-col">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => openEditUnit(unit)}
                        title={`Edit ${unit.name}`}
                        aria-label={`Edit ${unit.name}`}
                      >
                        <Pencil size={17} />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Login username"
        description="Your username is what you sign in with. Changing it does not affect your email or password."
        actions={
          <span className="section-icon">
            <UserRound size={19} aria-hidden="true" />
          </span>
        }
      >
        <form className="form-stack" onSubmit={submitUsername}>
          <FormError error={usernameError} />
          <Field
            label="Username"
            htmlFor="account-username"
            error={fieldError(usernameError, 'username')}
            hint="3–32 characters. Letters, numbers, dots, underscores, and hyphens only."
            required
          >
            <input
              id="account-username"
              className="input"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              maxLength={32}
              autoComplete="username"
            />
          </Field>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={usernameBusy}>
              <Save size={17} aria-hidden="true" />
              {usernameBusy ? 'Updating…' : 'Update username'}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        title="My account security"
        description="Change the password for your own account. You stay signed in after changing it."
        actions={
          <span className="section-icon">
            <KeyRound size={19} aria-hidden="true" />
          </span>
        }
      >
        <form className="form-stack" onSubmit={submitPassword}>
          <FormError error={passwordError} />
          <div className="form-grid three">
            <Field label="Current password" htmlFor="current-password" required>
              <input
                id="current-password"
                type="password"
                className="input"
                value={passwordForm.currentPassword}
                onChange={updatePassword('currentPassword')}
                autoComplete="current-password"
              />
            </Field>
            <Field label="New password" htmlFor="new-password" required>
              <input
                id="new-password"
                type="password"
                className="input"
                value={passwordForm.newPassword}
                onChange={updatePassword('newPassword')}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm-password" required>
              <input
                id="confirm-password"
                type="password"
                className="input"
                value={passwordForm.confirm}
                onChange={updatePassword('confirm')}
                autoComplete="new-password"
              />
            </Field>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={passwordBusy}>
              <ShieldCheck size={17} aria-hidden="true" />
              {passwordBusy ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard title="Application information">
        <div className="detail-grid">
          <div>
            <span className="detail-label">Application</span>
            <strong>{settings?.application}</strong>
          </div>
          <div>
            <span className="detail-label">Version</span>
            <strong>{settings?.version}</strong>
          </div>
          <div>
            <span className="detail-label">Stock-on-hand module</span>
            <StatusBadge
              status={settings?.inventoryTrackingEnabled ? 'active' : 'inactive'}
              label={settings?.inventoryTrackingEnabled ? 'Enabled' : 'Disabled'}
            />
          </div>
        </div>
        <p className="hint settings-note">{settings?.inventoryNote}</p>
      </SectionCard>

      <Modal
        open={Boolean(unitEditor)}
        title={unitEditor?.mode === 'create' ? 'Add measurement unit' : 'Edit measurement unit'}
        description="Abbreviations appear next to quantities throughout the system and in reports."
        onClose={() => {
          if (!unitBusy) setUnitEditor(null);
        }}
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setUnitEditor(null)}
              disabled={unitBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={submitUnit}
              disabled={unitBusy}
            >
              {unitBusy ? 'Saving…' : unitEditor?.mode === 'create' ? 'Add unit' : 'Save changes'}
            </button>
          </>
        }
      >
        {unitEditor ? (
          <div className="form-stack">
            <FormError error={unitError} />
            <Field label="Unit name" htmlFor="unit-name" required>
              <input
                id="unit-name"
                className="input"
                value={unitEditor.name}
                onChange={(event) =>
                  setUnitEditor((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="e.g. Board foot"
              />
            </Field>
            <Field label="Abbreviation" htmlFor="unit-abbreviation" required>
              <input
                id="unit-abbreviation"
                className="input"
                value={unitEditor.abbreviation}
                onChange={(event) =>
                  setUnitEditor((current) => ({
                    ...current,
                    abbreviation: event.target.value,
                  }))
                }
                placeholder="e.g. bd ft"
              />
            </Field>
            {unitEditor.mode === 'edit' ? (
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={unitEditor.active}
                  onChange={(event) =>
                    setUnitEditor((current) => ({
                      ...current,
                      active: event.target.checked,
                    }))
                  }
                />
                Unit is active
              </label>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

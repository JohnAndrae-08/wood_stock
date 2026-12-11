import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  EmptyState,
  ErrorState,
  Field,
  FormError,
  LoadingBlock,
  Modal,
  PageHeader,
  RoleBadge,
  SectionCard,
  StatusBadge,
} from '../components/ui.jsx';
import {
  ASSIGNABLE_PERMISSIONS,
  PERMISSION_DEPENDENCIES,
  PERMISSION_LABELS,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_LABELS,
  ROLE_OPTIONS,
} from '../lib/constants.js';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';

const emptyUser = {
  id: null,
  fullName: '',
  username: '',
  password: '',
  role: 'inventory_staff',
  permissions: [...ROLE_DEFAULT_PERMISSIONS.inventory_staff],
  active: true,
};

export default function UsersPage() {
  const { user: currentUser, refresh } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editor, setEditor] = useState(null);
  const [editorError, setEditorError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetForm, setResetForm] = useState({ password: '', confirm: '' });
  const [resetError, setResetError] = useState(null);
  const [resetBusy, setResetBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api('/users');
      setUsers(result.users);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditorError(null);
    setEditor({ ...emptyUser, mode: 'create' });
  };

  const openEdit = (user) => {
    setEditorError(null);
    setEditor({
      mode: 'edit',
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      password: '',
      role: user.role,
      permissions: [...user.permissions],
      active: user.active,
    });
  };

  const updateEditor = (field) => (event) =>
    setEditor((current) => ({ ...current, [field]: event.target.value }));

  const changeRole = (role) => {
    setEditor((current) => ({
      ...current,
      role,
      permissions: [...(ROLE_DEFAULT_PERMISSIONS[role] || [])],
    }));
  };

  const togglePermission = (permission) => {
    setEditor((current) => {
      const selected = new Set(current.permissions);
      if (selected.has(permission)) {
        selected.delete(permission);
        for (const [key, dependencies] of Object.entries(PERMISSION_DEPENDENCIES)) {
          if (dependencies.includes(permission)) selected.delete(key);
        }
      } else {
        selected.add(permission);
        for (const dependency of PERMISSION_DEPENDENCIES[permission] || []) {
          selected.add(dependency);
        }
      }
      return {
        ...current,
        permissions: ASSIGNABLE_PERMISSIONS.filter((item) => selected.has(item)),
      };
    });
  };

  const submitEditor = async () => {
    setEditorError(null);
    if (!editor) return;
    if (editor.fullName.trim().length < 2) {
      setEditorError(new Error('Full name must be at least 2 characters.'));
      return;
    }
    if (editor.mode === 'create') {
      if (editor.username.trim().length < 3) {
        setEditorError(new Error('Username must be at least 3 characters.'));
        return;
      }
      if (editor.password.length < 8) {
        setEditorError(new Error('Password must be at least 8 characters.'));
        return;
      }
    }

    const body = {
      fullName: editor.fullName.trim(),
      role: editor.role,
      permissions:
        editor.role === 'authorized_staff' ? editor.permissions : undefined,
    };

    setSaving(true);
    try {
      if (editor.mode === 'create') {
        await api('/users', {
          method: 'POST',
          body: {
            ...body,
            username: editor.username.trim(),
            password: editor.password,
          },
        });
        toast.success('User account created.');
      } else {
        await api(`/users/${editor.id}`, {
          method: 'PATCH',
          body: { ...body, active: editor.active },
        });
        toast.success('User account updated.');
        if (editor.id === currentUser?.id) await refresh();
      }
      setEditor(null);
      load();
    } catch (requestError) {
      setEditorError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const openReset = (user) => {
    setResetTarget(user);
    setResetForm({ password: '', confirm: '' });
    setResetError(null);
  };

  const submitReset = async () => {
    setResetError(null);
    if (resetForm.password.length < 8) {
      setResetError(new Error('Password must be at least 8 characters.'));
      return;
    }
    if (resetForm.password !== resetForm.confirm) {
      setResetError(new Error('The two passwords do not match.'));
      return;
    }
    setResetBusy(true);
    try {
      await api(`/users/${resetTarget.id}/reset-password`, {
        method: 'POST',
        body: { password: resetForm.password },
      });
      toast.success(`Password reset for ${resetTarget.fullName}.`);
      setResetTarget(null);
    } catch (requestError) {
      setResetError(requestError);
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <PageHeader
        title="User Management"
        description="Create accounts and assign roles. Owners always have every permission, including user and settings management. Only authorized staff can receive custom permissions."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={18} aria-hidden="true" />
            Add user
          </button>
        }
      />

      <div className="info-strip">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>Role-based access control</strong>
          <span>
            At least one active owner account must always remain. You cannot deactivate your own
            account.
          </span>
        </div>
      </div>

      <SectionCard title="Accounts" description={`${users.length} account${users.length === 1 ? '' : 's'} in this system.`}>
        {loading ? <LoadingBlock label="Loading accounts…" /> : null}
        {error ? <ErrorState error={error} onRetry={load} /> : null}

        {!loading && !error ? (
          users.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Permissions</th>
                    <th>Last updated</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="cell-primary">
                        {user.fullName}
                        {user.id === currentUser?.id ? (
                          <span className="cell-sub">You</span>
                        ) : null}
                      </td>
                      <td>{user.username}</td>
                      <td>
                        <RoleBadge role={user.role} />
                      </td>
                      <td>
                        <StatusBadge
                          status={user.active ? 'active' : 'inactive'}
                          label={user.active ? 'Active' : 'Inactive'}
                        />
                      </td>
                      <td>
                        {user.role === 'owner' ? (
                          <span className="cell-sub-inline">All permissions</span>
                        ) : (
                          <span
                            className="cell-sub-inline"
                            title={user.permissions
                              .map((permission) => PERMISSION_LABELS[permission] || permission)
                              .join(', ')}
                          >
                            <UserCheck size={15} aria-hidden="true" />
                            {user.permissions.length} permission
                            {user.permissions.length === 1 ? '' : 's'}
                          </span>
                        )}
                      </td>
                      <td>{formatDate(user.updatedAt)}</td>
                      <td className="actions-col">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openEdit(user)}
                            title={`Edit ${user.fullName}`}
                            aria-label={`Edit ${user.fullName}`}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openReset(user)}
                            title={
                              user.active
                                ? `Reset password for ${user.fullName}`
                                : 'Activate this account before resetting its password'
                            }
                            aria-label={`Reset password for ${user.fullName}`}
                            disabled={!user.active}
                          >
                            <KeyRound size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No user accounts"
              message="Create an account for each staff member."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                  Add user
                </button>
              }
            />
          )
        ) : null}
      </SectionCard>

      <Modal
        open={Boolean(editor)}
        title={editor?.mode === 'create' ? 'Add user account' : 'Edit user account'}
        description={
          editor?.mode === 'create'
            ? 'The new user signs in with the username and temporary password you set here.'
            : 'Changing a role resets that account to the role’s standard permissions unless it is authorized staff.'
        }
        onClose={() => {
          if (!saving) {
            setEditor(null);
            setEditorError(null);
          }
        }}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setEditor(null);
                setEditorError(null);
              }}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={submitEditor}
              disabled={saving}
            >
              {saving ? 'Saving…' : editor?.mode === 'create' ? 'Create account' : 'Save changes'}
            </button>
          </>
        }
      >
        {editor ? (
          <div className="form-stack">
            <FormError error={editorError} />
            <Field label="Full name" htmlFor="user-full-name" required>
              <input
                id="user-full-name"
                className="input"
                value={editor.fullName}
                onChange={updateEditor('fullName')}
                autoComplete="name"
              />
            </Field>
            {editor.mode === 'create' ? (
              <>
                <Field
                  label="Username"
                  htmlFor="user-username"
                  hint="Letters, numbers, dots, underscores, and hyphens."
                  required
                >
                  <input
                    id="user-username"
                    className="input"
                    value={editor.username}
                    onChange={updateEditor('username')}
                    autoComplete="off"
                  />
                </Field>
                <Field
                  label="Temporary password"
                  htmlFor="user-password"
                  hint="At least 8 characters. Share it securely and ask the user to change it."
                  required
                >
                  <input
                    id="user-password"
                    type="password"
                    className="input"
                    value={editor.password}
                    onChange={updateEditor('password')}
                    autoComplete="new-password"
                  />
                </Field>
              </>
            ) : null}
            <Field label="Role" htmlFor="user-role" required>
              <select
                id="user-role"
                className="input select"
                value={editor.role}
                onChange={(event) => changeRole(event.target.value)}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            {editor.role === 'authorized_staff' ? (
              <div className="permission-panel">
                <div className="permission-panel-head">
                  <strong>Custom permissions</strong>
                  <span>
                    Choose what this authorized staff member may do. Owner-only controls are never
                    granted here.
                  </span>
                </div>
                <div className="permission-grid">
                  {ASSIGNABLE_PERMISSIONS.map((permission) => (
                    <label className="checkbox-field" key={permission}>
                      <input
                        type="checkbox"
                        checked={editor.permissions.includes(permission)}
                        onChange={() => togglePermission(permission)}
                      />
                      {PERMISSION_LABELS[permission]}
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <p className="hint">
                {ROLE_LABELS[editor.role]} uses its standard permissions. Choose Authorized Staff to
                customize permissions.
              </p>
            )}

            {editor.mode === 'edit' ? (
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={editor.active}
                  disabled={editor.id === currentUser?.id}
                  onChange={(event) =>
                    setEditor((current) => ({ ...current, active: event.target.checked }))
                  }
                />
                Account is active
                {editor.id === currentUser?.id ? (
                  <span className="hint">You cannot deactivate your own account.</span>
                ) : null}
              </label>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(resetTarget)}
        title={`Reset password${resetTarget ? ` for ${resetTarget.fullName}` : ''}`}
        description="Set a new temporary password for this account. The current password stops working immediately."
        onClose={() => {
          if (!resetBusy) setResetTarget(null);
        }}
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setResetTarget(null)}
              disabled={resetBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={submitReset}
              disabled={resetBusy}
            >
              {resetBusy ? 'Resetting…' : 'Reset password'}
            </button>
          </>
        }
      >
        <div className="form-stack">
          <FormError error={resetError} />
          <Field label="New password" htmlFor="reset-password" required>
            <input
              id="reset-password"
              type="password"
              className="input"
              value={resetForm.password}
              onChange={(event) =>
                setResetForm((current) => ({ ...current, password: event.target.value }))
              }
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirm new password" htmlFor="reset-confirm" required>
            <input
              id="reset-confirm"
              type="password"
              className="input"
              value={resetForm.confirm}
              onChange={(event) =>
                setResetForm((current) => ({ ...current, confirm: event.target.value }))
              }
              autoComplete="new-password"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

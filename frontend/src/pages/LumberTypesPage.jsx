import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Power, RotateCcw, Search, Trees } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  ConfirmDialog,
  EmptyState,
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
import { toQuery } from '../lib/format.js';

const EMPTY_FORM = { name: '', description: '', unitId: '' };

function LumberFormModal({ open, lumber, units, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      lumber
        ? {
            name: lumber.name || '',
            description: lumber.description || '',
            unitId: String(lumber.unit?.id || ''),
          }
        : EMPTY_FORM
    );
    setError(null);
  }, [open, lumber]);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = {
        name: form.name,
        description: form.description,
        unitId: form.unitId,
      };
      const result = lumber
        ? await api(`/lumber-types/${lumber.id}`, { method: 'PATCH', body })
        : await api('/lumber-types', { method: 'POST', body });
      toast.success(lumber ? 'Lumber type updated.' : 'Lumber type created.');
      onSaved(result.lumberType);
      onClose();
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={lumber ? 'Edit lumber type' : 'Add lumber type'}
      description="Use the unit of measurement your yard actually uses for this lumber."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="lumber-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : lumber ? 'Save changes' : 'Create lumber type'}
          </button>
        </>
      }
    >
      <form id="lumber-form" className="form-stack" onSubmit={submit} noValidate>
        <FormError error={error} />
        <Field label="Lumber name / type" htmlFor="lumber-name" required error={fieldError(error, 'name')}>
          <input
            id="lumber-name"
            className="input"
            value={form.name}
            onChange={update('name')}
            placeholder="e.g. Mahogany"
            autoFocus
          />
        </Field>
        <Field
          label="Unit of measurement"
          htmlFor="lumber-unit"
          required
          error={fieldError(error, 'unitId')}
          hint={
            <>
              Units can be added in <Link to="/settings">Settings</Link>.
            </>
          }
        >
          <select
            id="lumber-unit"
            className="input select"
            value={form.unitId}
            onChange={update('unitId')}
          >
            <option value="">Choose a unit</option>
            {units.map((unit) => (
              <option
                key={unit.id}
                value={unit.id}
                disabled={!unit.active && String(unit.id) !== form.unitId}
              >
                {unit.name} ({unit.abbreviation})
                {unit.active ? '' : ' — inactive'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description" htmlFor="lumber-description" error={fieldError(error, 'description')}>
          <textarea
            id="lumber-description"
            className="input textarea"
            rows={3}
            value={form.description}
            onChange={update('description')}
            placeholder="Optional description"
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function LumberTypesPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('lumber.manage');

  const [filters, setFilters] = useState({ q: '', active: 'all', unitId: '' });
  const [lumberTypes, setLumberTypes] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const loadUnits = useCallback(async () => {
    try {
      const result = await api('/units?active=all');
      setUnits(result.units);
    } catch {
      setUnits([]);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = toQuery(filters);
      const result = await api(`/lumber-types${query ? `?${query}` : ''}`);
      setLumberTypes(result.lumberTypes);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadUnits();
  }, [loadUnits]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (lumber) => {
    setEditing(lumber);
    setFormOpen(true);
  };

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    setToggleBusy(true);
    try {
      await api(`/lumber-types/${toggleTarget.lumber.id}`, {
        method: 'PATCH',
        body: { active: toggleTarget.nextActive },
      });
      toast.success(
        toggleTarget.nextActive ? 'Lumber type reactivated.' : 'Lumber type deactivated.'
      );
      setToggleTarget(null);
      load();
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setToggleBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <PageHeader
        title="Lumber Types"
        description="Record the lumber types your yard orders. Each lumber type keeps its own unit of measurement so unlike quantities are never combined."
        actions={
          canManage ? (
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <Plus size={18} aria-hidden="true" />
              Add lumber type
            </button>
          ) : null
        }
      />

      <SectionCard>
        <div className="filters-bar">
          <div className="search-field">
            <Search size={18} aria-hidden="true" />
            <input
              className="input"
              placeholder="Search lumber name or description"
              value={filters.q}
              onChange={(event) =>
                setFilters((current) => ({ ...current, q: event.target.value }))
              }
              aria-label="Search lumber types"
            />
          </div>
          <select
            className="input select"
            value={filters.unitId}
            onChange={(event) =>
              setFilters((current) => ({ ...current, unitId: event.target.value }))
            }
            aria-label="Filter by unit"
          >
            <option value="">All units</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
              </option>
            ))}
          </select>
          <select
            className="input select"
            value={filters.active}
            onChange={(event) =>
              setFilters((current) => ({ ...current, active: event.target.value }))
            }
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="1">Active only</option>
            <option value="0">Inactive only</option>
          </select>
        </div>

        {loading ? <LoadingBlock label="Loading lumber types…" /> : null}
        {error ? <ErrorState error={error} onRetry={load} /> : null}

        {!loading && !error ? (
          lumberTypes.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Lumber type</th>
                    <th>Unit of measurement</th>
                    <th>Status</th>
                    {canManage ? <th className="actions-col">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {lumberTypes.map((lumber) => (
                    <tr key={lumber.id} className={lumber.active ? '' : 'row-muted'}>
                      <td>
                        <div className="cell-primary">{lumber.name}</div>
                        {lumber.description ? (
                          <div className="cell-sub">{lumber.description}</div>
                        ) : null}
                      </td>
                      <td>
                        {lumber.unit.name}{' '}
                        <span className="muted">({lumber.unit.abbreviation})</span>
                      </td>
                      <td>
                        <StatusBadge status={lumber.active ? 'active' : 'inactive'} />
                      </td>
                      {canManage ? (
                        <td className="actions-col">
                          <div className="row-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => openEdit(lumber)}
                              title="Edit lumber type"
                              aria-label={`Edit ${lumber.name}`}
                            >
                              <Pencil size={17} />
                            </button>
                            <button
                              type="button"
                              className={`icon-btn ${lumber.active ? 'icon-btn-danger' : ''}`}
                              onClick={() =>
                                setToggleTarget({ lumber, nextActive: !lumber.active })
                              }
                              title={
                                lumber.active ? 'Deactivate lumber type' : 'Reactivate lumber type'
                              }
                              aria-label={
                                lumber.active
                                  ? `Deactivate ${lumber.name}`
                                  : `Reactivate ${lumber.name}`
                              }
                            >
                              {lumber.active ? <Power size={17} /> : <RotateCcw size={17} />}
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={Trees}
              title={
                filters.q || filters.active !== 'all' || filters.unitId
                  ? 'No matching lumber types'
                  : 'No lumber types yet'
              }
              message={
                filters.q || filters.active !== 'all' || filters.unitId
                  ? 'Try a different search or filter.'
                  : 'Add the lumber products your yard regularly orders.'
              }
              action={
                canManage ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
                    Add lumber type
                  </button>
                ) : null
              }
            />
          )
        ) : null}
      </SectionCard>

      <LumberFormModal
        open={formOpen}
        lumber={editing}
        units={units}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.nextActive ? 'Reactivate lumber type?' : 'Deactivate lumber type?'}
        message={
          toggleTarget?.nextActive
            ? 'This lumber type will be available for new orders again.'
            : 'This lumber type will no longer be available for new orders. Existing orders and deliveries keep the recorded name and unit.'
        }
        confirmLabel={toggleTarget?.nextActive ? 'Reactivate' : 'Deactivate'}
        tone={toggleTarget?.nextActive ? 'primary' : 'danger'}
        busy={toggleBusy}
        onConfirm={confirmToggle}
        onClose={() => setToggleTarget(null)}
      />
    </div>
  );
}

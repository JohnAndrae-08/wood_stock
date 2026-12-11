import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Power, RotateCcw, Search, Truck } from 'lucide-react';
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

const EMPTY_FORM = {
  name: '',
  contactPerson: '',
  phone: '',
  address: '',
  notes: '',
};

function SupplierFormModal({ open, supplier, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      supplier
        ? {
            name: supplier.name || '',
            contactPerson: supplier.contactPerson || '',
            phone: supplier.phone || '',
            address: supplier.address || '',
            notes: supplier.notes || '',
          }
        : EMPTY_FORM
    );
    setError(null);
  }, [open, supplier]);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = supplier
        ? await api(`/suppliers/${supplier.id}`, { method: 'PATCH', body: form })
        : await api('/suppliers', { method: 'POST', body: form });
      toast.success(supplier ? 'Supplier updated.' : 'Supplier created.');
      onSaved(result.supplier);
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
      title={supplier ? 'Edit supplier' : 'Add supplier'}
      description="Supplier names must be unique among active records."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="supplier-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : supplier ? 'Save changes' : 'Create supplier'}
          </button>
        </>
      }
    >
      <form id="supplier-form" className="form-stack" onSubmit={submit} noValidate>
        <FormError error={error} />
        <Field label="Supplier name" htmlFor="supplier-name" required error={fieldError(error, 'name')}>
          <input
            id="supplier-name"
            className="input"
            value={form.name}
            onChange={update('name')}
            placeholder="e.g. Agusan Timber Supply"
            autoFocus
          />
        </Field>
        <div className="form-grid two">
          <Field
            label="Contact person"
            htmlFor="supplier-contact"
            error={fieldError(error, 'contactPerson')}
          >
            <input
              id="supplier-contact"
              className="input"
              value={form.contactPerson}
              onChange={update('contactPerson')}
              placeholder="Optional"
            />
          </Field>
          <Field label="Phone number" htmlFor="supplier-phone" error={fieldError(error, 'phone')}>
            <input
              id="supplier-phone"
              className="input"
              value={form.phone}
              onChange={update('phone')}
              placeholder="Optional"
            />
          </Field>
        </div>
        <Field label="Address / location" htmlFor="supplier-address" error={fieldError(error, 'address')}>
          <input
            id="supplier-address"
            className="input"
            value={form.address}
            onChange={update('address')}
            placeholder="Optional"
          />
        </Field>
        <Field label="Notes" htmlFor="supplier-notes" error={fieldError(error, 'notes')}>
          <textarea
            id="supplier-notes"
            className="input textarea"
            rows={3}
            value={form.notes}
            onChange={update('notes')}
            placeholder="Optional notes about this supplier"
          />
        </Field>
      </form>
    </Modal>
  );
}

export default function SuppliersPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('suppliers.manage');

  const [filters, setFilters] = useState({ q: '', active: 'all' });
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = toQuery(filters);
      const result = await api(`/suppliers${query ? `?${query}` : ''}`);
      setSuppliers(result.suppliers);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (supplier) => {
    setEditing(supplier);
    setFormOpen(true);
  };

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    setToggleBusy(true);
    try {
      await api(`/suppliers/${toggleTarget.supplier.id}`, {
        method: 'PATCH',
        body: { active: toggleTarget.nextActive },
      });
      toast.success(
        toggleTarget.nextActive ? 'Supplier reactivated.' : 'Supplier deactivated.'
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
        title="Suppliers"
        description="Keep supplier profiles in one place. Suppliers used by orders can be deactivated but are never permanently deleted."
        actions={
          canManage ? (
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <Plus size={18} aria-hidden="true" />
              Add supplier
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
              placeholder="Search name, contact, phone, or address"
              value={filters.q}
              onChange={(event) =>
                setFilters((current) => ({ ...current, q: event.target.value }))
              }
              aria-label="Search suppliers"
            />
          </div>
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

        {loading ? <LoadingBlock label="Loading suppliers…" /> : null}
        {error ? <ErrorState error={error} onRetry={load} /> : null}

        {!loading && !error ? (
          suppliers.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Contact person</th>
                    <th>Phone</th>
                    <th>Address / location</th>
                    <th className="num">Orders</th>
                    <th>Status</th>
                    {canManage ? <th className="actions-col">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((supplier) => (
                    <tr key={supplier.id} className={supplier.active ? '' : 'row-muted'}>
                      <td>
                        <div className="cell-primary">{supplier.name}</div>
                        {supplier.notes ? (
                          <div className="cell-sub">{supplier.notes}</div>
                        ) : null}
                      </td>
                      <td>{supplier.contactPerson || '—'}</td>
                      <td>{supplier.phone || '—'}</td>
                      <td>{supplier.address || '—'}</td>
                      <td className="num">{supplier.orderCount}</td>
                      <td>
                        <StatusBadge status={supplier.active ? 'active' : 'inactive'} />
                      </td>
                      {canManage ? (
                        <td className="actions-col">
                          <div className="row-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => openEdit(supplier)}
                              title="Edit supplier"
                              aria-label={`Edit ${supplier.name}`}
                            >
                              <Pencil size={17} />
                            </button>
                            <button
                              type="button"
                              className={`icon-btn ${supplier.active ? 'icon-btn-danger' : ''}`}
                              onClick={() =>
                                setToggleTarget({
                                  supplier,
                                  nextActive: !supplier.active,
                                })
                              }
                              title={supplier.active ? 'Deactivate supplier' : 'Reactivate supplier'}
                              aria-label={
                                supplier.active
                                  ? `Deactivate ${supplier.name}`
                                  : `Reactivate ${supplier.name}`
                              }
                            >
                              {supplier.active ? <Power size={17} /> : <RotateCcw size={17} />}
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
              icon={Truck}
              title={filters.q || filters.active !== 'all' ? 'No matching suppliers' : 'No suppliers yet'}
              message={
                filters.q || filters.active !== 'all'
                  ? 'Try a different search or status filter.'
                  : 'Add the lumber suppliers your yard orders from.'
              }
              action={
                canManage ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
                    Add supplier
                  </button>
                ) : null
              }
            />
          )
        ) : null}
      </SectionCard>

      <SupplierFormModal
        open={formOpen}
        supplier={editing}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.nextActive ? 'Reactivate supplier?' : 'Deactivate supplier?'}
        message={
          toggleTarget?.nextActive
            ? 'This supplier will become available for new orders again.'
            : 'This supplier will no longer be available for new orders. Existing orders and delivery history remain visible.'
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

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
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
} from '../components/ui.jsx';
import { api, fieldError } from '../lib/api.js';
import { formatQty, todayInput } from '../lib/format.js';

const newLine = () => ({ key: crypto.randomUUID(), lumberTypeId: '', quantity: '' });
const EMPTY_LUMBER_FORM = { name: '', description: '', unitId: '' };

export default function OrderFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const { hasPermission } = useAuth();

  const [form, setForm] = useState({
    referenceNo: '',
    supplierId: '',
    orderDate: todayInput(),
    expectedDate: '',
    notes: '',
  });
  const [lines, setLines] = useState([newLine()]);
  const [suppliers, setSuppliers] = useState([]);
  const [lumberTypes, setLumberTypes] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lumberModalOpen, setLumberModalOpen] = useState(false);
  const [lumberForm, setLumberForm] = useState(EMPTY_LUMBER_FORM);
  const [lumberError, setLumberError] = useState(null);
  const [lumberBusy, setLumberBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [supplierResult, lumberResult, unitResult] = await Promise.all([
          api('/suppliers?active=all'),
          api('/lumber-types?active=all'),
          api('/units?active=1'),
        ]);
        if (cancelled) return;
        setSuppliers(supplierResult.suppliers);
        setLumberTypes(lumberResult.lumberTypes);
        setUnits(unitResult.units);

        if (editing) {
          const orderResult = await api(`/orders/${id}`);
          if (cancelled) return;
          const order = orderResult.order;
          if (!order.canEdit) {
            setLocked(true);
            setLoading(false);
            return;
          }
          setForm({
            referenceNo: order.referenceNo,
            supplierId: String(order.supplierId),
            orderDate: order.orderDate,
            expectedDate: order.expectedDate || '',
            notes: order.notes || '',
          });
          setLines(
            order.items.map((item) => ({
              key: crypto.randomUUID(),
              lumberTypeId: String(item.lumberTypeId),
              quantity: String(item.orderedQty),
            }))
          );
        }
      } catch (requestError) {
        if (!cancelled) setLoadError(requestError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  const updateForm = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const updateLine = (key, field, value) =>
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, [field]: value } : line))
    );

  const addLine = () => setLines((current) => [...current, newLine()]);

  const openLumberModal = () => {
    setLumberForm(EMPTY_LUMBER_FORM);
    setLumberError(null);
    setLumberModalOpen(true);
  };

  const updateLumberForm = (field) => (event) =>
    setLumberForm((current) => ({ ...current, [field]: event.target.value }));

  const createLumberType = async (event) => {
    event.preventDefault();
    setLumberError(null);
    setLumberBusy(true);
    try {
      const result = await api('/lumber-types', {
        method: 'POST',
        body: lumberForm,
      });
      setLumberTypes((current) => [...current, result.lumberType]);
      setLines((current) => {
        const emptyLine = current.find(
          (line) => !line.lumberTypeId && !line.quantity
        );
        if (emptyLine) {
          return current.map((line) =>
            line.key === emptyLine.key
              ? { ...line, lumberTypeId: String(result.lumberType.id) }
              : line
          );
        }
        return [
          ...current,
          { ...newLine(), lumberTypeId: String(result.lumberType.id) },
        ];
      });
      toast.success('Lumber type created and added to this order.');
      setLumberModalOpen(false);
    } catch (requestError) {
      setLumberError(requestError);
    } finally {
      setLumberBusy(false);
    }
  };

  const removeLine = (key) =>
    setLines((current) =>
      current.length > 1 ? current.filter((line) => line.key !== key) : current
    );

  const lumberById = useMemo(() => {
    const map = new Map();
    lumberTypes.forEach((lumber) => map.set(String(lumber.id), lumber));
    return map;
  }, [lumberTypes]);

  const unitTotals = useMemo(() => {
    const totals = new Map();
    lines.forEach((line) => {
      const lumber = lumberById.get(String(line.lumberTypeId));
      const quantity = Number(line.quantity);
      if (!lumber || !Number.isFinite(quantity) || quantity <= 0) return;
      const current = totals.get(lumber.unit.name) || 0;
      totals.set(lumber.unit.name, current + quantity);
    });
    return [...totals.entries()];
  }, [lines, lumberById]);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);

    if (!form.supplierId) {
      setError({ message: 'Choose a supplier for this order.', details: [] });
      return;
    }
    if (!form.orderDate) {
      setError({ message: 'Choose an order date.', details: [] });
      return;
    }
    const usableLines = lines.filter((line) => line.lumberTypeId || line.quantity);
    if (!usableLines.length) {
      setError({ message: 'Add at least one order line.', details: [] });
      return;
    }
    for (const line of usableLines) {
      if (!line.lumberTypeId) {
        setError({ message: 'Choose a lumber type on every line.', details: [] });
        return;
      }
      const quantity = Number(line.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        setError({
          message: 'Enter an ordered quantity greater than zero on every line.',
          details: [],
        });
        return;
      }
    }
    const lumberIds = usableLines.map((line) => line.lumberTypeId);
    if (new Set(lumberIds).size !== lumberIds.length) {
      setError({
        message: 'Each lumber type can appear only once per order. Combine the quantities instead.',
        details: [],
      });
      return;
    }

    setBusy(true);
    try {
      const body = {
        referenceNo: form.referenceNo.trim() || undefined,
        supplierId: Number(form.supplierId),
        orderDate: form.orderDate,
        expectedDate: form.expectedDate || null,
        notes: form.notes,
        items: usableLines.map((line) => ({
          lumberTypeId: Number(line.lumberTypeId),
          quantity: line.quantity,
        })),
      };
      const result = editing
        ? await api(`/orders/${id}`, { method: 'PATCH', body })
        : await api('/orders', { method: 'POST', body });
      toast.success(editing ? 'Order updated.' : 'Order created.');
      navigate(`/orders/${result.order.id}`, { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingBlock label="Preparing order form…" />;
  if (loadError) {
    return (
      <div className="content-narrow">
        <ErrorState error={loadError} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  if (locked) {
    return (
      <div className="content-narrow stack-lg">
        <PageHeader
          title="Order cannot be edited"
          description="This order already has delivery records. Historical quantities are protected."
        />
        <SectionCard>
          <p>
            To correct this order, review its delivery records first. An owner can void a delivery
            with a reason, and then the order can be edited safely.
          </p>
          <div className="form-actions">
            <Link className="btn btn-secondary" to={`/orders/${id}`}>
              <ArrowLeft size={17} aria-hidden="true" />
              Back to order
            </Link>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <form className="stack-lg" onSubmit={submit} noValidate>
      <PageHeader
        title={editing ? 'Edit order' : 'Create order'}
        description="Add one or more lumber lines. Each line keeps its own unit of measurement."
        actions={
          <Link className="btn btn-secondary" to={editing ? `/orders/${id}` : '/orders'}>
            <ArrowLeft size={17} aria-hidden="true" />
            Cancel
          </Link>
        }
      />

      <FormError error={error} />

      <SectionCard title="Order details" description="The supplier and reference identify this order.">
        <div className="form-grid two">
          <Field label="Supplier" htmlFor="order-supplier" required error={fieldError(error, 'supplierId')}>
            <select
              id="order-supplier"
              className="input select"
              value={form.supplierId}
              onChange={updateForm('supplierId')}
            >
              <option value="">Choose a supplier</option>
              {suppliers.map((supplier) => (
                <option
                  key={supplier.id}
                  value={supplier.id}
                  disabled={!supplier.active && String(supplier.id) !== form.supplierId}
                >
                  {supplier.name}
                  {supplier.active ? '' : ' — inactive'}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Order reference number"
            htmlFor="order-reference"
            error={fieldError(error, 'referenceNo')}
            hint="Leave blank to generate a reference automatically."
          >
            <input
              id="order-reference"
              className="input"
              value={form.referenceNo}
              onChange={updateForm('referenceNo')}
              placeholder="e.g. ORD-2026-001"
            />
          </Field>
          <Field label="Order date" htmlFor="order-date" required error={fieldError(error, 'orderDate')}>
            <input
              id="order-date"
              type="date"
              className="input"
              value={form.orderDate}
              onChange={updateForm('orderDate')}
            />
          </Field>
          <Field
            label="Expected delivery date"
            htmlFor="order-expected"
            error={fieldError(error, 'expectedDate')}
            hint="Optional."
          >
            <input
              id="order-expected"
              type="date"
              className="input"
              value={form.expectedDate}
              onChange={updateForm('expectedDate')}
            />
          </Field>
        </div>
        <Field label="Notes" htmlFor="order-notes" error={fieldError(error, 'notes')}>
          <textarea
            id="order-notes"
            className="input textarea"
            rows={3}
            value={form.notes}
            onChange={updateForm('notes')}
            placeholder="Optional notes for this order"
          />
        </Field>
      </SectionCard>

      <SectionCard
        title="Order line items"
        description="Ordered quantities must use the lumber type's unit."
        actions={
          <>
            {hasPermission('lumber.manage') ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={openLumberModal}
              >
                <Plus size={16} aria-hidden="true" />
                Add lumber type
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addLine}>
              <Plus size={16} aria-hidden="true" />
              Add line
            </button>
          </>
        }
      >
        <div className="order-lines">
          {lines.map((line, index) => {
            const lumber = lumberById.get(String(line.lumberTypeId));
            return (
              <div className="order-line" key={line.key}>
                <div className="line-number">{index + 1}</div>
                <Field
                  label="Lumber type"
                  required
                  error={fieldError(error, `items.${index}.lumberTypeId`)}
                >
                  <select
                    className="input select"
                    value={line.lumberTypeId}
                    onChange={(event) =>
                      updateLine(line.key, 'lumberTypeId', event.target.value)
                    }
                  >
                    <option value="">Choose lumber</option>
                    {lumberTypes.map((option) => (
                      <option
                        key={option.id}
                        value={option.id}
                        disabled={
                          !option.active && String(option.id) !== String(line.lumberTypeId)
                        }
                      >
                        {option.name}
                        {option.active ? '' : ' — inactive'}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Unit">
                  <div className="input unit-display">
                    {lumber ? `${lumber.unit.name} (${lumber.unit.abbreviation})` : 'Select lumber'}
                  </div>
                </Field>
                <Field
                  label="Ordered quantity"
                  required
                  error={fieldError(error, `items.${index}.quantity`)}
                >
                  <input
                    className="input"
                    type="number"
                    min="0.001"
                    step="0.001"
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, 'quantity', event.target.value)}
                    placeholder="0"
                  />
                </Field>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger line-remove"
                  onClick={() => removeLine(line.key)}
                  disabled={lines.length === 1}
                  title="Remove line"
                  aria-label={`Remove order line ${index + 1}`}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            );
          })}
        </div>

        {unitTotals.length ? (
          <div className="unit-summary">
            <span className="unit-summary-label">Order totals by unit</span>
            {unitTotals.map(([unit, total]) => (
              <span className="unit-chip" key={unit}>
                {unit}: <strong>{formatQty(total)}</strong>
              </span>
            ))}
          </div>
        ) : null}
      </SectionCard>

      <Modal
        open={lumberModalOpen}
        title="Add lumber type"
        description="Create a type and it will be selected on this order."
        onClose={() => {
          if (!lumberBusy) setLumberModalOpen(false);
        }}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setLumberModalOpen(false)}
              disabled={lumberBusy}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="order-lumber-form"
              className="btn btn-primary"
              disabled={lumberBusy}
            >
              {lumberBusy ? 'Creating…' : 'Create lumber type'}
            </button>
          </>
        }
      >
        <form
          id="order-lumber-form"
          className="form-stack"
          onSubmit={createLumberType}
          noValidate
        >
          <FormError error={lumberError} />
          <Field
            label="Lumber name / type"
            htmlFor="order-lumber-name"
            required
            error={fieldError(lumberError, 'name')}
          >
            <input
              id="order-lumber-name"
              className="input"
              value={lumberForm.name}
              onChange={updateLumberForm('name')}
              placeholder="e.g. Mahogany"
              autoFocus
            />
          </Field>
          <Field
            label="Unit of measurement"
            htmlFor="order-lumber-unit"
            required
            error={fieldError(lumberError, 'unitId')}
          >
            <select
              id="order-lumber-unit"
              className="input select"
              value={lumberForm.unitId}
              onChange={updateLumberForm('unitId')}
            >
              <option value="">Choose a unit</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name} ({unit.abbreviation})
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Description"
            htmlFor="order-lumber-description"
            error={fieldError(lumberError, 'description')}
          >
            <textarea
              id="order-lumber-description"
              className="input textarea"
              rows={3}
              value={lumberForm.description}
              onChange={updateLumberForm('description')}
              placeholder="Optional description"
            />
          </Field>
        </form>
      </Modal>

      <div className="form-actions sticky-actions">
        <Link className="btn btn-secondary" to={editing ? `/orders/${id}` : '/orders'}>
          Cancel
        </Link>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Save size={17} aria-hidden="true" />
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Create order'}
        </button>
      </div>
    </form>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, PackagePlus, Save, Wand2 } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import {
  EmptyState,
  ErrorState,
  Field,
  FormError,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatusBadge,
} from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatQty, formatRemaining, todayInput } from '../lib/format.js';

export default function RecordDeliveryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const navigate = useNavigate();
  const toast = useToast();
  const idempotencyKey = useRef(crypto.randomUUID());

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [order, setOrder] = useState(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderError, setOrderError] = useState(null);
  const [form, setForm] = useState({
    deliveryDate: todayInput(),
    referenceNo: '',
    notes: '',
  });
  const [quantities, setQuantities] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api('/orders')
      .then((result) => {
        if (!cancelled) setOrders(result.orders);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      setOrder(null);
      setOrderError(null);
      return;
    }
    setOrderLoading(true);
    setOrderError(null);
    setError(null);
    try {
      const result = await api(`/orders/${orderId}`);
      setOrder(result.order);
      setQuantities(
        Object.fromEntries(result.order.items.map((item) => [String(item.id), '']))
      );
      setForm((current) => ({ ...current, deliveryDate: todayInput() }));
      idempotencyKey.current = crypto.randomUUID();
    } catch (requestError) {
      setOrderError(requestError);
    } finally {
      setOrderLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const updateForm = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const updateQuantity = (orderItemId, value) =>
    setQuantities((current) => ({ ...current, [String(orderItemId)]: value }));

  const fillRemaining = () => {
    if (!order) return;
    setQuantities(
      Object.fromEntries(
        order.items.map((item) => [
          String(item.id),
          item.remainingQty > 0 ? String(item.remainingQty) : '',
        ])
      )
    );
  };

  const enteredTotals = useMemo(() => {
    const totals = new Map();
    if (!order) return [];
    order.items.forEach((item) => {
      const value = Number(quantities[String(item.id)]);
      if (!Number.isFinite(value) || value <= 0) return;
      const current = totals.get(item.unitLabel) || 0;
      totals.set(item.unitLabel, current + value);
    });
    return [...totals.entries()];
  }, [order, quantities]);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!order) return;

    if (!form.deliveryDate) {
      setError({ message: 'Choose a delivery date.', details: [] });
      return;
    }

    const items = [];
    let hasPositive = false;
    for (const item of order.items) {
      const raw = quantities[String(item.id)];
      const value = raw === '' || raw === undefined ? 0 : Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        setError({
          message: 'Received quantities must be numbers equal to zero or greater.',
          details: [],
        });
        return;
      }
      if (Math.abs(value * 1000 - Math.round(value * 1000)) > 1e-6) {
        setError({
          message: 'Quantities can have at most 3 decimal places.',
          details: [],
        });
        return;
      }
      if (value > 0) hasPositive = true;
      items.push({ orderItemId: item.id, quantity: value });
    }

    if (!hasPositive) {
      setError({
        message: 'Enter a received quantity greater than zero on at least one line.',
        details: [],
      });
      return;
    }

    setBusy(true);
    try {
      const result = await api('/deliveries', {
        method: 'POST',
        body: {
          orderId: order.id,
          deliveryDate: form.deliveryDate,
          referenceNo: form.referenceNo || null,
          notes: form.notes,
          idempotencyKey: idempotencyKey.current,
          items,
        },
      });
      if (result.duplicate) {
        toast.info('This delivery was already saved. Showing the existing record.');
      } else {
        toast.success('Delivery recorded.');
      }
      navigate(`/deliveries/${result.delivery.id}`, { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <PageHeader
        title="Record delivery"
        description="Record what actually arrived. Partial deliveries are supported, and every delivery is added to the order's cumulative received quantity."
        actions={
          <Link
            className="btn btn-secondary"
            to={order ? `/orders/${order.id}` : '/deliveries'}
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Cancel
          </Link>
        }
      />

      {!orderId ? (
        <SectionCard
          title="Choose an order"
          description="Select the order this delivery belongs to."
        >
          {ordersLoading ? (
            <LoadingBlock label="Loading orders…" />
          ) : orders.length ? (
            <div className="form-stack">
              <Field label="Order" htmlFor="delivery-order">
                <select
                  id="delivery-order"
                  className="input select"
                  value=""
                  onChange={(event) => {
                    if (event.target.value) setSearchParams({ orderId: event.target.value });
                  }}
                >
                  <option value="">Choose an order</option>
                  {orders.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.referenceNo} — {option.supplierName} (
                      {option.status === 'partial'
                        ? 'partially received'
                        : option.status === 'completed'
                          ? 'completed'
                          : option.status === 'excess'
                            ? 'excess'
                            : 'pending'}
                      )
                    </option>
                  ))}
                </select>
              </Field>
              <p className="hint">
                You can also open an order and choose “Record delivery” from its page.
              </p>
            </div>
          ) : (
            <EmptyState
              icon={PackagePlus}
              title="No orders available"
              message="Create an order first, then record its incoming deliveries."
              action={
                <Link className="btn btn-primary btn-sm" to="/orders">
                  Go to orders
                </Link>
              }
            />
          )}
        </SectionCard>
      ) : null}

      {orderId ? (
        orderLoading ? (
          <LoadingBlock label="Loading order…" />
        ) : orderError ? (
          <ErrorState error={orderError} onRetry={loadOrder} />
        ) : order ? (
          <form className="stack-lg" onSubmit={submit} noValidate>
            <SectionCard>
              <div className="delivery-order-head">
                <div>
                  <span className="detail-label">Order</span>
                  <strong>{order.referenceNo}</strong>
                  <span className="cell-sub">{order.supplierName}</span>
                </div>
                <div>
                  <span className="detail-label">Order date</span>
                  <strong>{formatDate(order.orderDate)}</strong>
                </div>
                <div>
                  <span className="detail-label">Current status</span>
                  <StatusBadge status={order.status} />
                </div>
                <Link className="text-link" to={`/orders/${order.id}`}>
                  View order details
                </Link>
              </div>
              {order.status === 'completed' || order.status === 'excess' ? (
                <div className="inline-warning">
                  This order is already fully received. Any quantity entered now will be recorded
                  as an excess delivery.
                </div>
              ) : null}
            </SectionCard>

            <FormError error={error} />

            <SectionCard title="Delivery details">
              <div className="form-grid two">
                <Field label="Delivery date" htmlFor="delivery-date" required>
                  <input
                    id="delivery-date"
                    type="date"
                    className="input"
                    value={form.deliveryDate}
                    onChange={updateForm('deliveryDate')}
                  />
                </Field>
                <Field
                  label="Delivery note / reference"
                  htmlFor="delivery-reference"
                  hint="Optional."
                >
                  <input
                    id="delivery-reference"
                    className="input"
                    value={form.referenceNo}
                    onChange={updateForm('referenceNo')}
                    placeholder="e.g. DR-1001"
                  />
                </Field>
              </div>
              <Field label="Notes" htmlFor="delivery-notes">
                <textarea
                  id="delivery-notes"
                  className="input textarea"
                  rows={2}
                  value={form.notes}
                  onChange={updateForm('notes')}
                  placeholder="Optional notes about this delivery"
                />
              </Field>
            </SectionCard>

            <SectionCard
              title="Delivered quantities"
              description="Enter the actual quantity received for this delivery. Leave a line at zero if nothing arrived for it."
              actions={
                <button type="button" className="btn btn-secondary btn-sm" onClick={fillRemaining}>
                  <Wand2 size={16} aria-hidden="true" />
                  Fill remaining
                </button>
              }
            >
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Lumber type</th>
                      <th>Unit</th>
                      <th className="num">Ordered</th>
                      <th className="num">Already received</th>
                      <th className="num">Remaining</th>
                      <th className="qty-input-col">Received now</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="cell-primary">{item.lumberName}</td>
                        <td>{item.unitLabel}</td>
                        <td className="num">{formatQty(item.orderedQty)}</td>
                        <td className="num">{formatQty(item.receivedQty)}</td>
                        <td className={`num ${item.remainingQty < 0 ? 'qty-excess' : ''}`}>
                          {formatRemaining(item.remainingQty)}
                        </td>
                        <td className="qty-input-col">
                          <input
                            className="input qty-input"
                            type="number"
                            min="0"
                            step="0.001"
                            inputMode="decimal"
                            value={quantities[String(item.id)] ?? ''}
                            onChange={(event) =>
                              updateQuantity(item.id, event.target.value)
                            }
                            placeholder="0"
                            aria-label={`Received now for ${item.lumberName}`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {enteredTotals.length ? (
                <div className="unit-summary">
                  <span className="unit-summary-label">This delivery by unit</span>
                  {enteredTotals.map(([unit, total]) => (
                    <span className="unit-chip" key={unit}>
                      {unit}: <strong>{formatQty(total)}</strong>
                    </span>
                  ))}
                </div>
              ) : null}
            </SectionCard>

            <div className="form-actions sticky-actions">
              <Link className="btn btn-secondary" to={`/orders/${order.id}`}>
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <Save size={17} aria-hidden="true" />
                {busy ? 'Recording…' : 'Record delivery'}
              </button>
            </div>
          </form>
        ) : null
      ) : null}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  PackageCheck,
  PackagePlus,
  Pencil,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatusBadge,
} from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatDateTime, formatQty, formatRemaining } from '../lib/format.js';

export default function OrderDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api(`/orders/${id}`);
      setOrder(result.order);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingBlock label="Loading order…" />;
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!order) return null;

  return (
    <div className="stack-lg">
      <PageHeader
        title={`Order ${order.referenceNo}`}
        description={`${order.supplierName} · Ordered ${formatDate(order.orderDate)}`}
        actions={
          <>
            <Link className="btn btn-secondary" to="/orders">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to orders
            </Link>
            {order.canEdit && hasPermission('orders.manage') ? (
              <Link className="btn btn-secondary" to={`/orders/${order.id}/edit`}>
                <Pencil size={17} aria-hidden="true" />
                Edit order
              </Link>
            ) : null}
            {hasPermission('deliveries.create') ? (
              <Link className="btn btn-primary" to={`/deliveries/new?orderId=${order.id}`}>
                <PackagePlus size={17} aria-hidden="true" />
                Record delivery
              </Link>
            ) : null}
          </>
        }
      />

      <div className="status-line">
        <StatusBadge status={order.status} />
        {!order.canEdit ? (
          <span className="muted">
            This order has delivery records, so its ordered quantities are locked to protect
            history.
          </span>
        ) : null}
        {order.status === 'completed' ? (
          <span className="muted">All lines are fully received for this order.</span>
        ) : null}
        {order.status === 'excess' ? (
          <span className="muted">
            At least one line received more than ordered. Additional deliveries can still be
            recorded if needed.
          </span>
        ) : null}
      </div>

      <SectionCard>
        <div className="detail-grid">
          <div>
            <span className="detail-label">Supplier</span>
            <strong>{order.supplierName}</strong>
            {order.supplierActive ? null : <span className="cell-sub">Inactive supplier</span>}
          </div>
          <div>
            <span className="detail-label">Order date</span>
            <strong>{formatDate(order.orderDate)}</strong>
          </div>
          <div>
            <span className="detail-label">Expected delivery</span>
            <strong>{formatDate(order.expectedDate)}</strong>
          </div>
          <div>
            <span className="detail-label">Created by</span>
            <strong>{order.createdByName || '—'}</strong>
          </div>
          <div>
            <span className="detail-label">Recorded</span>
            <strong>{formatDateTime(order.createdAt)}</strong>
          </div>
          <div>
            <span className="detail-label">Deliveries</span>
            <strong>{order.deliveries.length}</strong>
          </div>
        </div>
        {order.notes ? (
          <div className="notes-block">
            <span className="detail-label">Notes</span>
            <p>{order.notes}</p>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Ordered versus received"
        description="Received quantities are the cumulative total of all recorded deliveries for each line."
        actions={
          <div className="unit-summary">
            {order.unitTotals.map((total) => (
              <span className="unit-chip" key={total.unitLabel}>
                {total.unitLabel}: <strong>{formatQty(total.receivedQty)}</strong> /{' '}
                {formatQty(total.orderedQty)}
              </span>
            ))}
          </div>
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lumber type</th>
                <th>Unit</th>
                <th className="num">Ordered</th>
                <th className="num">Received</th>
                <th className="num">Remaining</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="cell-primary">{item.lumberName}</td>
                  <td>{item.unitLabel}</td>
                  <td className="num">{formatQty(item.orderedQty)}</td>
                  <td className="num">{formatQty(item.receivedQty)}</td>
                  <td
                    className={`num ${item.remainingQty < 0 ? 'qty-excess' : item.remainingQty > 0 ? 'qty-short' : ''}`}
                  >
                    {formatRemaining(item.remainingQty)}
                  </td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Delivery records"
        description="Every delivery recorded against this order, including voided records kept for history."
        actions={
          hasPermission('deliveries.create') ? (
            <Link className="btn btn-secondary btn-sm" to={`/deliveries/new?orderId=${order.id}`}>
              <Plus size={16} aria-hidden="true" />
              Record delivery
            </Link>
          ) : null
        }
      >
        {order.deliveries.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Delivery date</th>
                  <th>Reference</th>
                  <th>Received by</th>
                  <th>Notes</th>
                  <th>Record</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {order.deliveries.map((delivery) => (
                  <tr key={delivery.id} className={delivery.voided ? 'row-muted' : ''}>
                    <td>{formatDate(delivery.deliveryDate)}</td>
                    <td>{delivery.referenceNo || '—'}</td>
                    <td>{delivery.receivedByName}</td>
                    <td>
                      {delivery.notes || '—'}
                      {delivery.voided ? (
                        <div className="cell-sub">Void reason: {delivery.voidReason}</div>
                      ) : null}
                    </td>
                    <td>
                      <StatusBadge
                        status={delivery.voided ? 'voided' : 'recorded'}
                        label={delivery.voided ? 'Voided' : 'Recorded'}
                      />
                    </td>
                    <td className="actions-col">
                      <Link
                        className="btn btn-secondary btn-sm"
                        to={`/deliveries/${delivery.id}`}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={PackageCheck}
            title="No deliveries yet"
            message="Record the first incoming delivery to start the ordered-versus-received comparison."
            action={
              hasPermission('deliveries.create') ? (
                <Link className="btn btn-primary btn-sm" to={`/deliveries/new?orderId=${order.id}`}>
                  Record first delivery
                </Link>
              ) : null
            }
          />
        )}
      </SectionCard>

      {order.status === 'excess' ? (
        <p className="page-note page-note-danger">
          <ClipboardList size={16} aria-hidden="true" /> One or more lines received more than the
          ordered quantity. Review the delivery records before closing this order.
        </p>
      ) : null}
    </div>
  );
}

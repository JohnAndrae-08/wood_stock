import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, PackageCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  ConfirmDialog,
  ErrorState,
  Field,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatusBadge,
} from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatDateTime, formatQty, formatRemaining } from '../lib/format.js';

export default function DeliveryDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [delivery, setDelivery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [voidOpen, setVoidOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [voidError, setVoidError] = useState(null);
  const [voidBusy, setVoidBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api(`/deliveries/${id}`);
      setDelivery(result.delivery);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const submitVoid = async () => {
    setVoidError(null);
    if (reason.trim().length < 3) {
      setVoidError(new Error('Enter a reason with at least 3 characters.'));
      return;
    }
    setVoidBusy(true);
    try {
      await api(`/deliveries/${id}/void`, {
        method: 'POST',
        body: { reason: reason.trim() },
      });
      toast.success('Delivery voided. It remains visible in history.');
      setVoidOpen(false);
      setReason('');
      load();
    } catch (requestError) {
      setVoidError(requestError);
    } finally {
      setVoidBusy(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading delivery…" />;
  if (error) return <ErrorState error={error} onRetry={load} />;
  if (!delivery) return null;

  return (
    <div className="stack-lg">
      <PageHeader
        title={`Delivery #${delivery.id}`}
        description={`${delivery.supplierName} · ${formatDate(delivery.deliveryDate)}`}
        actions={
          <>
            <Link className="btn btn-secondary" to="/deliveries">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to history
            </Link>
            <Link className="btn btn-secondary" to={`/orders/${delivery.orderId}`}>
              <PackageCheck size={17} aria-hidden="true" />
              View order
            </Link>
            {hasPermission('deliveries.void') && !delivery.voided ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setReason('');
                  setVoidError(null);
                  setVoidOpen(true);
                }}
              >
                <Ban size={17} aria-hidden="true" />
                Void delivery
              </button>
            ) : null}
          </>
        }
      />

      <div className="status-line">
        <StatusBadge
          status={delivery.voided ? 'voided' : 'recorded'}
          label={delivery.voided ? 'Voided' : 'Recorded'}
        />
        <StatusBadge status={delivery.orderStatus} label={`Order: ${delivery.orderStatus}`} />
        <span className="muted">
          {delivery.voided
            ? 'This delivery is kept for history but no longer counts toward received quantities.'
            : 'This delivery counts toward the cumulative received quantity on its order.'}
        </span>
      </div>

      {delivery.voided ? (
        <div className="void-banner">
          <Ban size={20} aria-hidden="true" />
          <div>
            <strong>Voided delivery</strong>
            <p>{delivery.voidReason}</p>
            <span>
              Voided by {delivery.voidedByName || '—'} on {formatDateTime(delivery.voidedAt)}
            </span>
          </div>
        </div>
      ) : null}

      <SectionCard>
        <div className="detail-grid">
          <div>
            <span className="detail-label">Order reference</span>
            <strong>
              <Link className="text-link" to={`/orders/${delivery.orderId}`}>
                {delivery.orderReference}
              </Link>
            </strong>
          </div>
          <div>
            <span className="detail-label">Supplier</span>
            <strong>{delivery.supplierName}</strong>
          </div>
          <div>
            <span className="detail-label">Delivery date</span>
            <strong>{formatDate(delivery.deliveryDate)}</strong>
          </div>
          <div>
            <span className="detail-label">Delivery reference</span>
            <strong>{delivery.referenceNo || '—'}</strong>
          </div>
          <div>
            <span className="detail-label">Received by</span>
            <strong>{delivery.receivedByName}</strong>
          </div>
          <div>
            <span className="detail-label">Recorded</span>
            <strong>{formatDateTime(delivery.createdAt)}</strong>
          </div>
        </div>
        {delivery.notes ? (
          <div className="notes-block">
            <span className="detail-label">Notes</span>
            <p>{delivery.notes}</p>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="Delivered lines"
        description="“Received” is the cumulative quantity across all non-voided deliveries for each order line."
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lumber type</th>
                <th>Unit</th>
                <th className="num">This delivery</th>
                <th className="num">Ordered</th>
                <th className="num">Received to date</th>
                <th className="num">Remaining</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {delivery.items.map((item) => (
                <tr key={item.id}>
                  <td className="cell-primary">{item.lumberName}</td>
                  <td>{item.unitLabel}</td>
                  <td className="num">{formatQty(item.deliveredQty)}</td>
                  <td className="num">{formatQty(item.orderedQty)}</td>
                  <td className="num">{formatQty(item.receivedQty)}</td>
                  <td className={`num ${item.remainingQty < 0 ? 'qty-excess' : ''}`}>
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

      <ConfirmDialog
        open={voidOpen}
        title="Void this delivery?"
        message="The delivery will remain in history with the reason you provide, but its quantities will no longer count toward the order's received total. This is the correction process for a recording mistake."
        confirmLabel="Void delivery"
        tone="danger"
        busy={voidBusy}
        onConfirm={submitVoid}
        onClose={() => setVoidOpen(false)}
      >
        <Field
          label="Reason for voiding"
          htmlFor="void-reason"
          required
          error={voidError?.message}
        >
          <textarea
            id="void-reason"
            className="input textarea"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain what was recorded incorrectly"
          />
        </Field>
      </ConfirmDialog>
    </div>
  );
}

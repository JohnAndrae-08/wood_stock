import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, PackageCheck, PackagePlus, Search } from 'lucide-react';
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
import { formatDate, formatQty, toQuery } from '../lib/format.js';

export default function DeliveriesPage() {
  const { hasPermission } = useAuth();
  const [filters, setFilters] = useState({
    q: '',
    supplierId: '',
    lumberTypeId: '',
    from: '',
    to: '',
    includeVoided: false,
  });
  const [deliveries, setDeliveries] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [lumberTypes, setLumberTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/suppliers?active=all')
      .then((result) => setSuppliers(result.suppliers))
      .catch(() => setSuppliers([]));
    api('/lumber-types?active=all')
      .then((result) => setLumberTypes(result.lumberTypes))
      .catch(() => setLumberTypes([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = toQuery(filters);
      const result = await api(`/deliveries${query ? `?${query}` : ''}`);
      setDeliveries(result.deliveries);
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

  const update = (field) => (event) =>
    setFilters((current) => ({ ...current, [field]: event.target.value }));

  const hasFilters =
    filters.q ||
    filters.supplierId ||
    filters.lumberTypeId ||
    filters.from ||
    filters.to ||
    filters.includeVoided;

  return (
    <div className="stack-lg">
      <PageHeader
        title="Delivery History"
        description="Review incoming deliveries by supplier, order, lumber type, and date. Voided deliveries stay visible but are excluded from received quantities."
        actions={
          hasPermission('deliveries.create') ? (
            <Link className="btn btn-primary" to="/deliveries/new">
              <PackagePlus size={18} aria-hidden="true" />
              Record delivery
            </Link>
          ) : null
        }
      />

      <SectionCard>
        <div className="filters-bar filters-bar-wrap">
          <div className="search-field">
            <Search size={18} aria-hidden="true" />
            <input
              className="input"
              placeholder="Search order or delivery reference"
              value={filters.q}
              onChange={update('q')}
              aria-label="Search deliveries"
            />
          </div>
          <select
            className="input select"
            value={filters.supplierId}
            onChange={update('supplierId')}
            aria-label="Filter by supplier"
          >
            <option value="">All suppliers</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
          <select
            className="input select"
            value={filters.lumberTypeId}
            onChange={update('lumberTypeId')}
            aria-label="Filter by lumber type"
          >
            <option value="">All lumber types</option>
            {lumberTypes.map((lumber) => (
              <option key={lumber.id} value={lumber.id}>
                {lumber.name}
              </option>
            ))}
          </select>
          <div className="date-range">
            <label className="date-label">
              From
              <input type="date" className="input" value={filters.from} onChange={update('from')} />
            </label>
            <label className="date-label">
              To
              <input type="date" className="input" value={filters.to} onChange={update('to')} />
            </label>
          </div>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={filters.includeVoided}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  includeVoided: event.target.checked,
                }))
              }
            />
            Include voided
          </label>
        </div>

        {loading ? <LoadingBlock label="Loading delivery history…" /> : null}
        {error ? <ErrorState error={error} onRetry={load} /> : null}

        {!loading && !error ? (
          deliveries.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Delivery date</th>
                    <th>Order</th>
                    <th>Supplier</th>
                    <th>Delivery reference</th>
                    <th>Received by</th>
                    <th className="num">Lines</th>
                    <th>Order status</th>
                    <th>Record</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map((delivery) => (
                    <tr key={delivery.id} className={delivery.voided ? 'row-muted' : ''}>
                      <td>{formatDate(delivery.deliveryDate)}</td>
                      <td>
                        <Link className="table-link" to={`/deliveries/${delivery.id}`}>
                          {delivery.orderReference}
                        </Link>
                      </td>
                      <td>{delivery.supplierName}</td>
                      <td>{delivery.referenceNo || '—'}</td>
                      <td>{delivery.receivedByName}</td>
                      <td className="num">{formatQty(delivery.lineCount)}</td>
                      <td>
                        <StatusBadge status={delivery.orderStatus} />
                      </td>
                      <td>
                        <StatusBadge
                          status={delivery.voided ? 'voided' : 'recorded'}
                          label={delivery.voided ? 'Voided' : 'Recorded'}
                        />
                        {delivery.voided ? (
                          <div className="cell-sub">{delivery.voidReason}</div>
                        ) : null}
                      </td>
                      <td className="actions-col">
                        <Link
                          className="icon-btn"
                          to={`/deliveries/${delivery.id}`}
                          title="View delivery"
                          aria-label={`View delivery for ${delivery.orderReference}`}
                        >
                          <Eye size={17} />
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
              title={hasFilters ? 'No matching deliveries' : 'No deliveries recorded yet'}
              message={
                hasFilters
                  ? 'Try a different search, filter, or date range.'
                  : 'Record incoming deliveries against orders to build the delivery history.'
              }
              action={
                hasPermission('deliveries.create') ? (
                  <Link className="btn btn-primary btn-sm" to="/deliveries/new">
                    Record a delivery
                  </Link>
                ) : null
              }
            />
          )
        ) : null}
      </SectionCard>
    </div>
  );
}

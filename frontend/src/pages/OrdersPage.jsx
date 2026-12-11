import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Eye, Plus, Search } from 'lucide-react';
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
import { ORDER_STATUS_OPTIONS } from '../lib/constants.js';
import { formatDate, formatQty, toQuery } from '../lib/format.js';

export default function OrdersPage() {
  const { hasPermission } = useAuth();
  const [filters, setFilters] = useState({
    q: '',
    supplierId: '',
    status: 'all',
    from: '',
    to: '',
  });
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/suppliers?active=all')
      .then((result) => setSuppliers(result.suppliers))
      .catch(() => setSuppliers([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = toQuery(filters);
      const result = await api(`/orders${query ? `?${query}` : ''}`);
      setOrders(result.orders);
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

  return (
    <div className="stack-lg">
      <PageHeader
        title="Orders"
        description="Orders record what was requested from each supplier. Received quantities are compared cumulatively across all deliveries."
        actions={
          hasPermission('orders.manage') ? (
            <Link className="btn btn-primary" to="/orders/new">
              <Plus size={18} aria-hidden="true" />
              New order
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
              placeholder="Search order reference or supplier"
              value={filters.q}
              onChange={update('q')}
              aria-label="Search orders"
            />
          </div>
          <select className="input select" value={filters.supplierId} onChange={update('supplierId')} aria-label="Filter by supplier">
            <option value="">All suppliers</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
                {supplier.active ? '' : ' (inactive)'}
              </option>
            ))}
          </select>
          <select className="input select" value={filters.status} onChange={update('status')} aria-label="Filter by status">
            {ORDER_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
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
        </div>

        {loading ? <LoadingBlock label="Loading orders…" /> : null}
        {error ? <ErrorState error={error} onRetry={load} /> : null}

        {!loading && !error ? (
          orders.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order reference</th>
                    <th>Supplier</th>
                    <th>Order date</th>
                    <th>Expected delivery</th>
                    <th className="num">Lines</th>
                    <th className="num">Deliveries</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link className="table-link" to={`/orders/${order.id}`}>
                          {order.referenceNo}
                        </Link>
                      </td>
                      <td>
                        {order.supplierName}
                        {order.supplierActive ? null : (
                          <span className="cell-sub">Inactive supplier</span>
                        )}
                      </td>
                      <td>{formatDate(order.orderDate)}</td>
                      <td>{formatDate(order.expectedDate)}</td>
                      <td className="num">{formatQty(order.itemCount)}</td>
                      <td className="num">{formatQty(order.deliveryCount)}</td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="actions-col">
                        <Link
                          className="icon-btn"
                          to={`/orders/${order.id}`}
                          title="View order"
                          aria-label={`View ${order.referenceNo}`}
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
              icon={ClipboardList}
              title={
                filters.q || filters.supplierId || filters.status !== 'all' || filters.from || filters.to
                  ? 'No matching orders'
                  : 'No orders yet'
              }
              message={
                filters.q || filters.supplierId || filters.status !== 'all' || filters.from || filters.to
                  ? 'Try a different search, supplier, status, or date range.'
                  : 'Create an order to start comparing ordered and received lumber quantities.'
              }
              action={
                hasPermission('orders.manage') ? (
                  <Link className="btn btn-primary btn-sm" to="/orders/new">
                    Create an order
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

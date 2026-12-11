import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  PackagePlus,
  Plus,
  Trees,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionCard,
  StatCard,
  StatusBadge,
} from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatQty } from '../lib/format.js';

export default function DashboardPage() {
  const { hasPermission } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDashboard(await api('/dashboard'));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = dashboard?.cards;
  const totallyEmpty =
    cards && cards.totalOrders === 0 && cards.activeSuppliers === 0 && cards.lumberTypes === 0;

  return (
    <div className="stack-lg">
      <PageHeader
        title="Dashboard"
        description="A quick view of suppliers, orders, deliveries, and quantity differences."
        actions={
          <>
            {hasPermission('deliveries.create') ? (
              <Link className="btn btn-secondary" to="/deliveries/new">
                <PackagePlus size={18} aria-hidden="true" />
                Record delivery
              </Link>
            ) : null}
            {hasPermission('orders.manage') ? (
              <Link className="btn btn-primary" to="/orders/new">
                <Plus size={18} aria-hidden="true" />
                New order
              </Link>
            ) : null}
          </>
        }
      />

      {loading ? <LoadingBlock label="Loading dashboard…" /> : null}
      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {dashboard ? (
        <>
          {totallyEmpty ? (
            <div className="onboarding-banner">
              <div>
                <strong>Start with your lumberyard records.</strong>
                <p>
                  Add suppliers and lumber types first, then create an order and record incoming
                  deliveries. Dashboard figures will come from those saved records.
                </p>
              </div>
              <div className="onboarding-actions">
                {hasPermission('suppliers.manage') ? (
                  <Link className="btn btn-secondary" to="/suppliers">
                    Add suppliers
                  </Link>
                ) : null}
                {hasPermission('lumber.manage') ? (
                  <Link className="btn btn-secondary" to="/lumber-types">
                    Add lumber types
                  </Link>
                ) : null}
                {hasPermission('orders.manage') ? (
                  <Link className="btn btn-primary" to="/orders/new">
                    Create an order
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="stat-grid">
            <StatCard
              label="Active suppliers"
              value={cards.activeSuppliers}
              hint="Available for new orders"
              icon={Truck}
              tone="brand"
              to={hasPermission('suppliers.view') ? '/suppliers' : undefined}
            />
            <StatCard
              label="Lumber types"
              value={cards.lumberTypes}
              hint="Active records"
              icon={Trees}
              tone="wood"
              to={hasPermission('lumber.view') ? '/lumber-types' : undefined}
            />
            <StatCard
              label="Total orders"
              value={cards.totalOrders}
              hint={`${cards.pendingOrders} pending · ${cards.partiallyReceivedOrders} partial`}
              icon={ClipboardList}
              tone="info"
              to={hasPermission('orders.view') ? '/orders' : undefined}
            />
            <StatCard
              label="Recorded deliveries"
              value={cards.totalDeliveries}
              hint="Voided deliveries excluded"
              icon={PackageCheck}
              tone="brand"
              to={hasPermission('deliveries.view') ? '/deliveries' : undefined}
            />
            <StatCard
              label="Completed orders"
              value={cards.completedOrders}
              hint={
                cards.excessOrders
                  ? `${cards.excessOrders} order${cards.excessOrders === 1 ? '' : 's'} with excess`
                  : 'Fully received'
              }
              icon={CheckCircle2}
              tone="success"
              to={hasPermission('orders.view') ? '/orders' : undefined}
            />
            <StatCard
              label="Lines with discrepancies"
              value={cards.discrepancyItems}
              hint={`${cards.shortageItems} shortage · ${cards.excessItems} excess`}
              icon={AlertTriangle}
              tone={cards.discrepancyItems ? 'danger' : 'success'}
              to={hasPermission('reports.view') ? '/reports' : undefined}
            />
          </div>

          <div className="dashboard-grid">
            <SectionCard
              title="Recent orders"
              description="The latest order records saved in the system."
              actions={
                hasPermission('orders.view') ? (
                  <Link className="text-link" to="/orders">
                    View all orders
                  </Link>
                ) : null
              }
            >
              {dashboard.recentOrders.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Reference</th>
                        <th>Supplier</th>
                        <th>Order date</th>
                        <th className="num">Items</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td>
                            <Link className="table-link" to={`/orders/${order.id}`}>
                              {order.referenceNo}
                            </Link>
                          </td>
                          <td>{order.supplierName}</td>
                          <td>{formatDate(order.orderDate)}</td>
                          <td className="num">{formatQty(order.itemCount)}</td>
                          <td>
                            <StatusBadge status={order.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No orders yet"
                  message="Orders you create will appear here with their delivery status."
                  action={
                    hasPermission('orders.manage') ? (
                      <Link className="btn btn-primary btn-sm" to="/orders/new">
                        Create the first order
                      </Link>
                    ) : null
                  }
                />
              )}
            </SectionCard>

            <SectionCard
              title="Recent delivery activity"
              description="Incoming deliveries recorded by receiving staff."
              actions={
                hasPermission('deliveries.view') ? (
                  <Link className="text-link" to="/deliveries">
                    View delivery history
                  </Link>
                ) : null
              }
            >
              {dashboard.recentDeliveries.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Delivery date</th>
                        <th>Order</th>
                        <th>Supplier</th>
                        <th>Received by</th>
                        <th>Record</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.recentDeliveries.map((delivery) => (
                        <tr key={delivery.id}>
                          <td>{formatDate(delivery.deliveryDate)}</td>
                          <td>
                            <Link className="table-link" to={`/deliveries/${delivery.id}`}>
                              {delivery.orderReference}
                            </Link>
                          </td>
                          <td>{delivery.supplierName}</td>
                          <td>{delivery.receivedByName}</td>
                          <td>
                            <StatusBadge
                              status={delivery.voided ? 'voided' : 'recorded'}
                              label={delivery.voided ? 'Voided' : 'Recorded'}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  icon={PackageCheck}
                  title="No deliveries recorded"
                  message="Incoming deliveries will appear here so you can review what was received and when."
                  action={
                    hasPermission('deliveries.create') ? (
                      <Link className="btn btn-primary btn-sm" to="/deliveries/new">
                        Record a delivery
                      </Link>
                    ) : null
                  }
                />
              )}
            </SectionCard>
          </div>

          <p className="page-note">
            Dashboard figures are calculated from saved records. The system compares entered
            quantities only; it cannot physically verify lumber deliveries.
          </p>
        </>
      ) : null}
    </div>
  );
}

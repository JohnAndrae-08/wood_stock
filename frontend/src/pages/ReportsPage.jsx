import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, Printer, RefreshCw } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  SectionCard,
} from '../components/ui.jsx';
import { api, downloadFile } from '../lib/api.js';
import { ITEM_STATUS_OPTIONS } from '../lib/constants.js';
import { formatDate, toQuery } from '../lib/format.js';

const REPORT_TABS = [
  { key: 'orders', label: 'Orders', endpoint: 'orders' },
  { key: 'deliveries', label: 'Deliveries', endpoint: 'deliveries' },
  {
    key: 'comparison',
    label: 'Ordered vs Received',
    endpoint: 'comparison',
    statusFilter: true,
  },
  {
    key: 'discrepancies',
    label: 'Shortage & Excess',
    endpoint: 'discrepancies',
    statusFilter: true,
  },
  { key: 'pending', label: 'Pending Orders', endpoint: 'pending' },
  { key: 'supplier-summary', label: 'Supplier Summary', endpoint: 'supplier-summary' },
];

export default function ReportsPage() {
  const toast = useToast();
  const [tabKey, setTabKey] = useState('orders');
  const [filters, setFilters] = useState({
    from: '',
    to: '',
    supplierId: '',
    status: 'all',
    includeVoided: false,
  });
  const [suppliers, setSuppliers] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const tab = REPORT_TABS.find((item) => item.key === tabKey);

  useEffect(() => {
    api('/suppliers?active=all')
      .then((result) => setSuppliers(result.suppliers))
      .catch(() => setSuppliers([]));
  }, []);

  const buildQuery = useCallback(() => {
    const query = {
      from: filters.from,
      to: filters.to,
      supplierId: filters.supplierId,
    };
    if (tab.statusFilter) query.status = filters.status;
    if (tab.key === 'deliveries' && filters.includeVoided) query.includeVoided = true;
    return toQuery(query);
  }, [filters, tab]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = buildQuery();
      const result = await api(
        `/reports/${tab.endpoint}${query ? `?${query}` : ''}`
      );
      setReport(result);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [buildQuery, tab.endpoint]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (field) => (event) =>
    setFilters((current) => ({ ...current, [field]: event.target.value }));

  const download = async () => {
    setDownloading(true);
    try {
      const query = buildQuery();
      const path = `/reports/${tab.endpoint}?${query ? `${query}&` : ''}format=csv`;
      await downloadFile(
        path,
        `${tab.endpoint}-${new Date().toISOString().slice(0, 10)}.csv`
      );
      toast.success('CSV report downloaded.');
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDownloading(false);
    }
  };

  const supplierName = suppliers.find(
    (supplier) => String(supplier.id) === String(filters.supplierId)
  )?.name;

  const dateRangeText = report?.meta
    ? report.meta.from && report.meta.to
      ? `${formatDate(report.meta.from)} to ${formatDate(report.meta.to)}`
      : report.meta.from
        ? `From ${formatDate(report.meta.from)}`
        : report.meta.to
          ? `Up to ${formatDate(report.meta.to)}`
          : 'All dates'
    : '';

  return (
    <div className="stack-lg">
      <PageHeader
        title="Reports"
        description="Reports are built from saved order and delivery records. Date ranges and units are shown with every report."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => window.print()}
            >
              <Printer size={17} aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={download}
              disabled={downloading || !report}
            >
              <Download size={17} aria-hidden="true" />
              {downloading ? 'Preparing…' : 'Download CSV'}
            </button>
          </>
        }
      />

      <div className="tabs" role="tablist" aria-label="Report types">
        {REPORT_TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tabKey === item.key}
            className={`tab ${tabKey === item.key ? 'active' : ''}`}
            onClick={() => setTabKey(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <SectionCard className="report-filters">
        <div className="filters-bar filters-bar-wrap">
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
                {supplier.active ? '' : ' (inactive)'}
              </option>
            ))}
          </select>
          {tab.statusFilter ? (
            <select
              className="input select"
              value={filters.status}
              onChange={update('status')}
              aria-label="Filter by status"
            >
              {ITEM_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null}
          {tab.key === 'deliveries' ? (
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
          ) : null}
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </SectionCard>

      {loading ? <LoadingBlock label="Building report…" /> : null}
      {error ? <ErrorState error={error} onRetry={load} /> : null}

      {!loading && !error && report ? (
        <SectionCard className="report-sheet">
          <div className="report-head">
            <div>
              <h2>{report.meta.title}</h2>
              <p>
                <strong>Date range:</strong> {dateRangeText}
                {supplierName ? (
                  <>
                    {' '}
                    · <strong>Supplier:</strong> {supplierName}
                  </>
                ) : null}
                {' '}
                · <strong>Generated:</strong> {new Date(report.meta.generatedAt).toLocaleString('en-PH')}
              </p>
              {report.meta.note ? <p className="report-note">{report.meta.note}</p> : null}
            </div>
            <div className="report-count">
              {report.rows.length} row{report.rows.length === 1 ? '' : 's'}
            </div>
          </div>

          {report.rows.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {report.columns.map((column) => (
                      <th
                        key={column.key}
                        className={column.align === 'right' ? 'num' : undefined}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {report.columns.map((column) => (
                        <td
                          key={column.key}
                          className={column.align === 'right' ? 'num' : undefined}
                        >
                          {row[column.key] === null || row[column.key] === undefined || row[column.key] === ''
                            ? '—'
                            : row[column.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No records match this report"
              message="Adjust the date range, supplier, or status filters. Reports only include saved records."
            />
          )}

          <p className="report-footnote">
            Quantities use the unit recorded on each order line. Unlike units are never combined.
            Supplier summaries are based only on the records shown here and do not represent a
            fabricated performance rating.
          </p>
        </SectionCard>
      ) : null}
    </div>
  );
}

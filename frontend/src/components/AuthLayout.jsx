import { CheckCircle2, ClipboardCheck, PackageCheck, Truck } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <section className="auth-brand">
        <div className="auth-brand-inner">
          <div className="brand-lockup">
            <span className="brand-mark brand-mark-lg">W</span>
            <div>
              <strong>WOODSTOCK</strong>
              <span>Lumberyard management</span>
            </div>
          </div>

          <h2>Clear records from supplier to delivery.</h2>
          <p className="auth-lead">
            Organize supplier profiles, lumber orders, incoming deliveries, and the actual
            quantities received — with shortages and excess deliveries made visible.
          </p>

          <ul className="auth-features">
            <li>
              <Truck size={19} aria-hidden="true" />
              <span>Supplier and lumber records in one place</span>
            </li>
            <li>
              <PackageCheck size={19} aria-hidden="true" />
              <span>Partial and multiple deliveries recorded correctly</span>
            </li>
            <li>
              <ClipboardCheck size={19} aria-hidden="true" />
              <span>Ordered versus received quantities, side by side</span>
            </li>
          </ul>

          <div className="auth-disclaimer">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>
              The system compares quantities entered by authorized staff. It cannot physically
              verify the lumber delivered.
            </span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-head">
            <h1>{title}</h1>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {children}
          {footer ? <div className="auth-card-footer">{footer}</div> : null}
        </div>
        <p className="auth-footnote">
          WOODSTOCK · Lumber Inventory, Supplier, and Delivery Management System
        </p>
      </section>
    </div>
  );
}

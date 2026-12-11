# WOODSTOCK

Lumber Inventory, Supplier, and Delivery Management System for a lumberyard.

WOODSTOCK keeps supplier profiles, lumber types, purchase orders, incoming deliveries, and the
ordered-versus-received comparison in one place. The system records quantities entered by
authorized staff and makes shortages and excess deliveries visible; it does not claim to verify
physical deliveries.

## Core features

- Supplier records with contact details, active/inactive status, and order history protection.
- Lumber types with a fixed unit of measurement, descriptions, and safe deactivation.
- Orders with one or more lumber lines, each keeping its own unit and ordered quantity.
- Partial and multiple incoming deliveries recorded against the same order.
- Cumulative ordered-versus-received comparison per order line.
- Automatic line statuses: `pending`, `shortage`, `complete`, and `excess`.
- Automatic order statuses: `pending`, `partial`, `completed`, and `excess`.
- Delivery correction through an owner-only void with a required reason. Voided deliveries stay in
  history but are excluded from received totals.
- Dashboard cards and recent activity built from saved records.
- Six reports with filters, CSV download, and browser printing.
- User management, four roles, and configurable permissions for authorized staff.
- Company profile, measurement units, and self-service password change.
- Responsive React interface and a normalized SQLite database.

## Roles and permissions

| Role | Default access |
| --- | --- |
| Owner / Manager | Every permission. Only owners manage users and settings, and only owners can void deliveries. |
| Inventory Staff | Dashboard, supplier viewing, lumber management, order viewing, delivery viewing, reports. |
| Receiving Personnel | Dashboard, order viewing, delivery viewing, and recording incoming deliveries. |
| Authorized Staff | Dashboard, suppliers, lumber, orders, deliveries, and reports by default. The owner can assign a custom subset of non-owner permissions. |

Owner-only permissions are never assignable to other roles: `users.manage`, `settings.manage`, and
`deliveries.void`. The system always requires at least one active owner account, and an owner cannot
deactivate their own account.

## Technology

- Frontend: React 19, Vite 8, React Router 7, Lucide icons, hand-written responsive CSS.
- Backend: Node.js 24, Express 5, Zod validation, JWT authentication, bcrypt password hashing,
  Helmet, CORS allowlist, login rate limiting, and Morgan logging.
- Database: SQLite through Node's built-in `node:sqlite` module. No external database server is
  required.
- Tests: Vitest and Supertest.

## Requirements

- Node.js 22.5 or newer. Node.js 24 LTS is recommended because the database uses `node:sqlite`.
- npm 10 or newer.
- Windows, macOS, or Linux. The commands below use Windows PowerShell.

## Quick start

1. Install dependencies for the root, backend, and frontend:

   ```powershell
   npm run install:all
   ```

2. Confirm that `backend/.env` exists. This delivered workspace already has one with a generated
   development secret. If you are starting from a fresh copy instead:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Paste the generated value into `backend/.env` as `JWT_SECRET`.

4. Optional: load the demo data, including sample accounts, suppliers, lumber, orders, deliveries,
   a partial delivery, an excess delivery, and a voided delivery:

   ```powershell
   npm run db:seed
   ```

   Seeding is skipped if the database already contains users.

5. Start the API and the Vite development server together:

   ```powershell
   npm run dev
   ```

6. Open the frontend at <http://localhost:5173>. The API runs at <http://localhost:4000>.

If PowerShell blocks the `npm` script wrapper, use `npm.cmd` instead, for example `npm.cmd run dev`.

## Demo accounts

The demo seed creates these accounts. They are for local demonstration only and must not be used in
production.

| Username | Password | Role |
| --- | --- | --- |
| `owner` | `Woodstock#2026` | Owner / Manager |
| `inventory` | `Inventory#2026` | Inventory Staff |
| `receiving` | `Receiving#2026` | Receiving Personnel |
| `staff` | `Staff#2026` | Authorized Staff |

A fresh database with no users shows a one-time owner setup screen. No shared or hard-coded
password is installed by the application itself.

## How quantities are compared

Quantities are stored as integers in thousandths (milli-units), which supports up to three decimal
places without floating-point drift. The API receives and returns normal decimal numbers.

For each order line:

- Received quantity = the sum of that line's quantities across all non-voided deliveries.
- Remaining quantity = ordered quantity minus received quantity.
- A negative remaining quantity means an excess delivery.

Line status rules:

- `pending`: no quantity has been received.
- `shortage`: received is greater than zero but less than ordered.
- `complete`: received equals ordered.
- `excess`: received is greater than ordered.

Order status rules:

- `pending`: no line has received quantity.
- `partial`: some quantity has been received but not every line is complete.
- `completed`: every line is complete.
- `excess`: at least one line has an excess.

Quantities with different units are never combined. Unit totals are shown per unit.

Orders become read-only once any delivery exists, including a voided delivery, to protect history.
To correct a mistaken delivery, an owner voids it with a reason and then the order can be edited
safely.

## Reports

The Reports page provides:

1. Orders report.
2. Delivery history report.
3. Ordered versus received comparison.
4. Shortage and excess report.
5. Pending and partially received orders.
6. Supplier delivery summary.

Reports accept date ranges and supplier filters where relevant. The comparison and discrepancy
reports also accept a line-status filter. Every report can be downloaded as CSV or printed. Reports
are built only from saved records; supplier summaries are operational counts, not a fabricated
supplier rating.

## Project structure

```text
woodstock/
  package.json                 Root scripts for install, dev, test, build, and start
  README.md
  backend/
    .env.example               Environment template
    src/
      app.js                   Express app, security middleware, static frontend serving
      index.js                 API entry point
      config.js                Environment and path configuration
      db/
        schema.sql             Tables, views, and indexes
        index.js               Database connection, transactions, defaults
        migrate.js             Schema readiness check
        seed.js                Demo data
        reset.js               Local database removal
      routes/                  Setup, auth, users, suppliers, lumber, units, orders,
                               deliveries, reports, dashboard, settings
      services/                Business rules and SQL operations
      validators/schemas.js    Zod request validation
      middleware/              Authentication, authorization, validation, errors, rate limiting
      lib/                     Quantity, date, permission, CSV, and HTTP helpers
    test/api.test.js           End-to-end API acceptance tests
  frontend/
    src/
      main.jsx                 React entry point
      App.jsx                  Routes and permission guards
      styles.css               Responsive application and print styles
      components/              App shell, auth layout, route guard, shared UI
      context/                 Authentication and toast providers
      lib/                     API client, formatting, constants
      pages/                   Login, setup, dashboard, suppliers, lumber, orders,
                               deliveries, reports, users, settings
    vite.config.js             Development server and API proxy
```

## API overview

All request and response bodies are JSON unless a report is downloaded as CSV. Authenticated
requests use `Authorization: Bearer <token>`.

| Area | Endpoints |
| --- | --- |
| Setup | `GET /api/setup/status`, `POST /api/setup/owner` |
| Auth | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/auth/change-username` |
| Users | `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id`, `POST /api/users/:id/reset-password` |
| Suppliers | `GET /api/suppliers`, `POST /api/suppliers`, `PATCH /api/suppliers/:id` |
| Lumber types | `GET /api/lumber-types`, `POST /api/lumber-types`, `PATCH /api/lumber-types/:id` |
| Units | `GET /api/units`, `POST /api/units`, `PATCH /api/units/:id` |
| Orders | `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, `PATCH /api/orders/:id` |
| Deliveries | `GET /api/deliveries`, `GET /api/deliveries/:id`, `POST /api/deliveries`, `POST /api/deliveries/:id/void` |
| Reports | `GET /api/reports/orders`, `/deliveries`, `/comparison`, `/discrepancies`, `/pending`, `/supplier-summary` |
| Dashboard | `GET /api/dashboard` |
| Settings | `GET /api/settings`, `PATCH /api/settings` |
| Health | `GET /api/health` |

Report endpoints accept `from`, `to`, and `supplierId`; comparison endpoints also accept `status`.
Add `format=csv` to download a report. Delivery creation requires a client-generated
`idempotencyKey` so a retried submission does not create a duplicate delivery.

## Database

The default database file is `backend/data/woodstock.db` and is created automatically when the API
starts. The schema is in `backend/src/db/schema.sql`.

Main tables:

- `users`: account, role, hashed password, permissions, and active status.
- `units`: measurement unit names and abbreviations.
- `suppliers`: supplier profile and active status.
- `lumber_types`: lumber name, description, unit, and active status.
- `orders`: supplier, reference number, dates, notes, creator, and timestamps.
- `order_items`: ordered line with snapshotted lumber name, unit label, and ordered quantity.
- `deliveries`: delivery date, reference, notes, receiver, creator, void details, and idempotency key.
- `delivery_items`: delivered quantity per order line.
- `settings`: application settings such as the company name.

Database scripts:

```powershell
npm run db:migrate   # confirm the schema and show available units
npm run db:seed      # insert demo data only when no users exist
npm run db:reset     # remove the local database file
```

`db:reset` is destructive to the local database. Run it only when you intend to rebuild the demo
environment, then run `npm run db:seed`.

## Testing

Run the API acceptance tests from the repository root:

```powershell
npm test
```

The suite covers setup and login, authentication failures, role permissions, supplier and lumber
creation, multi-line orders, partial and multiple deliveries, excess deliveries, voided deliveries,
idempotency, invalid and all-zero deliveries, order locking, deactivated records in history,
reports, CSV output, dashboard totals, and settings. Current result: 22 passing tests.

Build the production frontend with:

```powershell
npm run build
```

The build output is written to `frontend/dist`.

## Production run

1. Set a strong `JWT_SECRET` and `NODE_ENV=production` in `backend/.env`.
2. Set `SERVE_CLIENT=true` so Express serves the built frontend.
3. Build the frontend with `npm run build`.
4. Start the backend with `npm start`.
5. Open <http://localhost:4000>.

For a real deployment, put the application behind HTTPS, restrict network access, back up
`backend/data/woodstock.db` regularly, and use a long random JWT secret that is never committed.

## Assumptions and client questions

The delivered core module intentionally excludes stock-on-hand/inventory tracking until the client
confirms how inventory is measured, counted, and updated. Pricing, accounting, purchase-order
approval, payroll, barcodes, and multi-branch stock are out of scope for this version.

Items to confirm with the client:

1. Is stock-on-hand tracking required? If yes, how is lumber counted, in what unit, and when is the
   balance updated?
2. Which units of measurement are officially used, and are up to three decimal places sufficient?
3. Should orders be manually numbered, automatically numbered, or follow an existing format?
4. Is one lumberyard location enough, or is multi-branch stock needed?
5. Which exact reports and CSV columns are required for daily operations and management review?
6. Does the owner approve the default role-permission matrix, especially the configurable
   authorized-staff role?
7. What is the required backup and retention policy for delivery history and voided records?

## Security notes

- Passwords are hashed with bcrypt; plain passwords are never stored.
- Authentication uses signed JWTs with a configurable expiry.
- All SQL uses prepared statements with bound parameters.
- Requests are validated with Zod before reaching business logic.
- Login attempts are rate limited.
- Helmet adds security headers and CORS is restricted to configured client origins.
- Login failures do not reveal whether a username exists.
- Error responses do not expose stack traces in normal operation.
- The real `backend/.env` file is ignored by Git; only `.env.example` is committed.

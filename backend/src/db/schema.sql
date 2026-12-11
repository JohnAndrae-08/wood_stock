PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL COLLATE NOCASE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'inventory_staff', 'receiving_personnel', 'authorized_staff')),
  permissions TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

CREATE TABLE IF NOT EXISTS units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE,
  abbreviation TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_units_name ON units (name);

CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE,
  contact_person TEXT,
  phone TEXT,
  address TEXT,
  notes TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_suppliers_name_active
  ON suppliers (name COLLATE NOCASE) WHERE active = 1;

CREATE TABLE IF NOT EXISTS lumber_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE,
  description TEXT,
  unit_id INTEGER NOT NULL REFERENCES units (id) ON DELETE RESTRICT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_lumber_types_name_unit_active
  ON lumber_types (name COLLATE NOCASE, unit_id) WHERE active = 1;
CREATE INDEX IF NOT EXISTS idx_lumber_types_unit ON lumber_types (unit_id);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference_no TEXT NOT NULL COLLATE NOCASE,
  supplier_id INTEGER NOT NULL REFERENCES suppliers (id) ON DELETE RESTRICT,
  order_date TEXT NOT NULL,
  expected_date TEXT,
  notes TEXT,
  created_by INTEGER NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_reference ON orders (reference_no);
CREATE INDEX IF NOT EXISTS idx_orders_supplier_date ON orders (supplier_id, order_date);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders (order_date);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  lumber_type_id INTEGER NOT NULL REFERENCES lumber_types (id) ON DELETE RESTRICT,
  lumber_name TEXT NOT NULL,
  unit_id INTEGER NOT NULL REFERENCES units (id) ON DELETE RESTRICT,
  unit_label TEXT NOT NULL,
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli > 0),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_lumber ON order_items (lumber_type_id);

CREATE TABLE IF NOT EXISTS deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders (id) ON DELETE RESTRICT,
  delivery_date TEXT NOT NULL,
  reference_no TEXT,
  notes TEXT,
  received_by INTEGER NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL,
  voided_at TEXT,
  voided_by INTEGER REFERENCES users (id) ON DELETE RESTRICT,
  void_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_deliveries_idempotency ON deliveries (idempotency_key);
CREATE INDEX IF NOT EXISTS idx_deliveries_order ON deliveries (order_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_date ON deliveries (delivery_date);
CREATE INDEX IF NOT EXISTS idx_deliveries_received_by ON deliveries (received_by);

CREATE TABLE IF NOT EXISTS delivery_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  delivery_id INTEGER NOT NULL REFERENCES deliveries (id) ON DELETE CASCADE,
  order_item_id INTEGER NOT NULL REFERENCES order_items (id) ON DELETE RESTRICT,
  quantity_milli INTEGER NOT NULL CHECK (quantity_milli >= 0),
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_items_unique
  ON delivery_items (delivery_id, order_item_id);
CREATE INDEX IF NOT EXISTS idx_delivery_items_order_item ON delivery_items (order_item_id);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS order_item_received AS
SELECT
  oi.id AS order_item_id,
  oi.order_id AS order_id,
  oi.quantity_milli AS ordered_milli,
  COALESCE(
    SUM(CASE WHEN d.voided_at IS NULL THEN di.quantity_milli ELSE 0 END),
    0
  ) AS received_milli
FROM order_items oi
LEFT JOIN delivery_items di ON di.order_item_id = oi.id
LEFT JOIN deliveries d ON d.id = di.delivery_id
GROUP BY oi.id;

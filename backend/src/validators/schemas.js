import { z } from 'zod';
import { isValidDateOnly } from '../lib/dates.js';
import { hasValidPrecision } from '../lib/quantities.js';
import { ROLE_LABELS } from '../lib/permissions.js';

export const USER_ROLES = Object.keys(ROLE_LABELS);

const requiredText = (min, max, label) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const optionalText = (max, label) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z
      .string({ error: `${label} must be text.` })
      .trim()
      .max(max, `${label} must be ${max} characters or fewer.`)
      .nullable()
      .optional()
  );

const optionalQueryText = (max) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max).optional()
  );

const id = (label = 'Selection') =>
  z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce
      .number({ error: `${label} is required.` })
      .int(`${label} is invalid.`)
      .positive(`${label} is invalid.`)
  );

const optionalId = (label = 'Selection') =>
  z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce.number().int(`${label} is invalid.`).positive(`${label} is invalid.`).optional()
  );

const dateOnly = (label = 'Date') =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .refine(isValidDateOnly, `${label} must be a valid date (YYYY-MM-DD).`);

const optionalDate = (label = 'Date') =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z
      .string()
      .trim()
      .refine(isValidDateOnly, `${label} must be a valid date (YYYY-MM-DD).`)
      .nullable()
      .optional()
  );

const quantity = (label, { allowZero = false } = {}) =>
  z.any().transform((value, ctx) => {
    if (typeof value === 'string' && value.trim() === '') {
      ctx.addIssue({ code: 'custom', message: `${label} is required.` });
      return z.NEVER;
    }
    const number = typeof value === 'string' ? Number(value.trim()) : Number(value);
    if (!Number.isFinite(number)) {
      ctx.addIssue({ code: 'custom', message: `${label} must be a number.` });
      return z.NEVER;
    }
    if (number < 0) {
      ctx.addIssue({ code: 'custom', message: `${label} cannot be negative.` });
      return z.NEVER;
    }
    if (!allowZero && number <= 0) {
      ctx.addIssue({ code: 'custom', message: `${label} must be greater than zero.` });
      return z.NEVER;
    }
    if (!hasValidPrecision(number)) {
      ctx.addIssue({
        code: 'custom',
        message: `${label} can have at most 3 decimal places.`,
      });
      return z.NEVER;
    }
    return number;
  });

const password = z
  .string({ error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be 128 characters or fewer.');

const username = z
  .string({ error: 'Username is required.' })
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(32, 'Username must be 32 characters or fewer.')
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    'Username may use letters, numbers, dots, underscores, and hyphens only.'
  );

const permissionsArray = z.array(z.string()).max(50).optional();

const activeFilter = z.preprocess(
  (value) => (value === undefined || value === '' ? 'all' : value),
  z.enum(['all', '1', '0']).default('all')
);

const booleanFlag = z.preprocess((value) => {
  if (value === true || value === 'true' || value === '1' || value === 1) return true;
  if (value === false || value === 'false' || value === '0' || value === 0) return false;
  return value;
}, z.boolean().optional());

export const setupOwnerSchema = z.object({
  fullName: requiredText(2, 120, 'Full name'),
  username,
  password,
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: password,
});

export const changeUsernameSchema = z.object({
  username,
});

export const userCreateSchema = z.object({
  fullName: requiredText(2, 120, 'Full name'),
  username,
  password,
  role: z.enum(USER_ROLES, { error: 'Choose a valid role.' }),
  permissions: permissionsArray,
});

export const userUpdateSchema = z.object({
  fullName: requiredText(2, 120, 'Full name').optional(),
  role: z.enum(USER_ROLES, { error: 'Choose a valid role.' }).optional(),
  permissions: permissionsArray,
  active: booleanFlag,
});

export const resetPasswordSchema = z.object({ password });

export const supplierCreateSchema = z.object({
  name: requiredText(2, 120, 'Supplier name'),
  contactPerson: optionalText(120, 'Contact person'),
  phone: optionalText(40, 'Phone number'),
  address: optionalText(255, 'Address'),
  notes: optionalText(1000, 'Notes'),
});

export const supplierUpdateSchema = supplierCreateSchema.partial().extend({
  active: booleanFlag,
});

export const unitCreateSchema = z.object({
  name: requiredText(1, 40, 'Unit name'),
  abbreviation: requiredText(1, 12, 'Unit abbreviation'),
});

export const unitUpdateSchema = unitCreateSchema.partial().extend({
  active: booleanFlag,
});

export const lumberCreateSchema = z.object({
  name: requiredText(2, 120, 'Lumber name'),
  description: optionalText(500, 'Description'),
  unitId: id('Unit of measurement'),
});

export const lumberUpdateSchema = lumberCreateSchema.partial().extend({
  active: booleanFlag,
});

const orderItemSchema = z.object({
  lumberTypeId: id('Lumber type'),
  quantity: quantity('Ordered quantity'),
});

const orderBodySchema = z
  .object({
    referenceNo: optionalText(60, 'Order reference'),
    supplierId: id('Supplier'),
    orderDate: dateOnly('Order date'),
    expectedDate: optionalDate('Expected delivery date'),
    notes: optionalText(1000, 'Notes'),
    items: z.array(orderItemSchema).min(1, 'Add at least one order line.').max(100),
  })
  .superRefine((data, ctx) => {
    if (data.expectedDate && data.expectedDate < data.orderDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['expectedDate'],
        message: 'Expected delivery date cannot be before the order date.',
      });
    }
    const seen = new Set();
    data.items.forEach((item, index) => {
      if (seen.has(item.lumberTypeId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['items', index, 'lumberTypeId'],
          message: 'This lumber type is already on the order.',
        });
      }
      seen.add(item.lumberTypeId);
    });
  });

export const orderCreateSchema = orderBodySchema;
export const orderUpdateSchema = orderBodySchema;

const deliveryItemSchema = z.object({
  orderItemId: id('Order line'),
  quantity: quantity('Received quantity', { allowZero: true }),
});

export const deliveryCreateSchema = z
  .object({
    orderId: id('Order'),
    deliveryDate: dateOnly('Delivery date'),
    referenceNo: optionalText(60, 'Delivery reference'),
    notes: optionalText(1000, 'Notes'),
    idempotencyKey: requiredText(8, 100, 'Idempotency key'),
    items: z.array(deliveryItemSchema).min(1, 'Add at least one delivery line.').max(100),
  })
  .superRefine((data, ctx) => {
    const seen = new Set();
    data.items.forEach((item, index) => {
      if (seen.has(item.orderItemId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['items', index, 'orderItemId'],
          message: 'This order line appears more than once.',
        });
      }
      seen.add(item.orderItemId);
    });
    if (!data.items.some((item) => item.quantity > 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['items'],
        message: 'Enter a received quantity greater than zero on at least one line.',
      });
    }
  });

export const voidDeliverySchema = z.object({
  reason: requiredText(3, 500, 'Void reason'),
});

const rangeFilters = {
  from: optionalDate('From date'),
  to: optionalDate('To date'),
  supplierId: optionalId('Supplier'),
};

const validRange = (data, ctx) => {
  if (data.from && data.to && data.from > data.to) {
    ctx.addIssue({
      code: 'custom',
      path: ['to'],
      message: 'The end date cannot be before the start date.',
    });
  }
};

export const supplierListQuery = z.object({
  q: optionalQueryText(120),
  active: activeFilter,
});

export const lumberListQuery = z.object({
  q: optionalQueryText(120),
  active: activeFilter,
  unitId: optionalId('Unit'),
});

export const unitListQuery = z.object({ active: activeFilter });

export const orderListQuery = z
  .object({
    q: optionalQueryText(120),
    supplierId: optionalId('Supplier'),
    status: z.preprocess(
      (value) => (value === undefined || value === '' ? 'all' : value),
      z.enum(['all', 'pending', 'partial', 'completed', 'excess']).default('all')
    ),
    from: optionalDate('From date'),
    to: optionalDate('To date'),
  })
  .superRefine(validRange);

export const deliveryListQuery = z
  .object({
    q: optionalQueryText(120),
    supplierId: optionalId('Supplier'),
    lumberTypeId: optionalId('Lumber type'),
    from: optionalDate('From date'),
    to: optionalDate('To date'),
    includeVoided: booleanFlag,
  })
  .superRefine(validRange);

export const comparisonQuery = z
  .object({
    ...rangeFilters,
    status: z.preprocess(
      (value) => (value === undefined || value === '' ? 'all' : value),
      z.enum(['all', 'pending', 'shortage', 'complete', 'excess']).default('all')
    ),
  })
  .superRefine(validRange);

export const reportQuery = z
  .object({ ...rangeFilters, includeVoided: booleanFlag })
  .superRefine(validRange);

export const supplierSummaryQuery = z
  .object({
    from: optionalDate('From date'),
    to: optionalDate('To date'),
    supplierId: optionalId('Supplier'),
  })
  .superRefine(validRange);

export const settingsUpdateSchema = z.object({
  companyName: requiredText(2, 120, 'Company name'),
});

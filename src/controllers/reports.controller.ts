import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  customerOutstandingReport,
  deliveryTrackingReport,
  importProcurementReport,
  inventoryValuation,
  lowStockReport,
  movementReport,
} from '../services/reports.service.js';
import { success } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';

const reportQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    warehouseId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
  })
  .strict();

const reportExportQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    warehouseId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
  })
  .strict();

const importReportQuerySchema = reportQuerySchema
  .omit({ productId: true })
  .extend({
    status: z
      .enum([
        'DRAFT',
        'SUBMITTED',
        'APPROVED',
        'PARTIALLY_RECEIVED',
        'FULLY_RECEIVED',
        'CANCELLED',
        'REJECTED',
        'CLOSED',
      ])
      .optional(),
  });

const deliveryReportQuerySchema = reportQuerySchema
  .omit({ productId: true })
  .extend({
    status: z.enum(['IN_TRANSIT', 'DELIVERED', 'FAILED']).optional(),
  });

function applyManagerScope<T extends { warehouseId?: string }>(
  req: Parameters<RequestHandler>[0],
  query: T,
): T {
  if (req.auth!.roleName !== 'Manager') return query;
  const assignedIds = req.auth!.warehouses.map(({ id }) => id);
  if (query.warehouseId && !assignedIds.includes(query.warehouseId)) {
    throw new AppError('Warehouse is outside your assigned scope', 403, 'FORBIDDEN');
  }
  if (!query.warehouseId && assignedIds.length === 1) {
    query.warehouseId = assignedIds[0];
  }
  return query;
}

export const valuation: RequestHandler = async (req, res) => {
  const query = applyManagerScope(req, reportQuerySchema.parse(req.query));
  success(
    res,
    'Inventory valuation report retrieved',
    await inventoryValuation(
      req.auth!.organizationId,
      query,
    ),
  );
};

export const movements: RequestHandler = async (req, res) => {
  const query = applyManagerScope(req, reportQuerySchema.parse(req.query));
  success(
    res,
    'Inventory movement report retrieved',
    await movementReport(
      req.auth!.organizationId,
      query,
    ),
  );
};

export const lowStock: RequestHandler = async (req, res) => {
  const query = applyManagerScope(req, reportQuerySchema.parse(req.query));
  success(
    res,
    'Low-stock report retrieved',
    await lowStockReport(
      req.auth!.organizationId,
      query,
    ),
  );
};

export const imports: RequestHandler = async (req, res) => {
  const query = applyManagerScope(
    req,
    importReportQuerySchema.parse(req.query),
  );
  success(
    res,
    'Import procurement report retrieved',
    await importProcurementReport(
      req.auth!.organizationId,
      query,
    ),
  );
};

export const deliveries: RequestHandler = async (req, res) => {
  const query = applyManagerScope(
    req,
    deliveryReportQuerySchema.parse(req.query),
  );
  success(
    res,
    'Delivery tracking report retrieved',
    await deliveryTrackingReport(
      req.auth!.organizationId,
      query,
    ),
  );
};

export const exportMovements: RequestHandler = async (req, res) => {
  if (!req.auth!.permissions.includes('reports.export')) {
    throw new AppError('You do not have permission to export reports', 403, 'FORBIDDEN');
  }
  const { format: formatValue, ...reportFilters } = req.query;
  const format = String(formatValue ?? 'csv').toLowerCase();
  if (format !== 'csv') {
    throw new AppError(
      'CSV export is currently supported',
      400,
      'INVALID_EXPORT_FORMAT',
    );
  }
  const query = applyManagerScope(
    req,
    reportExportQuerySchema.parse(reportFilters),
  );
  const report = await movementReport(req.auth!.organizationId, {
    ...query,
    page: 1,
    pageSize: 10000,
  });
  const headers = [
    'Product',
    'Quantity',
    'Source Location',
    'Destination Location',
    'Movement Type',
    'Date and Time',
    'Reference Number',
    'Performed By',
  ];
  const escape = (value: unknown) =>
    `"${String(value ?? '').replaceAll('"', '""')}"`;
  const rows = report.data.map((row) =>
    [
      row.product.name,
      row.quantity.toString(),
      row.sourceLocation?.name ?? '',
      row.destinationLocation?.name ?? '',
      row.type,
      row.createdAt.toISOString(),
      row.referenceNumber,
      row.performedBy ? row.performedBy.fullName : '',
    ]
      .map(escape)
      .join(','),
  );
  res
    .attachment('inventory-movement-report.csv')
    .type('text/csv')
    .send([headers.map(escape).join(','), ...rows].join('\r\n'));
};

export const customerOutstanding: RequestHandler = async (req, res) => {
  success(
    res,
    'Customer outstanding balances report retrieved',
    await customerOutstandingReport(
      req.auth!.organizationId,
      reportQuerySchema
        .omit({ warehouseId: true, productId: true })
        .parse(req.query),
    ),
  );
};

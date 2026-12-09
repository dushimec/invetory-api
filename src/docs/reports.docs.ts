const auth = [{ bearerAuth: [] }];
const reportFilters = [
  {
    in: 'query',
    name: 'page',
    schema: { type: 'integer', minimum: 1, default: 1 },
  },
  {
    in: 'query',
    name: 'pageSize',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  },
  {
    in: 'query',
    name: 'from',
    description: 'Inclusive date/time filter for the report period.',
    schema: { type: 'string', format: 'date-time' },
  },
  {
    in: 'query',
    name: 'to',
    description: 'Inclusive timestamp filter for movements only.',
    schema: { type: 'string', format: 'date-time' },
  },
  {
    in: 'query',
    name: 'warehouseId',
    schema: { type: 'string', format: 'uuid' },
  },
  {
    in: 'query',
    name: 'productId',
    schema: { type: 'string', format: 'uuid' },
  },
];

export const reportPaths = {
  '/dashboard': {
    get: {
      tags: ['Reports'],
      security: auth,
      summary: 'Get the Mwendo Traders inventory and delivery dashboard',
      responses: {
        '200': {
          description:
            'Product/warehouse counts, open orders, low-stock count, available quantity, inventory value, currency, in-transit and overdue deliveries',
        },
      },
    },
  },
  '/reports/inventory-valuation': {
    get: {
      tags: ['Reports'],
      security: auth,
      summary: 'Get the current on-hand inventory valuation snapshot',
      description:
        'Uses current moving-average cost. Historical valuation is not supported; from/to filters are rejected.',
      parameters: reportFilters.filter(
        (item) => !['from', 'to'].includes(item.name),
      ),
      responses: {
        '200': {
          description: 'Paginated balances and total/page valuation summaries',
        },
        '400': { $ref: '#/components/responses/BadRequest' },
      },
    },
  },
  '/reports/inventory-movements': {
    get: {
      tags: ['Reports'],
      security: auth,
      summary: 'Report inventory movements by period, warehouse, and product',
      description:
        'A Manager may only filter by an assigned warehouse. With one assignment, the API applies it automatically; with multiple assignments, provide warehouseId to select the warehouse. Each row includes product, absolute quantity, source and destination location where applicable, movement type, timestamp, reference, and performing user. Non-transfer movements show the relevant location on the source or destination side.',
      parameters: reportFilters,
      responses: {
        '200': {
          description:
            'Paginated movement rows with product, quantity, sourceLocation, destinationLocation, type, createdAt, referenceNumber, and performedBy fields, plus per-type count/net-quantity summary',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  message: { type: 'string' },
                  data: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            product: {
                              type: 'object',
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                sku: { type: 'string' },
                                name: { type: 'string' },
                              },
                            },
                            quantity: {
                              $ref: '#/components/schemas/DecimalQuantity',
                            },
                            sourceLocation: {
                              type: 'object',
                              nullable: true,
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                code: { type: 'string' },
                                name: { type: 'string' },
                              },
                            },
                            destinationLocation: {
                              type: 'object',
                              nullable: true,
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                code: { type: 'string' },
                                name: { type: 'string' },
                              },
                            },
                            type: { type: 'string' },
                            createdAt: { type: 'string', format: 'date-time' },
                            referenceNumber: { type: 'string' },
                            performedBy: {
                              type: 'object',
                              nullable: true,
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                fullName: { type: 'string' },
                                email: { type: 'string', format: 'email' },
                              },
                            },
                          },
                        },
                      },
                      summary: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            type: { type: 'string' },
                            count: { type: 'integer', minimum: 0 },
                            netQuantity: {
                              $ref: '#/components/schemas/DecimalSignedQuantity',
                            },
                          },
                        },
                      },
                      meta: { $ref: '#/components/schemas/PageMeta' },
                    },
                  },
                },
              },
            },
          },
        },
        '400': { $ref: '#/components/responses/BadRequest' },
        '403': { $ref: '#/components/responses/Forbidden' },
      },
    },
  },
  '/reports/inventory-movements/export': {
    get: {
      tags: ['Reports'],
      security: auth,
      summary: 'Download the inventory movement report as CSV',
      description:
        'Requires reports.view and reports.export. A Manager may select only an assigned warehouse; with one assignment, the API applies it automatically. Include warehouseId when multiple warehouses are assigned. CSV is the only supported export format; up to 10,000 matching movements are included.',
      parameters: [
        {
          in: 'query',
          name: 'format',
          description: 'CSV is the only currently supported format.',
          schema: { type: 'string', enum: ['csv'], default: 'csv' },
        },
        ...reportFilters.filter(
          (item) => !['page', 'pageSize'].includes(item.name),
        ),
      ],
      responses: {
        '200': {
          description: 'CSV attachment with movement report rows',
          headers: {
            'Content-Disposition': {
              schema: { type: 'string' },
              description: 'Attachment filename: inventory-movement-report.csv',
            },
          },
          content: {
            'text/csv': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
        '400': { $ref: '#/components/responses/BadRequest' },
        '403': { $ref: '#/components/responses/Forbidden' },
      },
    },
  },
  '/reports/low-stock': {
    get: {
      tags: ['Reports'],
      security: auth,
      summary: 'List balance locations at or below the product reorder level',
      parameters: reportFilters.filter(
        (item) => !['from', 'to'].includes(item.name),
      ),
      responses: {
        '200': {
          description:
            'Paginated low-stock rows using available quantity (onHand minus reserved)',
        },
      },
    },
  },
  '/reports/imports': {
    get: {
      tags: ['Reports', 'Purchasing'],
      security: auth,
      summary:
        'Review import purchase orders, shipment references and landed costs',
      description: 'from/to filter the purchase-order creation date.',
      parameters: [
        ...reportFilters.filter((item) => item.name !== 'productId'),
        {
          in: 'query',
          name: 'status',
          schema: {
            type: 'string',
            enum: [
              'DRAFT',
              'SUBMITTED',
              'APPROVED',
              'PARTIALLY_RECEIVED',
              'FULLY_RECEIVED',
              'CANCELLED',
              'REJECTED',
              'CLOSED',
            ],
          },
        },
      ],
      responses: {
        '200': {
          description:
            'Paginated import orders with source-currency totals and base-currency summaries grouped by purchase currency',
        },
        '400': { $ref: '#/components/responses/BadRequest' },
      },
    },
  },
  '/reports/deliveries': {
    get: {
      tags: ['Reports', 'Delivery'],
      security: auth,
      summary: 'Track sales deliveries, delivery status and overdue ETAs',
      description: 'from/to filter the estimated delivery time.',
      parameters: [
        ...reportFilters.filter((item) => item.name !== 'productId'),
        {
          in: 'query',
          name: 'status',
          schema: {
            type: 'string',
            enum: ['IN_TRANSIT', 'DELIVERED', 'FAILED'],
          },
        },
      ],
      responses: {
        '200': {
          description:
            'Paginated dispatched orders with carrier/tracking details, status counts and overdue count',
        },
      },
    },
  },
  '/reports/customer-outstanding': {
    get: {
      tags: ['Reports', 'Sales'],
      security: auth,
      summary: 'List customer sales orders with outstanding balances',
      description:
        'Outstanding is calculated as the order total minus recorded payments. Cancelled orders are excluded.',
      parameters: reportFilters.filter(
        (item) => !['warehouseId', 'productId'].includes(item.name),
      ),
      responses: {
        '200': {
          description:
            'Paginated customer balances with a total outstanding amount and order count',
        },
      },
    },
  },
};

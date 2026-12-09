import type { RequestHandler } from 'express';
import { prisma } from '../config/db.js';
import { success } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import {
  defaultRoleDescriptions,
  defaultRoleDuties,
} from '../services/auth.service.js';
import {
  roleCreateSchema,
  roleParamsSchema,
  roleUpdateSchema,
} from '../validators/role.validator.js';

export const list: RequestHandler = async (req, res) => {
  const [roles, availablePermissions] = await prisma.$transaction([
    prisma.role.findMany({
      where: {
        organizationId: req.auth!.organizationId,
        name: { in: ['Admin', 'Manager'] },
      },
      select: {
        id: true,
        name: true,
        description: true,
        duties: true,
        isSystem: true,
        permissions: {
          select: {
            permission: {
              select: { key: true, description: true },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.permission.findMany({
      select: { key: true, description: true },
      orderBy: { key: 'asc' },
    }),
  ]);
  success(res, 'Organization roles retrieved successfully', {
    roles: roles.map((role) => ({
      id: role.id,
      name: role.name,
      isSystem: role.isSystem,
      description: role.description || defaultRoleDescriptions[role.name] || '',
      duties:
        role.duties.length > 0
          ? role.duties
          : (defaultRoleDuties[role.name] ?? []),
      permissions: role.permissions
        .map(({ permission }) => permission)
        .sort((left, right) => left.key.localeCompare(right.key)),
    })),
    availablePermissions,
  });
};

export const create: RequestHandler = async (req, res) => {
  roleCreateSchema.parse(req.body);
  throw new AppError(
    'Custom roles are disabled; only Admin and Manager roles are available',
    403,
    'CUSTOM_ROLES_DISABLED',
  );
};

export const update: RequestHandler = async (_req, _res) => {
  roleParamsSchema.parse(_req.params);
  roleUpdateSchema.parse(_req.body);
  throw new AppError(
    'Built-in Admin and Manager roles cannot be edited',
    403,
    'SYSTEM_ROLE_PROTECTED',
  );
};

export const remove: RequestHandler = async (_req, _res) => {
  roleParamsSchema.parse(_req.params);
  throw new AppError(
    'Built-in Admin and Manager roles cannot be deleted',
    403,
    'SYSTEM_ROLE_PROTECTED',
  );
};

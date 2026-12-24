import type { ModuleKey, PermissionAction, PermissionsMatrix, UserRole } from '@/types/models';

export const USER_ROLES: UserRole[] = [
  'Workshop Owner',
  'Estimator',
  'Fabrication Lead',
  'Welder',
  'Storekeeper',
];

export const DEFAULT_PERMISSIONS: PermissionsMatrix = {
  'Workshop Owner': {
    dashboard: ['view', 'export'],
    jobs: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    estimates: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    materials: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    fabrication: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    quality: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    billing: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'export'],
  },
  Estimator: {
    dashboard: ['view', 'export'],
    jobs: ['view', 'create', 'edit', 'export'],
    estimates: ['view', 'create', 'edit', 'approve', 'export'],
    materials: ['view'],
    fabrication: ['view'],
    quality: ['view'],
    billing: ['view', 'create', 'edit', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  'Fabrication Lead': {
    dashboard: ['view'],
    jobs: ['view', 'edit', 'approve'],
    estimates: ['view'],
    materials: ['view', 'edit'],
    fabrication: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    quality: ['view', 'create', 'edit', 'approve', 'export'],
    billing: ['view'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  Welder: {
    dashboard: ['view'],
    jobs: ['view'],
    estimates: [],
    materials: ['view'],
    fabrication: ['view', 'edit'],
    quality: ['view', 'edit'],
    billing: [],
    reports: [],
    settings: [],
  },
  Storekeeper: {
    dashboard: ['view'],
    jobs: ['view'],
    estimates: ['view'],
    materials: ['view', 'create', 'edit', 'approve', 'export'],
    fabrication: ['view'],
    quality: ['view'],
    billing: ['view', 'create', 'edit', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
};

export function hasPermission(
  matrix: PermissionsMatrix,
  role: UserRole,
  module: ModuleKey,
  action: PermissionAction
): boolean {
  const allowed = matrix[role]?.[module] ?? [];
  return allowed.includes(action);
}

export type BaseSystemRole =
  | 'owner'
  | 'staff'
  | 'hr_staff'
  | 'internal_accountant'
  | 'service_accountant'
  | 'expert';

export interface PermissionItem {
  code: string;
  name: string;
  action: string;
  description: string | null;
  isNew: boolean;
  createdAt: string;
}

export interface PermissionModuleGroup {
  moduleCode: string;
  moduleName: string;
  moduleDescription: string;
  sortOrder: number;
  permissions: PermissionItem[];
}

export interface PermissionCatalogResponse {
  totalPermissions: number;
  modules: PermissionModuleGroup[];
}

export interface OrganizationRoleItem {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description: string | null;
  baseSystemRole: BaseSystemRole;
  isSystem: boolean;
  isProtected: boolean;
  isActive: boolean;
  permissionVersion: number;
  memberCount: number;
  permissionCodes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MyPermissionsResponse {
  isOwner: boolean;
  role: {
    id: string | null;
    code: string;
    name: string;
    isProtected: boolean;
    isActive: boolean;
    permissionVersion: number;
  } | null;
  permissions: string[];
}

export interface OrganizationMemberItem {
  id: string;
  organizationId: string;
  userId: string;
  departmentId: string | null;
  organizationRoleId: string | null;
  role: string;
  roleTitle: string | null;
  status: string;
  invitedAt?: string;
  createdAt?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
    phone?: string | null;
    mustChangePassword?: boolean;
    isTwoFactorEnabled?: boolean;
    createdAt?: string;
  };
  department?: {
    id: string;
    name: string;
    code: string;
  } | null;
  organizationRole?: {
    id: string;
    code: string;
    name: string;
    isProtected: boolean;
    isSystem: boolean;
    isActive?: boolean;
  } | null;
}

export interface OrganizationMemberPermissionItem {
  code: string;
  name: string;
  moduleCode: string;
  moduleName: string;
  action: string;
}

export interface OrganizationMemberDetail extends OrganizationMemberItem {
  isOwner: boolean;
  permissions: OrganizationMemberPermissionItem[];
}

export interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

export interface InviteMemberResponse extends OrganizationMemberItem {
  inviteInfo?: {
    isNewUser: boolean;
    emailSent: boolean;
    loginUrl: string;
    tempPassword?: string;
  };
}

/**
 * Chuẩn hóa chuỗi tiếng Việt thành mã vai trò UPPER_SNAKE_CASE trên UI để gợi ý cho Chủ doanh nghiệp.
 */
export function slugifyRoleCode(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

import apiClient from '../../api/client';
import type {
  BaseSystemRole,
  DepartmentOption,
  InviteMemberResponse,
  MyPermissionsResponse,
  OrganizationMemberDetail,
  OrganizationMemberItem,
  OrganizationRoleItem,
  PermissionCatalogResponse,
} from './organizationRole.types';

export interface CreateRolePayload {
  name: string;
  code: string;
  description?: string;
  baseSystemRole?: BaseSystemRole;
  isActive?: boolean;
  permissionCodes?: string[];
}

export interface UpdateRolePayload {
  name?: string;
  code?: string;
  description?: string;
  baseSystemRole?: BaseSystemRole;
  isActive?: boolean;
  permissionCodes?: string[];
}

export interface CloneRolePayload {
  name: string;
  code: string;
  description?: string;
}

export interface InviteMemberPayload {
  email: string;
  name: string;
  organizationRoleId: string;
  departmentId?: string;
  phone?: string;
}

export const organizationRoleApi = {
  getMyPermissions: () =>
    apiClient.get<unknown, MyPermissionsResponse>('/organization-roles/my-permissions'),

  getPermissionCatalog: () =>
    apiClient.get<unknown, PermissionCatalogResponse>('/organization-roles/permission-catalog'),

  listRoles: () =>
    apiClient.get<unknown, OrganizationRoleItem[]>('/organization-roles'),

  createRole: (payload: CreateRolePayload) =>
    apiClient.post<unknown, OrganizationRoleItem>('/organization-roles', payload),

  updateRole: (roleId: string, payload: UpdateRolePayload) =>
    apiClient.patch<unknown, OrganizationRoleItem>(`/organization-roles/${roleId}`, payload),

  cloneRole: (roleId: string, payload: CloneRolePayload) =>
    apiClient.post<unknown, OrganizationRoleItem>(`/organization-roles/${roleId}/clone`, payload),

  deleteRole: (roleId: string, fallbackRoleId?: string) =>
    apiClient.delete<unknown, { success: boolean; deletedRoleId: string; reassignedMembers: number }>(
      `/organization-roles/${roleId}`,
      {
        data: fallbackRoleId ? { fallbackRoleId } : undefined,
      },
    ),

  assignMemberRole: (membershipId: string, organizationRoleId: string) =>
    apiClient.patch<unknown, OrganizationMemberItem>(
      `/organization-roles/members/${membershipId}/assign`,
      { organizationRoleId },
    ),

  listMembers: () =>
    apiClient.get<unknown, OrganizationMemberItem[]>('/memberships'),

  getMemberDetail: (membershipId: string) =>
    apiClient.get<unknown, OrganizationMemberDetail>(
      `/memberships/${membershipId}`,
    ),

  updateMemberStatus: (
    membershipId: string,
    status: 'active' | 'suspended',
  ) =>
    apiClient.patch<unknown, OrganizationMemberItem>(
      `/memberships/${membershipId}/status`,
      { status },
    ),

  inviteMember: (payload: InviteMemberPayload) =>
    apiClient.post<unknown, InviteMemberResponse>('/memberships/invite', payload),

  listDepartments: () =>
    apiClient.get<unknown, DepartmentOption[]>('/departments'),
};

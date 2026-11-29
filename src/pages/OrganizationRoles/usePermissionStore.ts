import { create } from 'zustand';
import { organizationRoleApi } from './organizationRole.api';
import type { MyPermissionsResponse } from './organizationRole.types';

interface PermissionState {
  isOwner: boolean;
  role: MyPermissionsResponse['role'];
  permissions: string[];
  hasLoaded: boolean;
  isLoading: boolean;

  fetchMyPermissions: () => Promise<void>;
  hasPermission: (code: string) => boolean;
  resetPermissions: () => void;
}

export const usePermissionStore = create<PermissionState>((set, get) => ({
  isOwner: false,
  role: null,
  permissions: [],
  hasLoaded: false,
  isLoading: false,

  fetchMyPermissions: async () => {
    const activeOrgId = localStorage.getItem('celra_active_org_id');
    const token = localStorage.getItem('celra_access_token');
    if (!activeOrgId || !token) {
      set({ isOwner: false, role: null, permissions: [], hasLoaded: false });
      return;
    }

    set({ isLoading: true });
    try {
      const data = await organizationRoleApi.getMyPermissions();
      set({
        isOwner: Boolean(data?.isOwner),
        role: data?.role || null,
        permissions: Array.isArray(data?.permissions) ? data.permissions : [],
        hasLoaded: true,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  hasPermission: (code: string) => {
    const state = get();
    if (state.isOwner) return true;
    return state.permissions.includes(code);
  },

  resetPermissions: () => {
    set({
      isOwner: false,
      role: null,
      permissions: [],
      hasLoaded: false,
      isLoading: false,
    });
  },
}));

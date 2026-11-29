import { create } from 'zustand';
import { masterCatalogApi } from './masterCatalog.api';
import type { MasterCatalogItem, ResolvedCatalogMap } from './masterCatalog.types';

interface CatalogState {
  catalogs: ResolvedCatalogMap;
  hasLoaded: boolean;
  isLoading: boolean;

  fetchCatalogs: (groups?: string[]) => Promise<void>;
  getItems: (groupCode: string, fallback?: MasterCatalogItem[]) => MasterCatalogItem[];
  resetCatalogs: () => void;
}

export const useCatalogStore = create<CatalogState>((set, get) => ({
  catalogs: {},
  hasLoaded: false,
  isLoading: false,

  fetchCatalogs: async (groups?: string[]) => {
    const activeOrgId = localStorage.getItem('celra_active_org_id');
    const token = localStorage.getItem('celra_access_token');
    if (!activeOrgId || !token) {
      set({ catalogs: {}, hasLoaded: false });
      return;
    }

    set({ isLoading: true });
    try {
      const data = await masterCatalogApi.resolveCatalogs(groups);
      set((state) => ({
        catalogs: groups
          ? { ...state.catalogs, ...(data || {}) }
          : (data || {}),
        hasLoaded: true,
        isLoading: false,
      }));
    } catch {
      set({ isLoading: false });
    }
  },

  getItems: (groupCode: string, fallback: MasterCatalogItem[] = []) => {
    const items = get().catalogs[groupCode];
    if (Array.isArray(items) && items.length > 0) {
      return items;
    }
    return fallback;
  },

  resetCatalogs: () => {
    set({ catalogs: {}, hasLoaded: false, isLoading: false });
  },
}));

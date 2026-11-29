import apiClient from '../../api/client';
import type {
  CreateCatalogItemPayload,
  MasterCatalogGroup,
  MasterCatalogItem,
  ResolvedCatalogMap,
  UpdateCatalogItemPayload,
} from './masterCatalog.types';

export const masterCatalogApi = {
  resolveCatalogs: (groups?: string[]) =>
    apiClient.get<unknown, ResolvedCatalogMap>('/catalogs/resolve', {
      params: groups && groups.length > 0 ? { groups: groups.join(',') } : undefined,
    }),

  listGroups: () =>
    apiClient.get<unknown, MasterCatalogGroup[]>('/catalogs/groups'),

  listItems: (groupCode: string) =>
    apiClient.get<unknown, { group: MasterCatalogGroup; items: MasterCatalogItem[] }>(
      '/catalogs/items',
      { params: { groupCode } },
    ),

  createItem: (payload: CreateCatalogItemPayload) =>
    apiClient.post<unknown, MasterCatalogItem>('/catalogs/items', payload),

  updateItem: (id: string, payload: UpdateCatalogItemPayload) =>
    apiClient.patch<unknown, MasterCatalogItem>(`/catalogs/items/${id}`, payload),

  deleteOrDisableItem: (id: string) =>
    apiClient.delete<unknown, { success: boolean; mode: string }>(`/catalogs/items/${id}`),

  bootstrapDefaults: () =>
    apiClient.post<unknown, { groupsAdded: number; itemsAdded: number }>('/catalogs/bootstrap'),
};

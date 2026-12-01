import { create } from 'zustand';
import apiClient from '../api/client';
import type { Organization } from '../types';
import type {
  BusinessProfileData,
  UpdateBusinessProfilePayload,
} from '../constants/businessProfile';
import { useContextStore } from './useContextStore';
import { useTaskStore } from './useTaskStore';
import { useWalletStore } from './useWalletStore';
import { useSubscriptionStore } from './useSubscriptionStore';

// 🛡️ Dọn dẹp sạch toàn bộ state và cache của doanh nghiệp cũ khi đổi workspace
export const resetTenantStores = () => {
  const keysToRemove = [
    'celra_survey_completed',
    'celra_survey_completed_profile',
    'celra_survey_draft_profile',
    'celra_survey_draft_answers',
    'celra_survey_completed_answers',
    'celra_survey_tax_completed',
    'celra_pending_law_alert_v2',
    'celra_cit_quarter',
    'celra_cit_year',
    'celra_tax_lookup_details',
  ];
  keysToRemove.forEach((k) => localStorage.removeItem(k));

  try {
    useContextStore.setState({
      facts: [],
      factHistories: [],
      isLoading: false,
      error: null,
    });

    useTaskStore.setState({
      tasks: [],
      selectedTask: null,
      comments: [],
      notifications: [],
      unreadNotificationsCount: 0,
      checklists: [],
      calendarNotes: [],
      isLoading: false,
      error: null,
    });

    useWalletStore.setState({
      wallet: null,
      ledgers: [],
      isLoading: false,
      error: null,
    });

    useSubscriptionStore.setState({
      subscription: null,
      invoices: [],
      isLoading: false,
      error: null,
    });
  } catch (err) {
    console.warn('Lỗi khi dọn dẹp tenant stores:', err);
  }
};

interface OrgState {
  organizations: Organization[];
  activeOrg: Organization | null;
  isLoading: boolean;
  hasInitialized: boolean;
  error: string | null;

  fetchMyOrganizations: () => Promise<void>;
  setActiveOrg: (org: Organization) => void;
  submitOnboarding: (data: Record<string, unknown>) => Promise<Organization>;
  fetchOrgDetails: (id: string) => Promise<void>;
  fetchBusinessProfile: (orgId: string) => Promise<BusinessProfileData>;
  updateBusinessProfile: (
    orgId: string,
    payload: UpdateBusinessProfilePayload,
  ) => Promise<{
    organization: Organization;
    businessProfile: BusinessProfileData;
    syncedFactsCount: number;
  }>;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return fallback;
}

function loadInitialActiveOrg(): Organization | null {
  if (typeof window === 'undefined') return null;
  try {
    const storedOrgId = localStorage.getItem('celra_active_org_id');
    const rawSnapshot = localStorage.getItem('celra_active_org_snapshot');
    if (!rawSnapshot) return null;
    const parsed = JSON.parse(rawSnapshot) as Organization | null;
    if (parsed && (!storedOrgId || parsed.id === storedOrgId)) {
      return parsed;
    }
  } catch {
    // Bỏ qua nếu snapshot bị lỗi định dạng
  }
  return null;
}

export const useOrgStore = create<OrgState>((set, get) => {
  const initialActiveOrg = loadInitialActiveOrg();
  let inflightFetchOrgsPromise: Promise<void> | null = null;

  const fetchMyOrgsFn = async () => {
    if (inflightFetchOrgsPromise) {
      return inflightFetchOrgsPromise;
    }

    // Chỉ bật isLoading ở lần khởi tạo đầu tiên để tránh unmount/nhấp nháy giao diện khi đồng bộ ngầm
    if (!get().hasInitialized) {
      set({ isLoading: true });
    }

    inflightFetchOrgsPromise = (async () => {
      try {
        const res = await apiClient.get<unknown, Organization[]>('/organizations/my-workspaces');
        const list = Array.isArray(res) ? res : [];

        const storedOrgId = localStorage.getItem('celra_active_org_id');
        const currentActive = list.find((o) => o.id === storedOrgId) || list[0] || null;

        if (currentActive) {
          localStorage.setItem('celra_active_org_id', currentActive.id);
          localStorage.setItem('celra_active_org_snapshot', JSON.stringify(currentActive));
        } else {
          const hadStoredOrg = Boolean(
            storedOrgId || localStorage.getItem('celra_active_org_snapshot') || get().activeOrg,
          );
          localStorage.removeItem('celra_active_org_id');
          localStorage.removeItem('celra_active_org_snapshot');
          if (hadStoredOrg) {
            resetTenantStores();
          }
        }

        set({
          organizations: list,
          activeOrg: currentActive,
          isLoading: false,
          hasInitialized: true,
        });
      } catch (err: unknown) {
        set({
          error: getErrorMessage(err, 'Không thể tải danh sách doanh nghiệp'),
          isLoading: false,
          hasInitialized: true,
        });
      } finally {
        inflightFetchOrgsPromise = null;
      }
    })();

    return inflightFetchOrgsPromise;
  };

  const setActiveOrgFn = (org: Organization) => {
    localStorage.setItem('celra_active_org_id', org.id);
    localStorage.setItem('celra_active_org_snapshot', JSON.stringify(org));
    resetTenantStores();
    set({ activeOrg: org, hasInitialized: true });

    try {
      useContextStore.getState().fetchFacts();
      useTaskStore.getState().fetchTasks();
      useWalletStore.getState().fetchWallet();
    } catch (err) {
      console.warn('Lỗi khi fetch dữ liệu tenant mới:', err);
    }
  };

  const submitOnboardingFn = async (data: Record<string, unknown>) => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiClient.post<unknown, Organization>('/organizations/onboarding', data);
      localStorage.setItem('celra_active_org_id', res.id);
      localStorage.setItem('celra_active_org_snapshot', JSON.stringify(res));
      resetTenantStores();
      set((state) => ({
        organizations: [res, ...state.organizations.filter((o) => o.id !== res.id)],
        activeOrg: res,
        isLoading: false,
        hasInitialized: true,
      }));
      return res;
    } catch (err: unknown) {
      set({ error: getErrorMessage(err, 'Không thể tạo tổ chức'), isLoading: false });
      throw err;
    }
  };

  const fetchOrgDetailsFn = async (id: string) => {
    try {
      const res = await apiClient.get<unknown, Organization>(`/organizations/${id}`);
      localStorage.setItem('celra_active_org_snapshot', JSON.stringify(res));
      set({ activeOrg: res, hasInitialized: true });
    } catch (err) {
      console.error(err);
    }
  };

  const fetchBusinessProfileFn = async (orgId: string) => {
    return apiClient.get<unknown, BusinessProfileData>(
      `/organizations/${orgId}/business-profile`,
    );
  };

  const updateBusinessProfileFn = async (
    orgId: string,
    payload: UpdateBusinessProfilePayload,
  ) => {
    const res = await apiClient.patch<
      unknown,
      {
        organization: Organization;
        businessProfile: BusinessProfileData;
        syncedFactsCount: number;
      }
    >(`/organizations/${orgId}/business-profile`, payload);

    const prevActive = get().activeOrg;
    const mergedOrg: Organization = {
      ...(prevActive && prevActive.id === orgId ? prevActive : {}),
      ...res.organization,
      legalName: res.organization.legalName || res.organization.name || prevActive?.legalName || '',
    };

    if (prevActive?.id === orgId || !prevActive) {
      localStorage.setItem('celra_active_org_id', mergedOrg.id);
      localStorage.setItem('celra_active_org_snapshot', JSON.stringify(mergedOrg));
    }

    // Đồng bộ cache khảo sát localStorage (giữ nguyên các trường mở rộng như doanh thu năm trước)
    try {
      const surveyKey = `celra_survey_profile_${orgId}`;
      const existingRaw = localStorage.getItem(surveyKey);
      const existingParsed = existingRaw ? JSON.parse(existingRaw) : {};
      const nextCachedProfile = {
        ...existingParsed,
        taxCode: res.businessProfile.taxCode,
        companyName: res.businessProfile.name,
        companyTypeTag: res.businessProfile.companyTypeTag,
        charterCapital: res.businessProfile.charterCapital,
        employeeCount: res.businessProfile.employeeCount,
        industryTags: res.businessProfile.industryTags,
      };
      localStorage.setItem(surveyKey, JSON.stringify(nextCachedProfile));
    } catch {
      // Bỏ qua lỗi parse localStorage cũ
    }

    set((state) => ({
      activeOrg: state.activeOrg?.id === orgId ? mergedOrg : state.activeOrg,
      organizations: state.organizations.map((org) =>
        org.id === orgId ? { ...org, ...mergedOrg } : org,
      ),
    }));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('celra_profile_updated'));
    }

    // Làm mới danh sách ContextFacts từ DB để AI & Rà soát tuân thủ nhận ngay dữ liệu mới
    useContextStore.getState().fetchFacts().catch(() => {});

    return res;
  };

  return {
    organizations: initialActiveOrg ? [initialActiveOrg] : [],
    activeOrg: initialActiveOrg,
    isLoading: false,
    hasInitialized: false,
    error: null,

    fetchMyOrganizations: fetchMyOrgsFn,
    setActiveOrg: setActiveOrgFn,
    submitOnboarding: submitOnboardingFn,
    fetchOrgDetails: fetchOrgDetailsFn,
    fetchBusinessProfile: fetchBusinessProfileFn,
    updateBusinessProfile: updateBusinessProfileFn,
  };
});

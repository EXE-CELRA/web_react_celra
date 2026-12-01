import React, { useState, useEffect, useLayoutEffect } from 'react';
import { Layout, Menu, Button, Avatar, Tooltip, Space, Typography, ConfigProvider, Dropdown, Tag } from 'antd';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  DashboardOutlined,
  DatabaseOutlined,
  CheckSquareOutlined,
  FolderOpenOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BankOutlined,
  DownOutlined,
  CalendarOutlined,
  OrderedListOutlined,
  CreditCardOutlined,
  SafetyCertificateOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgStore } from '../../store/useOrgStore';
import { useWalletStore } from '../../store/useWalletStore';
import { useSubscriptionStore } from '../../store/useSubscriptionStore';
import { useMascotStore } from '../../store/useMascotStore';
import { usePermissionStore } from '../../pages/OrganizationRoles/usePermissionStore';
import { useCatalogStore } from '../../pages/MasterCatalog/useCatalogStore';
import { VietQRModal } from '../common/VietQRModal';
import { ProfileModal } from '../common/ProfileModal';
import { ForceChangePasswordModal } from '../common/ForceChangePasswordModal';
import {
  ROUTE_PERMISSION_REQUIREMENTS,
  hasAnyPermission,
} from './PermissionRoute';
import celraLogo from '../../assets/logo_celra_tachnen.png';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const ROUTE_PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Bảng Điều Khiển',
  '/context': 'Hồ Sơ & Bối Cảnh Doanh Nghiệp',
  '/context/audit': 'Rà Soát Tuân Thủ & Thuế TNDN',
  '/tasks': 'Danh Mục Nhiệm Vụ Tuân Thủ',
  '/tasks/calendar': 'Lịch Tuân Thủ & Ghi Chú',
  '/checklists': 'Danh Mục Nhiệm Vụ Tuân Thủ',
  '/evidence': 'Hồ Sơ & Bằng Chứng',
  '/subscription': 'Gói Dịch Vụ & Hạn Mức',
  '/wallet': 'Gói Dịch Vụ & Hạn Mức',
  '/roles': 'Vai Trò & Phân Quyền',
  '/catalogs': 'Danh Mục Dùng Chung',
};

export const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Cung cấp vùng an toàn cho Mascot: tránh che Sidebar và Header.
  useLayoutEffect(() => {
    useMascotStore.getState().setSafeArea(
      isMobile
        ? { top: 68, right: 12, bottom: 16, left: 12 }
        : { top: 84, right: 16, bottom: 16, left: collapsed ? 96 : 276 },
    );
  }, [isMobile, collapsed]);

  const { user, logout } = useAuthStore();
  const { activeOrg, organizations, hasInitialized, setActiveOrg, fetchMyOrganizations } = useOrgStore();
  const { fetchWallet } = useWalletStore();
  const { subscription, fetchSubscription } = useSubscriptionStore();
  const { isOwner, permissions, hasLoaded: hasPermissionsLoaded, fetchMyPermissions, resetPermissions } =
    usePermissionStore();
  const { fetchCatalogs, resetCatalogs } = useCatalogStore();
  const [draftName, setDraftName] = useState<string>(() => {
    try {
      const orgId = activeOrg?.id;
      if (orgId) {
        const raw = localStorage.getItem(`celra_survey_profile_${orgId}`);
        return raw ? JSON.parse(raw)?.companyName || '' : '';
      }
      return '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!hasInitialized && !useOrgStore.getState().isLoading) {
      fetchMyOrganizations();
    }
  }, [hasInitialized, fetchMyOrganizations]);

  const isPreloadOwner =
    !hasPermissionsLoaded && (user?.role === 'owner' || activeOrg?.myRole === 'owner');

  const canAccessModule = (requiredCodes: readonly string[]) =>
    isPreloadOwner || hasAnyPermission(isOwner, permissions, requiredCodes);

  const canAccessContextPage = canAccessModule(ROUTE_PERMISSION_REQUIREMENTS.CONTEXT);
  const canAccessTasksPage = canAccessModule(ROUTE_PERMISSION_REQUIREMENTS.TASKS);
  const canAccessEvidencePage = canAccessModule(ROUTE_PERMISSION_REQUIREMENTS.EVIDENCE);
  const canAccessSubscriptionPage = canAccessModule(ROUTE_PERMISSION_REQUIREMENTS.SUBSCRIPTION);
  const canAccessRolesPage = canAccessModule(ROUTE_PERMISSION_REQUIREMENTS.ROLES);
  const canAccessCatalogsPage = canAccessModule(ROUTE_PERMISSION_REQUIREMENTS.CATALOGS);

  useEffect(() => {
    if (activeOrg) {
      fetchMyPermissions();
      fetchCatalogs();
    } else {
      resetPermissions();
      resetCatalogs();
    }
  }, [activeOrg]);

  useEffect(() => {
    if (activeOrg && canAccessSubscriptionPage) {
      fetchWallet();
      fetchSubscription(activeOrg.id);
    } else if (!canAccessSubscriptionPage) {
      useSubscriptionStore.setState({
        subscription: null,
        invoices: [],
        isLoading: false,
        error: null,
      });
    }
  }, [activeOrg?.id, canAccessSubscriptionPage]);

  useEffect(() => {
    const handleUpdate = () => {
      try {
        if (activeOrg?.name) {
          setDraftName(activeOrg.name);
          return;
        }
        const orgId = activeOrg?.id;
        if (orgId) {
          const raw = localStorage.getItem(`celra_survey_profile_${orgId}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.companyName) {
              setDraftName(parsed.companyName);
            }
          }
        }
      } catch {
        // ignore
      }
    };
    handleUpdate();
    window.addEventListener('celra_profile_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('celra_profile_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [activeOrg]);

  const menuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: 'Bảng Điều Khiển' },
    ...(canAccessContextPage
      ? [{ key: '/context', icon: <DatabaseOutlined />, label: 'Bối Cảnh Doanh Nghiệp' }]
      : []),
    ...(canAccessTasksPage
      ? [
          {
            key: '/tasks-parent',
            icon: <CheckSquareOutlined />,
            label: 'Nhiệm Vụ Tuân Thủ',
            children: [
              { key: '/tasks', icon: <OrderedListOutlined />, label: 'Danh mục nhiệm vụ' },
              { key: '/tasks/calendar', icon: <CalendarOutlined />, label: 'Lịch tuân thủ & ghi chú' },
            ],
          },
        ]
      : []),
    ...(canAccessEvidencePage
      ? [{ key: '/evidence', icon: <FolderOpenOutlined />, label: 'Hồ Sơ & Bằng Chứng' }]
      : []),
    ...(canAccessSubscriptionPage
      ? [{ key: '/subscription', icon: <CreditCardOutlined />, label: 'Gói Dịch Vụ & Hạn Mức' }]
      : []),
    ...(canAccessRolesPage
      ? [{ key: '/roles', icon: <SafetyCertificateOutlined />, label: 'Vai Trò & Phân Quyền' }]
      : []),
    ...(canAccessCatalogsPage
      ? [{ key: '/catalogs', icon: <AppstoreOutlined />, label: 'Danh Mục Dùng Chung' }]
      : []),
  ];

  const currentOrgName =
    activeOrg?.legalName ||
    activeOrg?.name ||
    draftName ||
    'Doanh nghiệp của bạn';

  const currentPageTitle =
    ROUTE_PAGE_TITLES[location.pathname] ||
    menuItems.find((item) => location.pathname.startsWith(item.key))?.label ||
    'Tổng Quan';

  const orgDropdownItems = organizations.map((org) => {
    const isSelected = org.id === activeOrg?.id;
    const name = org.legalName || org.name || 'Doanh nghiệp';
    return {
      key: org.id,
      label: (
        <div style={{ display: 'flex', flexDirection: 'column', padding: '4px 2px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                fontWeight: isSelected ? 600 : 400,
                color: isSelected ? '#1677ff' : '#0f172a',
                fontSize: 13,
              }}
            >
              {name}
            </span>
            {isSelected && (
              <span
                style={{
                  fontSize: 10,
                  background: '#e6f4ff',
                  color: '#1677ff',
                  padding: '1px 6px',
                  borderRadius: 10,
                  fontWeight: 600,
                }}
              >
                Đang chọn
              </span>
            )}
          </div>
          {org.taxCode && (
            <span style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>MST: {org.taxCode}</span>
          )}
        </div>
      ),
      onClick: () => {
        setActiveOrg(org);
      },
    };
  });

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <ConfigProvider
        theme={{
          components: {
            Layout: {
              siderBg: '#0d2b59',
            },
            Menu: {
              darkItemBg: 'transparent',
              darkSubMenuItemBg: 'transparent',
              darkItemSelectedBg: '#1677ff',
              darkItemSelectedColor: '#ffffff',
              darkItemColor: 'rgba(255, 255, 255, 0.85)',
              darkItemHoverBg: 'rgba(255, 255, 255, 0.08)',
              darkItemHoverColor: '#ffffff',
            },
          },
        }}
      >
        {isMobile && !collapsed && (
          <div
            onClick={() => setCollapsed(true)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              zIndex: 999,
              backdropFilter: 'blur(2px)',
              transition: 'opacity 0.2s',
            }}
          />
        )}

        <Sider
          collapsible
          collapsed={isMobile ? false : collapsed}
          trigger={null}
          theme="dark"
          width={260}
          style={{
            overflow: 'auto',
            height: '100vh',
            position: 'fixed',
            left: 0,
            top: 0,
            bottom: 0,
            zIndex: 1000,
            background: '#0d2b59',
            boxShadow: '2px 0 10px rgba(13, 43, 89, 0.15)',
            transform: isMobile && collapsed ? 'translateX(-100%)' : 'translateX(0)',
            transition: 'transform 0.25s ease-in-out, width 0.2s',
          }}
        >
          <div
            style={{
              height: 68,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: (!isMobile && collapsed) ? 0 : '0 16px',
              backgroundColor: '#0d2b59',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              position: 'relative',
              width: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: (!isMobile && collapsed) ? 'center' : 'flex-start',
                gap: (!isMobile && collapsed) ? 0 : 10,
                cursor: 'pointer',
                overflow: 'hidden',
                width: '100%',
              }}
              onClick={() => {
                navigate('/');
                if (isMobile) setCollapsed(true);
              }}
            >
              <img
                src={celraLogo}
                alt="CELRA Logo"
                style={{
                  width: 38,
                  height: 38,
                  objectFit: 'contain',
                  flexShrink: 0,
                  display: 'block',
                }}
              />
              {(isMobile || !collapsed) && (
                <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <span
                    style={{
                      color: '#fff',
                      fontWeight: 900,
                      fontSize: 18,
                      letterSpacing: 1.2,
                      lineHeight: 1.1,
                    }}
                  >
                    CELRA
                  </span>
                  <span
                    style={{
                      color: 'rgba(255,255,255,0.75)',
                      fontSize: 8,
                      fontWeight: 500,
                      marginTop: 2,
                      lineHeight: 1.15,
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                    }}
                  >
                    Compliance Evaluation, Legal Recovery & Assistance
                  </span>
                </div>
              )}
            </div>
          </div>

          <Menu
            theme="dark"
            selectedKeys={[location.pathname]}
            defaultOpenKeys={location.pathname.startsWith('/tasks') ? ['/tasks-parent'] : ['/tasks-parent']}
            mode="inline"
            items={menuItems}
            onClick={({ key }) => {
              if (key !== '/tasks-parent') {
                navigate(key);
                if (isMobile) {
                  setCollapsed(true);
                }
              }
            }}
            style={{
              marginTop: 8,
              background: 'transparent',
              borderRight: 0,
              fontWeight: 500,
            }}
          />
        </Sider>
      </ConfigProvider>

      <Layout style={{ marginLeft: isMobile ? 0 : (collapsed ? 80 : 260), transition: 'all 0.2s', minWidth: 0 }}>
        <Header
          style={{
            background: '#fff',
            padding: isMobile ? '0 12px' : '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 1px 4px rgba(0,21,41,0.08)',
            position: 'sticky',
            top: 0,
            zIndex: 99,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 12, minWidth: 0, flex: 1, marginRight: isMobile ? 8 : 16 }}>
            <Button
              type="text"
              icon={
                (isMobile ? !collapsed : collapsed) ? (
                  <MenuUnfoldOutlined style={{ fontSize: 16 }} />
                ) : (
                  <MenuFoldOutlined style={{ fontSize: 16 }} />
                )
              }
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              style={{
                width: 36,
                height: 36,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 6,
                flexShrink: 0,
              }}
            />

            {/* Vạch ngăn cách dọc tinh tế */}
            <div style={{ width: 1, height: 20, backgroundColor: '#e2e8f0', flexShrink: 0 }} />

            {/* Cụm phẳng Breadcrumb: [Tên Doanh Nghiệp] / [Trang đang ở] */}
            <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 6, minWidth: 0, overflow: 'hidden', flex: 1 }}>
              {organizations.length > 1 ? (
                <Dropdown menu={{ items: orgDropdownItems }} trigger={['click']} placement="bottomLeft">
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      flexShrink: 1,
                      minWidth: 0,
                      maxWidth: isMobile ? 140 : 320,
                      color: '#0f172a',
                      transition: 'color 0.2s',
                    }}
                    title={`${currentOrgName} (Nhấn để chuyển đổi doanh nghiệp)`}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#1677ff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#0f172a';
                    }}
                  >
                    <BankOutlined style={{ color: '#1677ff', fontSize: 14, flexShrink: 0 }} />
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: isMobile ? 12.5 : 13.5,
                        color: 'inherit',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {currentOrgName}
                    </span>
                    <DownOutlined style={{ fontSize: 9, color: '#94a3b8', marginLeft: 1, flexShrink: 0 }} />
                  </div>
                </Dropdown>
              ) : (
                <Tooltip title={activeOrg?.taxCode ? `${currentOrgName} (MST: ${activeOrg.taxCode})` : currentOrgName}>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: 'transparent',
                      border: 'none',
                      flexShrink: 1,
                      minWidth: 0,
                      maxWidth: isMobile ? 140 : 340,
                    }}
                  >
                    <BankOutlined style={{ color: '#1677ff', fontSize: 14, flexShrink: 0 }} />
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: isMobile ? 12.5 : 13.5,
                        color: '#0f172a',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {currentOrgName}
                    </span>
                  </div>
                </Tooltip>
              )}

              {/* Dấu gạch chéo phân cách */}
              <span
                style={{
                  color: '#94a3b8',
                  fontSize: 13,
                  fontWeight: 300,
                  flexShrink: 0,
                  userSelect: 'none',
                  margin: '0 1px',
                }}
              >
                /
              </span>

              {/* Tên trang hiện tại */}
              <span
                style={{
                  fontWeight: 500,
                  fontSize: isMobile ? 12.5 : 13.5,
                  color: '#475569',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  minWidth: 0,
                  flex: 1,
                }}
              >
                {currentPageTitle}
              </span>
            </div>
          </div>

          <Space size={isMobile ? 6 : 'middle'} style={{ flexShrink: 0 }}>
            {canAccessSubscriptionPage && (
              <Tooltip title={`${subscription?.planName || 'Gói Professional'} • ${subscription?.usage?.daysRemaining ? `Còn ${subscription.usage.daysRemaining} ngày` : '30 ngày'}`}>
                <div
                  onClick={() => navigate('/subscription')}
                  style={{
                    cursor: 'pointer',
                    background: location.pathname === '/subscription' ? '#e6f7ff' : '#f0fdfa',
                    border: location.pathname === '/subscription' ? '1px solid #91caff' : '1px solid #99f6e4',
                    padding: isMobile ? '3px 8px' : '4px 12px',
                    borderRadius: 20,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    transition: 'all 0.2s',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <CreditCardOutlined style={{ color: location.pathname === '/subscription' ? '#1677ff' : '#0d9488', fontSize: 13 }} />
                  <Text strong style={{ color: location.pathname === '/subscription' ? '#0958d9' : '#0f766e', fontSize: isMobile ? 11.5 : 12.5 }}>
                    {isMobile
                      ? (subscription?.usage?.daysRemaining ? `${subscription.usage.daysRemaining} ngày` : 'Pro')
                      : (subscription?.planName || 'Gói Professional')}
                  </Text>
                  {!isMobile && (
                    <Tag color="success" style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 5px', borderRadius: 6, fontWeight: 700 }}>
                      {subscription?.usage?.daysRemaining ? `Còn ${subscription.usage.daysRemaining} ngày` : '30 ngày'}
                    </Tag>
                  )}
                </div>
              </Tooltip>
            )}

            {/* Thẻ Hồ Sơ & Dropdown Tài Khoản */}
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'user-info',
                    disabled: true,
                    label: (
                      <div style={{ padding: '4px 2px', borderBottom: '1px solid #f1f5f9', cursor: 'default' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 13.5 }}>
                          {user?.name || user?.fullName || 'Người dùng'}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          {user?.email || user?.roleTitle || 'Chủ doanh nghiệp'}
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: 'profile',
                    icon: <UserOutlined />,
                    label: 'Hồ sơ tài khoản',
                    onClick: () => setProfileModalOpen(true),
                  },
                  {
                    type: 'divider',
                  },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: 'Đăng xuất',
                    danger: true,
                    onClick: () => {
                      logout();
                      window.location.href = '/login';
                    },
                  },
                ],
              }}
              trigger={['click']}
              placement="bottomRight"
            >
              <div
                style={{
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? 0 : 10,
                  padding: isMobile ? '4px' : '4px 12px 4px 6px',
                  borderRadius: 10,
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  height: 40,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#93c5fd';
                  e.currentTarget.style.boxShadow = '0 3px 10px rgba(22, 119, 255, 0.12)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.05)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <Avatar
                  size={30}
                  src={user?.avatar}
                  icon={!user?.avatar && <UserOutlined />}
                  style={{
                    background: user?.avatar ? undefined : 'linear-gradient(135deg, #1677ff 0%, #0050b3 100%)',
                    boxShadow: '0 2px 4px rgba(22, 119, 255, 0.25)',
                    flexShrink: 0,
                  }}
                />
                {!isMobile && (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', lineHeight: 1.2 }}>
                      <span style={{ fontWeight: 600, color: '#0f172a', fontSize: 13 }}>
                        {user?.name || user?.fullName || 'Người dùng'}
                      </span>
                      <span style={{ fontSize: 10.5, color: '#64748b', fontWeight: 500 }}>
                        {user?.roleTitle || 'Chủ doanh nghiệp'}
                      </span>
                    </div>
                    <DownOutlined style={{ fontSize: 10, color: '#94a3b8', marginLeft: 4 }} />
                  </>
                )}
              </div>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ margin: isMobile ? '12px 12px 0' : '24px 24px 0', overflow: 'initial', flex: 1 }}>
          <Outlet key={activeOrg?.id || 'empty-org'} />
        </Content>

        {/* Dòng bản quyền CELRA EXE101 */}
        <footer
          style={{
            textAlign: 'center',
            padding: '16px 24px 24px',
            color: '#64748b',
            fontSize: 12,
            background: 'transparent',
          }}
        >
          © {new Date().getFullYear()} <strong>CELRA</strong> - Compliance Evaluation, Legal Recovery & Assistance. Bản quyền thuộc về dự án liên ngành <strong>EXE101</strong>.
        </footer>
      </Layout>

      <VietQRModal visible={qrModalOpen} onClose={() => setQrModalOpen(false)} />
      <ProfileModal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
      <ForceChangePasswordModal open={Boolean(user?.mustChangePassword)} />
    </Layout>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  ConfigProvider,
  Empty,
  Input,
  Modal,
  Popconfirm,
  message,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  EyeOutlined,
  LockOutlined,
  MailOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  SearchOutlined,
  TeamOutlined,
  UnlockOutlined,
  UpOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import { organizationRoleApi } from './organizationRole.api';
import { usePermissionStore } from './usePermissionStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useCatalogStore } from '../MasterCatalog/useCatalogStore';
import { DeleteRoleModal } from './DeleteRoleModal';
import { InviteMemberModal } from './InviteMemberModal';
import { MemberDetailDrawer, getMemberStatusMeta } from './MemberDetailDrawer';
import { slugifyRoleCode } from './organizationRole.types';
import type {
  BaseSystemRole,
  DepartmentOption,
  InviteMemberResponse,
  OrganizationMemberDetail,
  OrganizationMemberItem,
  OrganizationRoleItem,
  PermissionModuleGroup,
} from './organizationRole.types';

const { Title, Text } = Typography;

const BASE_ROLE_OPTIONS: Array<{ label: string; value: BaseSystemRole }> = [
  { label: 'Kế toán nội bộ', value: 'internal_accountant' },
  { label: 'Kế toán dịch vụ', value: 'service_accountant' },
  { label: 'Nhân sự / Hành chính', value: 'hr_staff' },
  { label: 'Nhân viên vận hành', value: 'staff' },
];

const ACTION_TAG_COLORS: Record<string, string> = {
  view: 'blue',
  create: 'green',
  update: 'cyan',
  delete: 'red',
  approve: 'purple',
  export: 'geekblue',
  import: 'gold',
  manage: 'orange',
};

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const m = (err as { message?: string | string[] }).message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string' && m.trim()) return m;
  }
  return fallback;
}

export const OrganizationRolesPage: React.FC = () => {
  const { isOwner, hasPermission, fetchMyPermissions } = usePermissionStore();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const catalogs = useCatalogStore((s) => s.catalogs);
  const canViewRoles =
    isOwner ||
    hasPermission('organization.role.view') ||
    hasPermission('organization.role.manage');
  const canViewMembers =
    isOwner ||
    hasPermission('organization.member.view') ||
    hasPermission('organization.member.manage') ||
    hasPermission('organization.member.invite');
  const canManage = isOwner || hasPermission('organization.role.manage');
  const canInvite = isOwner || hasPermission('organization.member.invite');
  const canManageMembers = isOwner || hasPermission('organization.member.manage');

  const baseRoleOptions = useMemo(() => {
    const items = catalogs['BASE_SYSTEM_ROLE'];
    if (Array.isArray(items) && items.length > 0) {
      return items.map((i) => ({ label: i.name, value: i.code as BaseSystemRole }));
    }
    return BASE_ROLE_OPTIONS;
  }, [catalogs]);

  const actionTagColors = useMemo(() => {
    const items = catalogs['PERMISSION_ACTION'];
    if (Array.isArray(items) && items.length > 0) {
      const map: Record<string, string> = {};
      for (const item of items) {
        if (item.color) map[item.code] = item.color;
      }
      return { ...ACTION_TAG_COLORS, ...map };
    }
    return ACTION_TAG_COLORS;
  }, [catalogs]);

  const [loading, setLoading] = useState(true);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [submittingModal, setSubmittingModal] = useState(false);

  const [roles, setRoles] = useState<OrganizationRoleItem[]>([]);
  const [modules, setModules] = useState<PermissionModuleGroup[]>([]);
  const [members, setMembers] = useState<OrganizationMemberItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'edit' | 'create'>('edit');
  const [draftName, setDraftName] = useState('');
  const [draftCode, setDraftCode] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftBaseSystemRole, setDraftBaseSystemRole] = useState<BaseSystemRole>('staff');
  const [draftIsActive, setDraftIsActive] = useState(true);
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);

  const [draftPermissions, setDraftPermissions] = useState<string[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [expandedModuleKeys, setExpandedModuleKeys] = useState<string[]>([]);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTargetRole, setDeleteTargetRole] = useState<OrganizationRoleItem | null>(null);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteResult, setInviteResult] = useState<InviteMemberResponse | null>(null);

  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [memberDetail, setMemberDetail] = useState<OrganizationMemberDetail | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'matrix' | 'members'>(() =>
    canViewRoles || !canViewMembers ? 'matrix' : 'members',
  );

  useEffect(() => {
    if (!canViewRoles && canViewMembers) {
      setActiveTab('members');
    } else if (canViewRoles && !canViewMembers) {
      setActiveTab('matrix');
    }
  }, [canViewRoles, canViewMembers]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [catalogRes, rolesRes, membersRes, deptsRes] = await Promise.allSettled([
        canViewRoles ? organizationRoleApi.getPermissionCatalog() : Promise.resolve(null),
        canViewRoles ? organizationRoleApi.listRoles() : Promise.resolve([]),
        canViewMembers ? organizationRoleApi.listMembers() : Promise.resolve([]),
        organizationRoleApi.listDepartments(),
      ]);

      if (catalogRes.status === 'fulfilled' && catalogRes.value) {
        setModules(catalogRes.value.modules || []);
      }

      if (rolesRes.status === 'fulfilled' && Array.isArray(rolesRes.value)) {
        const fetchedRoles = rolesRes.value;
        setRoles(fetchedRoles);
        setSelectedRoleId((prev) => {
          if (prev && fetchedRoles.some((r) => r.id === prev)) {
            return prev;
          }
          return fetchedRoles[0]?.id || null;
        });
      }

      if (membersRes.status === 'fulfilled' && Array.isArray(membersRes.value)) {
        setMembers(membersRes.value);
      }

      if (deptsRes.status === 'fulfilled' && Array.isArray(deptsRes.value)) {
        setDepartments(deptsRes.value);
      }

      if (
        (canViewRoles && rolesRes.status === 'rejected') ||
        (canViewMembers && membersRes.status === 'rejected')
      ) {
        message.error('Không thể tải đầy đủ cấu hình vai trò hoặc danh sách thành viên');
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể tải cấu hình vai trò và phân quyền'));
    } finally {
      setLoading(false);
    }
  }, [canViewRoles, canViewMembers]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const selectedRole = useMemo(
    () => (editorMode === 'edit' ? roles.find((r) => r.id === selectedRoleId) || null : null),
    [roles, selectedRoleId, editorMode],
  );

  const syncDraftFromRole = useCallback((role: OrganizationRoleItem | null) => {
    if (role) {
      setDraftName(role.name);
      setDraftCode(role.code);
      setDraftDescription(role.description || '');
      setDraftBaseSystemRole(role.baseSystemRole);
      setDraftIsActive(role.isActive);
      setDraftPermissions(role.permissionCodes || []);
      setCodeManuallyEdited(true);
    } else {
      setDraftName('');
      setDraftCode('');
      setDraftDescription('');
      setDraftBaseSystemRole('staff');
      setDraftIsActive(true);
      setDraftPermissions([]);
      setCodeManuallyEdited(false);
    }
  }, []);

  useEffect(() => {
    if (editorMode === 'edit') {
      syncDraftFromRole(selectedRole);
    }
  }, [editorMode, selectedRole, syncDraftFromRole]);

  const isSelectedProtected = Boolean(
    editorMode === 'edit' && (selectedRole?.isProtected || selectedRole?.code === 'OWNER'),
  );

  const isCodeLocked =
    editorMode === 'edit' &&
    Boolean(
      selectedRole &&
        (selectedRole.isSystem || selectedRole.isProtected || selectedRole.memberCount > 0),
    );

  const isMatrixDirty = useMemo(() => {
    if (editorMode === 'create') {
      return Boolean(
        draftName.trim() ||
          draftCode.trim() ||
          draftDescription.trim() ||
          draftPermissions.length > 0,
      );
    }
    if (!selectedRole) return false;
    if (draftName.trim() !== selectedRole.name) return true;
    if ((draftDescription || '').trim() !== (selectedRole.description || '').trim()) return true;

    if (isSelectedProtected) return false;

    if (slugifyRoleCode(draftCode) !== selectedRole.code) return true;
    if (draftBaseSystemRole !== selectedRole.baseSystemRole) return true;
    if (draftIsActive !== selectedRole.isActive) return true;

    const orig = [...(selectedRole.permissionCodes || [])].sort();
    const draft = [...draftPermissions].sort();
    if (orig.length !== draft.length) return true;
    return orig.some((code, idx) => code !== draft[idx]);
  }, [
    editorMode,
    selectedRole,
    draftName,
    draftCode,
    draftDescription,
    draftBaseSystemRole,
    draftIsActive,
    draftPermissions,
    isSelectedProtected,
  ]);

  const filteredModules = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (mod) =>
        mod.moduleName.toLowerCase().includes(q) ||
        mod.moduleCode.toLowerCase().includes(q) ||
        mod.permissions.some(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            (p.description || '').toLowerCase().includes(q),
        ),
    );
  }, [modules, searchKeyword]);

  type CrudAction = 'view' | 'create' | 'update' | 'delete';

  const getModuleActionCodes = useCallback(
    (mod: PermissionModuleGroup, action: CrudAction): string[] =>
      mod.permissions.filter((p) => p.action === action).map((p) => p.code),
    [],
  );

  const getColumnCheckState = useCallback(
    (action: CrudAction) => {
      const codes = filteredModules.flatMap((mod) => getModuleActionCodes(mod, action));
      if (codes.length === 0) {
        return { hasAny: false, checked: false, indeterminate: false, codes };
      }
      if (isSelectedProtected) {
        return { hasAny: true, checked: true, indeterminate: false, codes };
      }
      const selectedCount = codes.filter((c) => draftPermissions.includes(c)).length;
      return {
        hasAny: true,
        checked: selectedCount === codes.length,
        indeterminate: selectedCount > 0 && selectedCount < codes.length,
        codes,
      };
    },
    [filteredModules, getModuleActionCodes, isSelectedProtected, draftPermissions],
  );

  const allVisibleCodes = useMemo(
    () => filteredModules.flatMap((m) => m.permissions.map((p) => p.code)),
    [filteredModules],
  );

  const allModulesCheckState = useMemo(() => {
    if (allVisibleCodes.length === 0) {
      return { checked: false, indeterminate: false };
    }
    if (isSelectedProtected) {
      return { checked: true, indeterminate: false };
    }
    const count = allVisibleCodes.filter((c) => draftPermissions.includes(c)).length;
    return {
      checked: count === allVisibleCodes.length,
      indeterminate: count > 0 && count < allVisibleCodes.length,
    };
  }, [allVisibleCodes, isSelectedProtected, draftPermissions]);

  const toggleCodesGroup = (codes: string[], checked: boolean) => {
    if (isSelectedProtected || !canManage || codes.length === 0) return;
    setDraftPermissions((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, ...codes]));
      }
      const removeSet = new Set(codes);
      return prev.filter((c) => !removeSet.has(c));
    });
  };

  const toggleModuleExpand = (moduleCode: string) => {
    setExpandedModuleKeys((prev) =>
      prev.includes(moduleCode)
        ? prev.filter((k) => k !== moduleCode)
        : [...prev, moduleCode],
    );
  };

  const togglePermission = (code: string, checked: boolean) => {
    if (isSelectedProtected || !canManage) return;
    setDraftPermissions((prev) =>
      checked ? Array.from(new Set([...prev, code])) : prev.filter((c) => c !== code),
    );
  };

  const toggleModuleAll = (mod: PermissionModuleGroup, checked: boolean) => {
    if (isSelectedProtected || !canManage) return;
    const modCodes = mod.permissions.map((p) => p.code);
    setDraftPermissions((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, ...modCodes]));
      }
      const removeSet = new Set(modCodes);
      return prev.filter((c) => !removeSet.has(c));
    });
  };

  const startCreateNewRole = () => {
    setEditorMode('create');
    setDraftName('');
    setDraftCode('');
    setDraftDescription('');
    setDraftBaseSystemRole('staff');
    setDraftIsActive(true);
    setDraftPermissions([]);
    setCodeManuallyEdited(false);
  };

  const startCloneFromRole = (source: OrganizationRoleItem) => {
    setEditorMode('create');
    setDraftName(`${source.name} (Bản sao)`);
    setDraftCode(`${source.code}_COPY`);
    setDraftDescription(source.description || `Nhân bản từ vai trò ${source.name}`);
    setDraftBaseSystemRole(
      source.baseSystemRole === 'owner' ? 'internal_accountant' : source.baseSystemRole,
    );
    setDraftIsActive(true);
    setDraftPermissions(source.permissionCodes || []);
    setCodeManuallyEdited(false);
  };

  const handleSelectRole = (role: OrganizationRoleItem) => {
    setEditorMode('edit');
    setSelectedRoleId(role.id);
    syncDraftFromRole(role);
  };

  const handleSaveRoleAndPermissions = async () => {
    const cleanName = draftName.trim();
    const cleanCode = slugifyRoleCode(draftCode);

    if (cleanName.length < 2) {
      message.warning('Tên vai trò phải có ít nhất 2 ký tự');
      return;
    }

    if (editorMode === 'create' && !/^[A-Z][A-Z0-9_]{1,49}$/.test(cleanCode)) {
      message.warning('Mã vai trò phải bắt đầu bằng chữ cái và chỉ gồm A-Z, 0-9, dấu gạch dưới (_)');
      return;
    }

    setSavingMatrix(true);
    try {
      if (editorMode === 'create') {
        const created = await organizationRoleApi.createRole({
          name: cleanName,
          code: cleanCode,
          description: draftDescription.trim() || undefined,
          baseSystemRole: draftBaseSystemRole,
          isActive: draftIsActive,
          permissionCodes: draftPermissions,
        });
        setRoles((prev) => [...prev, created]);
        setEditorMode('edit');
        setSelectedRoleId(created.id);
        await fetchMyPermissions();
        message.success(`Đã tạo vai trò "${created.name}" (${created.code})`);
      } else if (selectedRole) {
        const payload = isSelectedProtected
          ? {
              name: cleanName,
              description: draftDescription.trim() || undefined,
            }
          : {
              name: cleanName,
              ...(isCodeLocked ? {} : { code: cleanCode }),
              description: draftDescription.trim() || undefined,
              baseSystemRole: draftBaseSystemRole,
              isActive: draftIsActive,
              permissionCodes: draftPermissions,
            };

        const updated = await organizationRoleApi.updateRole(selectedRole.id, payload);
        setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        await fetchMyPermissions();
        message.success(`Đã lưu vai trò "${updated.name}" (${updated.code})`);
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Lỗi khi lưu cấu hình vai trò và phân quyền'));
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleCancelDraft = () => {
    if (editorMode === 'create') {
      const fallback = roles.find((r) => r.id === selectedRoleId) || roles[0] || null;
      setEditorMode('edit');
      if (fallback) {
        setSelectedRoleId(fallback.id);
        syncDraftFromRole(fallback);
      }
      return;
    }
    syncDraftFromRole(selectedRole);
  };

  const handleDeleteRoleConfirm = async (fallbackRoleId?: string) => {
    if (!deleteTargetRole) return;
    setSubmittingModal(true);
    try {
      await organizationRoleApi.deleteRole(deleteTargetRole.id, fallbackRoleId);
      setDeleteModalOpen(false);
      message.success(`Đã xóa vai trò "${deleteTargetRole.name}"`);
      await loadAllData();
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể xóa vai trò'));
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleAssignMemberRole = async (membershipId: string, organizationRoleId: string) => {
    try {
      const updated = await organizationRoleApi.assignMemberRole(membershipId, organizationRoleId);
      setMembers((prev) => prev.map((m) => (m.id === membershipId ? updated : m)));
      await loadAllData();
      await fetchMyPermissions();
      message.success('Đã cập nhật vai trò cho thành viên');
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể gán vai trò cho thành viên'));
    }
  };

  const handleInviteMember = async (payload: Parameters<typeof organizationRoleApi.inviteMember>[0]) => {
    setSubmittingModal(true);
    try {
      const res = await organizationRoleApi.inviteMember(payload);
      setInviteModalOpen(false);
      setInviteResult(res);
      message.success('Đã mời thành viên và gán vai trò thành công');
      await loadAllData();
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể mời thành viên'));
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleViewMemberDetail = async (membershipId: string) => {
    setDetailDrawerOpen(true);
    setDetailLoading(true);
    try {
      const detail = await organizationRoleApi.getMemberDetail(membershipId);
      setMemberDetail(detail);
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể tải chi tiết thành viên'));
      setDetailDrawerOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleMemberStatus = async (member: OrganizationMemberItem) => {
    const nextStatus = member.status === 'suspended' ? 'active' : 'suspended';
    setUpdatingStatusId(member.id);
    try {
      const updated = await organizationRoleApi.updateMemberStatus(member.id, nextStatus);
      setMembers((prev) => prev.map((m) => (m.id === member.id ? updated : m)));
      setMemberDetail((prev) =>
        prev && prev.id === member.id
          ? { ...prev, status: updated.status }
          : prev,
      );
      message.success(
        nextStatus === 'suspended'
          ? 'Đã khóa tài khoản thành viên khỏi doanh nghiệp'
          : 'Đã mở khóa tài khoản thành viên',
      );
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể cập nhật trạng thái thành viên'));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleCopyInviteText = async () => {
    if (!inviteResult?.inviteInfo) return;
    const info = inviteResult.inviteInfo;
    const roleLabel = inviteResult.organizationRole?.name || inviteResult.roleTitle || inviteResult.role;
    const email = inviteResult.user?.email || '';
    const lines = [
      `Bạn đã được mời tham gia hệ thống CELRA với vai trò "${roleLabel}".`,
      `Link đăng nhập: ${info.loginUrl}`,
      `Email: ${email}`,
      info.tempPassword
        ? `Mật khẩu tạm (đổi ngay khi đăng nhập lần đầu): ${info.tempPassword}`
        : `Vui lòng đăng nhập bằng mật khẩu CELRA hiện tại của bạn.`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      message.success('Đã sao chép thông tin lời mời để gửi qua Zalo/Email');
    } catch {
      message.warning('Không thể tự động sao chép, vui lòng bôi đen và copy thủ công');
    }
  };

  if (loading && roles.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card
        bordered={false}
        style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <Space align="center" size={8}>
            <SafetyCertificateOutlined style={{ fontSize: 22, color: '#1677ff' }} />
            <Title level={4} style={{ margin: 0 }}>
              Cấu hình Vai trò & Phân quyền Động
            </Title>
          </Space>

          <Space style={{ marginLeft: 'auto' }}>
            <Button icon={<ReloadOutlined />} onClick={loadAllData} loading={loading}>
              Làm mới
            </Button>
            {canManage && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={startCreateNewRole}
              >
                Tạo vai trò mới
              </Button>
            )}
          </Space>
        </div>
      </Card>

      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'matrix' | 'members')}
        items={[
          ...(canViewRoles
            ? [
                {
                  key: 'matrix',
                  label: (
                    <span>
                      <SafetyCertificateOutlined /> Vai trò & Ma trận quyền ({roles.length})
                    </span>
                  ),
                  children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={8}>
                  <Card
                    title="Danh sách Vai trò"
                    size="small"
                    bordered={false}
                    style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {roles.map((role) => {
                        const isSelected = editorMode === 'edit' && role.id === selectedRoleId;
                        return (
                          <div
                            key={role.id}
                            onClick={() => handleSelectRole(role)}
                            style={{
                              padding: 12,
                              borderRadius: 10,
                              cursor: 'pointer',
                              border: isSelected
                                ? '1.5px solid #1677ff'
                                : '1px solid #e2e8f0',
                              background: isSelected ? '#f0f7ff' : '#ffffff',
                              transition: 'all 0.15s',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: 8,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 14 }}>
                                  {role.name}
                                </div>
                                <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  <Tag
                                    color="default"
                                    style={{ fontFamily: 'monospace', margin: 0, fontSize: 11 }}
                                  >
                                    {role.code}
                                  </Tag>
                                  {role.isProtected && (
                                    <Tag color="gold" icon={<LockOutlined />} style={{ margin: 0 }}>
                                      Toàn quyền
                                    </Tag>
                                  )}
                                  {!role.isActive && (
                                    <Tag color="red" style={{ margin: 0 }}>
                                      Tạm ngưng
                                    </Tag>
                                  )}
                                </div>
                              </div>

                              <Tag color="blue" style={{ margin: 0 }}>
                                {role.memberCount} người
                              </Tag>
                            </div>

                            {role.description && (
                              <div
                                style={{
                                  marginTop: 6,
                                  fontSize: 12,
                                  color: '#64748b',
                                  lineHeight: 1.4,
                                }}
                              >
                                {role.description}
                              </div>
                            )}

                            {canManage && (
                              <div
                                style={{
                                  marginTop: 8,
                                  paddingTop: 8,
                                  borderTop: '1px dashed #e2e8f0',
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  gap: 4,
                                }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Tooltip title="Nhân bản thành vai trò mới">
                                  <Button
                                    size="small"
                                    type="text"
                                    icon={<CopyOutlined />}
                                    onClick={() => startCloneFromRole(role)}
                                  />
                                </Tooltip>
                                {!role.isProtected && !role.isSystem && (
                                  <Tooltip title="Xóa vai trò">
                                    <Button
                                      size="small"
                                      type="text"
                                      danger
                                      icon={<DeleteOutlined />}
                                      onClick={() => {
                                        setDeleteTargetRole(role);
                                        setDeleteModalOpen(true);
                                      }}
                                    />
                                  </Tooltip>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </Col>

                <Col xs={24} lg={16}>
                  <Card
                    size="small"
                    bordered={false}
                    style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
                    title={
                      editorMode === 'create' ? (
                        <Space wrap>
                          <Tag color="green" style={{ fontSize: 13, margin: 0 }}>
                            Tạo vai trò mới
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Nhập tên, mã vai trò và tích chọn quyền bên dưới
                          </Text>
                        </Space>
                      ) : selectedRole ? (
                        <Space wrap>
                          <span>Cấu hình vai trò:</span>
                          <Tag color="blue" style={{ fontSize: 13, margin: 0 }}>
                            {selectedRole.name} ({selectedRole.code})
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {isSelectedProtected
                              ? 'Luôn sở hữu toàn bộ quyền'
                              : `Đã bật ${draftPermissions.length} quyền`}
                          </Text>
                        </Space>
                      ) : (
                        'Chọn một vai trò để cấu hình'
                      )
                    }
                    extra={
                      canManage &&
                      (editorMode === 'create' || selectedRole) && (
                        <Space>
                          {isMatrixDirty && (
                            <Button
                              size="small"
                              disabled={savingMatrix}
                              onClick={handleCancelDraft}
                            >
                              Hủy bỏ
                            </Button>
                          )}
                          <Button
                            type="primary"
                            icon={<SaveOutlined />}
                            disabled={
                              editorMode === 'edit' &&
                              !isMatrixDirty
                            }
                            loading={savingMatrix}
                            onClick={handleSaveRoleAndPermissions}
                            style={{
                              background:
                                editorMode === 'create' || isMatrixDirty ? '#10b981' : undefined,
                              borderColor:
                                editorMode === 'create' || isMatrixDirty ? '#10b981' : undefined,
                            }}
                          >
                            {editorMode === 'create' ? 'Lưu vai trò mới' : 'Lưu'}
                          </Button>
                        </Space>
                      )
                    }
                  >
                    {editorMode === 'edit' && !selectedRole ? (
                      <Empty description="Chưa có vai trò nào được chọn" />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {/* Khối nhập Tên vai trò, Mã vai trò & Mô tả ngay phía trên bảng phân quyền */}
                        <div
                          style={{
                            padding: '14px 16px',
                            borderRadius: 10,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <Row gutter={[12, 12]}>
                            <Col xs={24} md={12}>
                              <div style={{ marginBottom: 4, fontSize: 12.5, fontWeight: 600, color: '#334155' }}>
                                Tên vai trò <span style={{ color: '#ef4444' }}>*</span>
                              </div>
                              <Input
                                disabled={!canManage}
                                placeholder="Ví dụ: Kế toán thuế tổng hợp"
                                value={draftName}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDraftName(val);
                                  if (editorMode === 'create' && !codeManuallyEdited) {
                                    setDraftCode(slugifyRoleCode(val));
                                  }
                                }}
                              />
                            </Col>

                            <Col xs={24} md={12}>
                              <div style={{ marginBottom: 4, fontSize: 12.5, fontWeight: 600, color: '#334155' }}>
                                Mã vai trò <span style={{ color: '#ef4444' }}>*</span>
                              </div>
                              <Tooltip
                                title={
                                  isCodeLocked
                                    ? 'Mã vai trò được khóa vì đây là vai trò mặc định hoặc đang có thành viên sử dụng'
                                    : 'Tự động chuẩn hóa UPPER_SNAKE_CASE (VD: KE_TOAN_THUE)'
                                }
                              >
                                <Input
                                  disabled={!canManage || isCodeLocked}
                                  placeholder="KE_TOAN_THUE"
                                  style={{ textTransform: 'uppercase', fontFamily: 'monospace' }}
                                  value={draftCode}
                                  onChange={(e) => {
                                    setCodeManuallyEdited(true);
                                    setDraftCode(e.target.value.toUpperCase());
                                  }}
                                />
                              </Tooltip>
                            </Col>

                            <Col xs={24} md={12}>
                              <div style={{ marginBottom: 4, fontSize: 12.5, fontWeight: 600, color: '#334155' }}>
                                Mô tả
                              </div>
                              <Input.TextArea
                                rows={2}
                                maxLength={300}
                                disabled={!canManage}
                                placeholder="Mô tả phạm vi công việc của vai trò này..."
                                value={draftDescription}
                                onChange={(e) => setDraftDescription(e.target.value)}
                              />
                            </Col>

                            <Col xs={24} md={12}>
                              <Row gutter={[12, 8]}>
                                {!isSelectedProtected && (
                                  <Col xs={24} sm={16}>
                                    <div style={{ marginBottom: 4, fontSize: 12.5, fontWeight: 600, color: '#334155' }}>
                                      Nhóm nghiệp vụ kế thừa
                                    </div>
                                    <Select
                                      style={{ width: '100%' }}
                                      disabled={!canManage}
                                      value={
                                        draftBaseSystemRole === 'owner'
                                          ? 'internal_accountant'
                                          : draftBaseSystemRole
                                      }
                                      onChange={(v) => setDraftBaseSystemRole(v)}
                                      options={baseRoleOptions}
                                    />
                                  </Col>
                                )}
                                {!isSelectedProtected && (
                                  <Col xs={24} sm={8}>
                                    <div style={{ marginBottom: 4, fontSize: 12.5, fontWeight: 600, color: '#334155' }}>
                                      Trạng thái
                                    </div>
                                    <div style={{ height: 32, display: 'flex', alignItems: 'center' }}>
                                      <Switch
                                        disabled={!canManage}
                                        checked={draftIsActive}
                                        onChange={setDraftIsActive}
                                        checkedChildren="Bật"
                                        unCheckedChildren="Tắt"
                                      />
                                    </div>
                                  </Col>
                                )}
                              </Row>
                            </Col>
                          </Row>
                        </div>

                        {isSelectedProtected && (
                          <Alert
                            type="info"
                            showIcon
                            message="Vai trò Chủ doanh nghiệp (OWNER) được khóa toàn quyền mặc định"
                            description="Mọi chức năng hiện tại và chức năng mới thêm sau này đều tự động khả dụng cho Chủ doanh nghiệp để tránh tự khóa quyền quản trị."
                          />
                        )}

                        {!isSelectedProtected && draftPermissions.length === 0 && (
                          <Alert
                            type="warning"
                            showIcon
                            message="Vai trò này hiện chưa được cấp quyền chức năng nào."
                          />
                        )}

                        <Input
                          allowClear
                          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                          placeholder="Tìm nhanh theo tên nhóm chức năng hoặc mã quyền (vd: Thuế TNDN, cit_ledger, verify)..."
                          value={searchKeyword}
                          onChange={(e) => setSearchKeyword(e.target.value)}
                        />

                        <ConfigProvider
                          theme={{
                            components: {
                              Table: {
                                headerBg: '#0284c7',
                                headerColor: '#ffffff',
                                headerSortActiveBg: '#0369a1',
                                borderColor: '#e2e8f0',
                              },
                            },
                          }}
                        >
                          <Table<PermissionModuleGroup>
                            rowKey="moduleCode"
                            size="middle"
                            bordered
                            pagination={false}
                            dataSource={filteredModules}
                            locale={{
                              emptyText: <Empty description="Không tìm thấy chức năng phù hợp" />,
                            }}
                            scroll={{ x: 680 }}
                            expandable={{
                              expandedRowKeys: expandedModuleKeys,
                              showExpandColumn: false,
                              expandedRowRender: (mod) => (
                                <div
                                  style={{
                                    background: '#f8fafc',
                                    padding: '10px 14px',
                                    borderRadius: 8,
                                    border: '1px solid #e2e8f0',
                                  }}
                                >
                                  <div style={{ marginBottom: 8 }}>
                                    <Text strong style={{ fontSize: 12.5, color: '#334155' }}>
                                      Chi tiết quyền trong nhóm {mod.moduleName} (bao gồm quyền đặc thù & mở rộng):
                                    </Text>
                                  </div>
                                  <div
                                    style={{
                                      display: 'grid',
                                      gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px, 100%), 1fr))',
                                      gap: 8,
                                    }}
                                  >
                                    {mod.permissions.map((perm) => {
                                      const checked =
                                        isSelectedProtected ||
                                        draftPermissions.includes(perm.code);
                                      return (
                                        <div
                                          key={perm.code}
                                          style={{
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: 8,
                                            padding: '6px 10px',
                                            background: '#ffffff',
                                            borderRadius: 6,
                                            border: checked
                                              ? '1px solid #93c5fd'
                                              : '1px solid #e2e8f0',
                                          }}
                                        >
                                          <Checkbox
                                            checked={checked}
                                            disabled={isSelectedProtected || !canManage}
                                            onChange={(e) =>
                                              togglePermission(perm.code, e.target.checked)
                                            }
                                          />
                                          <div style={{ minWidth: 0, flex: 1 }}>
                                            <Space size={6} wrap>
                                              <Text strong style={{ fontSize: 12.5 }}>
                                                {perm.name}
                                              </Text>
                                            </Space>
                                            <div style={{ marginTop: 2 }}>
                                              <Tag
                                                color={actionTagColors[perm.action] || 'default'}
                                                style={{ margin: 0, fontSize: 10 }}
                                              >
                                                {perm.action.toUpperCase()}
                                              </Tag>
                                              <Text
                                                type="secondary"
                                                style={{
                                                  marginLeft: 6,
                                                  fontSize: 11,
                                                  fontFamily: 'monospace',
                                                }}
                                              >
                                                {perm.code}
                                              </Text>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ),
                            }}
                            columns={[
                              {
                                title: (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                                    <Checkbox
                                      disabled={isSelectedProtected || !canManage}
                                      checked={allModulesCheckState.checked}
                                      indeterminate={allModulesCheckState.indeterminate}
                                      onChange={(e) =>
                                        toggleCodesGroup(allVisibleCodes, e.target.checked)
                                      }
                                    />
                                    <span style={{ color: '#ffffff', fontWeight: 600 }}>
                                      Modules
                                    </span>
                                  </div>
                                ),
                                key: 'module',
                                width: 250,
                                render: (_, mod) => {
                                  const modCodes = mod.permissions.map((p) => p.code);
                                  const selectedCount = isSelectedProtected
                                    ? modCodes.length
                                    : modCodes.filter((c) => draftPermissions.includes(c)).length;
                                  const allChecked =
                                    modCodes.length > 0 && selectedCount === modCodes.length;
                                  const indeterminate =
                                    selectedCount > 0 && selectedCount < modCodes.length;

                                  return (
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                      <Checkbox
                                        style={{ marginTop: 2 }}
                                        disabled={isSelectedProtected || !canManage}
                                        checked={allChecked}
                                        indeterminate={indeterminate}
                                        onChange={(e) =>
                                          toggleModuleAll(mod, e.target.checked)
                                        }
                                      />
                                      <Text strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                                        {mod.moduleName}
                                      </Text>
                                    </div>
                                  );
                                },
                              },
                              ...(['view', 'create', 'update', 'delete'] as const).map(
                                (actionKey) => {
                                  const labelMap: Record<CrudAction, string> = {
                                    view: 'Xem',
                                    create: 'Thêm mới',
                                    update: 'Sửa',
                                    delete: 'Xóa',
                                  };
                                  const colState = getColumnCheckState(actionKey);

                                  return {
                                    title: (
                                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                                        <Checkbox
                                          disabled={
                                            !colState.hasAny || isSelectedProtected || !canManage
                                          }
                                          checked={colState.checked}
                                          indeterminate={colState.indeterminate}
                                          onChange={(e) =>
                                            toggleCodesGroup(colState.codes, e.target.checked)
                                          }
                                        />
                                        <span style={{ color: '#ffffff', fontWeight: 600 }}>
                                          {labelMap[actionKey]}
                                        </span>
                                      </div>
                                    ),
                                    key: actionKey,
                                    width: actionKey === 'create' ? 120 : 100,
                                    align: 'center' as const,
                                    render: (_: unknown, mod: PermissionModuleGroup) => {
                                      const actionCodes = getModuleActionCodes(mod, actionKey);
                                      if (actionCodes.length === 0) {
                                        return null;
                                      }
                                      const count = isSelectedProtected
                                        ? actionCodes.length
                                        : actionCodes.filter((c) =>
                                            draftPermissions.includes(c),
                                          ).length;
                                      const checked = count === actionCodes.length;
                                      const indeterminate =
                                        count > 0 && count < actionCodes.length;

                                      return (
                                        <Checkbox
                                          disabled={isSelectedProtected || !canManage}
                                          checked={checked}
                                          indeterminate={indeterminate}
                                          onChange={(e) =>
                                            toggleCodesGroup(actionCodes, e.target.checked)
                                          }
                                        />
                                      );
                                    },
                                  };
                                },
                              ),
                              {
                                title: (
                                  <span style={{ color: '#ffffff', fontWeight: 600 }}>
                                    Phân quyền chi tiết
                                  </span>
                                ),
                                key: 'details',
                                width: 155,
                                align: 'center',
                                render: (_, mod) => {
                                  const isExpanded = expandedModuleKeys.includes(mod.moduleCode);
                                  const extraCount = mod.permissions.filter(
                                    (p) =>
                                      !['view', 'create', 'update', 'delete'].includes(p.action),
                                  ).length;
                                  const extraEnabledCount = isSelectedProtected
                                    ? extraCount
                                    : mod.permissions.filter(
                                        (p) =>
                                          !['view', 'create', 'update', 'delete'].includes(
                                            p.action,
                                          ) && draftPermissions.includes(p.code),
                                      ).length;

                                  return (
                                    <Tooltip
                                      title={
                                        isExpanded
                                          ? 'Thu gọn chi tiết quyền'
                                          : 'Mở rộng để xem toàn bộ quyền (duyệt, import, quản lý...)'
                                      }
                                    >
                                      <Button
                                        size="small"
                                        onClick={() => toggleModuleExpand(mod.moduleCode)}
                                        style={{
                                          minWidth: 72,
                                          borderColor: isExpanded ? '#1677ff' : '#cbd5e1',
                                          color: isExpanded ? '#1677ff' : '#334155',
                                        }}
                                      >
                                        <Space size={4}>
                                          {extraCount > 0 && (
                                            <span style={{ fontSize: 11.5 }}>
                                              {extraEnabledCount}/{extraCount}
                                            </span>
                                          )}
                                          {isExpanded ? (
                                            <UpOutlined style={{ fontSize: 11 }} />
                                          ) : (
                                            <DownOutlined style={{ fontSize: 11 }} />
                                          )}
                                        </Space>
                                      </Button>
                                    </Tooltip>
                                  );
                                },
                              },
                            ]}
                          />
                        </ConfigProvider>

                        {canManage && (editorMode === 'create' || selectedRole) && (
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'center',
                              gap: 12,
                              padding: '12px 0 4px',
                              borderTop: '1px solid #f1f5f9',
                            }}
                          >
                            <Button
                              type="primary"
                              icon={<SaveOutlined />}
                              disabled={editorMode === 'edit' && !isMatrixDirty}
                              loading={savingMatrix}
                              onClick={handleSaveRoleAndPermissions}
                              style={{
                                background:
                                  editorMode === 'create' || isMatrixDirty ? '#10b981' : undefined,
                                borderColor:
                                  editorMode === 'create' || isMatrixDirty ? '#10b981' : undefined,
                                minWidth: 110,
                              }}
                            >
                              {editorMode === 'create' ? 'Lưu vai trò mới' : 'Lưu'}
                            </Button>
                            <Button
                              danger
                              type="text"
                              disabled={
                                (editorMode === 'edit' && !isMatrixDirty) || savingMatrix
                              }
                              onClick={handleCancelDraft}
                            >
                              Hủy bỏ
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                </Col>
              </Row>
            ),
                },
              ]
            : []),
          ...(canViewMembers
            ? [
                {
                  key: 'members',
                  label: (
                    <span>
                      <TeamOutlined /> Thành viên & Gán vai trò ({members.length})
                    </span>
                  ),
                  children: (
              <Card
                bordered={false}
                style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
                extra={
                  canInvite && (
                    <Button
                      type="primary"
                      icon={<UserAddOutlined />}
                      onClick={() => setInviteModalOpen(true)}
                    >
                      Mời thành viên
                    </Button>
                  )
                }
              >
                <Table<OrganizationMemberItem>
                  rowKey="id"
                  dataSource={members}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 'max-content' }}
                  columns={[
                    {
                      title: 'Thành viên',
                      key: 'user',
                      render: (_, record) => (
                        <div>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>
                            {record.user?.name || 'Thành viên'}
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {record.user?.email}
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Phòng ban',
                      key: 'department',
                      render: (_, record) =>
                        record.department ? (
                          <Tag>{record.department.name}</Tag>
                        ) : (
                          <Text type="secondary">Chưa gán</Text>
                        ),
                    },
                    {
                      title: 'Vai trò được gán',
                      key: 'organizationRole',
                      render: (_, record) => {
                        const isTargetOwner =
                          record.organizationRole?.isProtected ||
                          record.organizationRole?.code === 'OWNER' ||
                          record.role === 'owner';

                        if (!canManage || (isTargetOwner && !isOwner)) {
                          return (
                            <Tag color={isTargetOwner ? 'gold' : 'blue'}>
                              {record.organizationRole
                                ? `${record.organizationRole.name} (${record.organizationRole.code})`
                                : record.roleTitle || record.role}
                            </Tag>
                          );
                        }

                        return (
                          <Select
                            style={{ minWidth: 240 }}
                            value={record.organizationRoleId || undefined}
                            placeholder="Chọn vai trò"
                            onChange={(roleId) =>
                              handleAssignMemberRole(record.id, roleId)
                            }
                            options={roles
                              .filter((r) => r.isActive && (isOwner || !r.isProtected))
                              .map((r) => ({
                                label: `${r.name} (${r.code})`,
                                value: r.id,
                              }))}
                          />
                        );
                      },
                    },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'status',
                      key: 'status',
                      render: (status: string) => {
                        const meta = getMemberStatusMeta(status);
                        return <Tag color={meta.color}>{meta.label}</Tag>;
                      },
                    },
                    {
                      title: 'Thao tác',
                      key: 'actions',
                      align: 'right',
                      render: (_, record) => {
                        const isTargetOwner =
                          record.organizationRole?.isProtected ||
                          record.organizationRole?.code === 'OWNER' ||
                          record.role === 'owner';
                        const isSelf = Boolean(currentUserId && record.userId === currentUserId);
                        const isSuspended = record.status === 'suspended';
                        const canToggleStatus =
                          canManageMembers &&
                          !isTargetOwner &&
                          !isSelf &&
                          (record.status === 'active' || record.status === 'suspended');

                        return (
                          <Space size="small">
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => handleViewMemberDetail(record.id)}
                            >
                              Chi tiết
                            </Button>

                            {canToggleStatus && (
                              <Popconfirm
                                title={
                                  isSuspended
                                    ? 'Mở khóa tài khoản thành viên?'
                                    : 'Khóa tài khoản thành viên này?'
                                }
                                description={
                                  isSuspended
                                    ? `Cho phép ${record.user?.name || record.user?.email} đăng nhập lại vào doanh nghiệp.`
                                    : `${record.user?.name || record.user?.email} sẽ bị thu hồi phiên và không thể truy cập doanh nghiệp.`
                                }
                                okText={isSuspended ? 'Mở khóa' : 'Khóa tài khoản'}
                                cancelText="Hủy"
                                okButtonProps={{
                                  danger: !isSuspended,
                                  loading: updatingStatusId === record.id,
                                }}
                                onConfirm={() => handleToggleMemberStatus(record)}
                              >
                                <Button
                                  size="small"
                                  type={isSuspended ? 'primary' : 'default'}
                                  danger={!isSuspended}
                                  loading={updatingStatusId === record.id}
                                  icon={
                                    isSuspended ? (
                                      <UnlockOutlined />
                                    ) : (
                                      <LockOutlined />
                                    )
                                  }
                                >
                                  {isSuspended ? 'Mở khóa' : 'Khóa'}
                                </Button>
                              </Popconfirm>
                            )}
                          </Space>
                        );
                      },
                    },
                  ]}
                />
              </Card>
            ),
                },
              ]
            : []),
        ]}
      />

      <DeleteRoleModal
        open={deleteModalOpen}
        role={deleteTargetRole}
        allRoles={roles}
        submitting={submittingModal}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteRoleConfirm}
      />

      <InviteMemberModal
        open={inviteModalOpen}
        roles={roles}
        departments={departments}
        submitting={submittingModal}
        onCancel={() => setInviteModalOpen(false)}
        onSubmit={handleInviteMember}
      />

      <MemberDetailDrawer
        open={detailDrawerOpen}
        loading={detailLoading}
        updatingStatus={Boolean(
          memberDetail && updatingStatusId === memberDetail.id,
        )}
        memberDetail={memberDetail}
        currentUserId={currentUserId}
        canManageMembers={canManageMembers}
        onClose={() => setDetailDrawerOpen(false)}
        onToggleStatus={handleToggleMemberStatus}
      />

      <Modal
        open={Boolean(inviteResult)}
        title={
          <Space>
            <MailOutlined style={{ color: '#1677ff' }} />
            <span>Thông tin kích hoạt thành viên mới</span>
          </Space>
        }
        onCancel={() => setInviteResult(null)}
        footer={[
          <Button key="copy" type="primary" icon={<CopyOutlined />} onClick={handleCopyInviteText}>
            Sao chép lời mời gửi Zalo
          </Button>,
          <Button key="close" onClick={() => setInviteResult(null)}>
            Đóng
          </Button>,
        ]}
      >
        {inviteResult?.inviteInfo && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Alert
              type={inviteResult.inviteInfo.emailSent ? 'success' : 'warning'}
              showIcon
              message={
                inviteResult.inviteInfo.emailSent
                  ? `Đã gửi email mời tới ${inviteResult.user?.email}`
                  : 'Email chưa gửi tự động (chưa cấu hình Brevo)'
              }
              description={
                inviteResult.inviteInfo.emailSent
                  ? 'Bạn vẫn có thể sao chép thông tin bên dưới để gửi nhanh qua Zalo nếu cần.'
                  : 'Vui lòng bấm "Sao chép lời mời gửi Zalo" bên dưới để gửi trực tiếp cho nhân viên.'
              }
            />

            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: 13,
              }}
            >
              <div>
                <Text type="secondary">Thành viên: </Text>
                <Text strong>{inviteResult.user?.name}</Text> ({inviteResult.user?.email})
              </div>
              <div>
                <Text type="secondary">Vai trò: </Text>
                <Tag color="blue" style={{ margin: 0 }}>
                  {inviteResult.organizationRole?.name || inviteResult.roleTitle || inviteResult.role}
                </Tag>
              </div>
              <div>
                <Text type="secondary">Link đăng nhập: </Text>
                <Text code>{inviteResult.inviteInfo.loginUrl}</Text>
              </div>
              {inviteResult.inviteInfo.isNewUser && inviteResult.inviteInfo.tempPassword ? (
                <div>
                  <Text type="secondary">Mật khẩu tạm (1 lần): </Text>
                  <Text code strong style={{ color: '#0052cc', fontSize: 14 }}>
                    {inviteResult.inviteInfo.tempPassword}
                  </Text>
                  <div style={{ fontSize: 11.5, color: '#b45309', marginTop: 4 }}>
                    * Nhân viên sẽ bị bắt buộc đổi mật khẩu ngay khi đăng nhập lần đầu.
                  </div>
                </div>
              ) : (
                <div>
                  <Text type="secondary">Tài khoản: </Text>
                  <Text>Đã có tài khoản từ trước, đăng nhập bằng mật khẩu hiện tại.</Text>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

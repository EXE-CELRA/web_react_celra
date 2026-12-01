import type { ProfileModalProps } from '../../interfaces';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Button,
  message,
  Avatar,
  Tag,
  Row,
  Col,
  Divider,
  Spin,
} from 'antd';
import {
  UserOutlined,
  PhoneOutlined,
  MailOutlined,
  SaveOutlined,
  CloseOutlined,
  BankOutlined,
  CrownOutlined,
  CameraOutlined,
  IdcardOutlined,
  TeamOutlined,
  DollarOutlined,
  AppstoreOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgStore } from '../../store/useOrgStore';
import { usePermissionStore } from '../../pages/OrganizationRoles/usePermissionStore';
import {
  COMPANY_TYPE_MAP,
  COMPANY_TYPE_OPTIONS,
  INDUSTRY_LABEL_MAP,
  INDUSTRY_OPTIONS,
  SUPPORTED_COMPANY_TYPE_SET,
  SUPPORTED_INDUSTRY_TAG_SET,
  type BusinessProfileData,
} from '../../constants/businessProfile';

interface ProfileFormValues {
  // Thông tin doanh nghiệp
  taxCode?: string;
  companyName?: string;
  companyTypeTag?: string;
  charterCapital?: number;
  employeeCount?: number;
  industryTags?: string[];
  // Thông tin tài khoản cá nhân
  name: string;
  phone?: string;
  email: string;
}

interface CachedSurveySnapshot {
  charterCapital?: number;
  companyTypeTag?: string;
  industryTags?: string[];
}

function readCachedSurvey(orgId?: string | null): CachedSurveySnapshot | null {
  if (!orgId) return null;
  try {
    const raw = localStorage.getItem(`celra_survey_profile_${orgId}`);
    return raw ? (JSON.parse(raw) as CachedSurveySnapshot) : null;
  } catch {
    return null;
  }
}

function areStringArraysEqual(a: string[] = [], b: string[] = []): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((val, idx) => val === sortedB[idx]);
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const e = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const apiMsg = e.response?.data?.message;
    if (Array.isArray(apiMsg) && apiMsg.length > 0) {
      return apiMsg[0];
    }
    if (typeof apiMsg === 'string' && apiMsg.trim()) {
      return apiMsg;
    }
    if (typeof e.message === 'string' && e.message.trim()) {
      return e.message;
    }
  }
  return fallback;
}

const ReadOnlyField: React.FC<{
  label: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  marginBottom?: number;
}> = ({ label, icon, children, marginBottom = 14 }) => (
  <div style={{ marginBottom }}>
    <div
      style={{
        fontWeight: 600,
        color: '#1e293b',
        fontSize: 13,
        marginBottom: 6,
      }}
    >
      {label}
    </div>
    <div
      style={{
        minHeight: 40,
        padding: '8px 12px',
        borderRadius: 10,
        border: '1px solid #cbd5e1',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontSize: 14,
        lineHeight: 1.5,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        userSelect: 'text',
        cursor: 'text',
        wordBreak: 'break-word',
      }}
    >
      {icon && (
        <span
          style={{
            color: '#94a3b8',
            display: 'inline-flex',
            alignItems: 'center',
            flexShrink: 0,
            userSelect: 'none',
          }}
        >
          {icon}
        </span>
      )}
      <div style={{ flex: 1, minWidth: 0, userSelect: 'text' }}>{children}</div>
    </div>
  </div>
);

export const ProfileModal: React.FC<ProfileModalProps> = ({ open, onClose }) => {
  const [form] = Form.useForm<ProfileFormValues>();
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fetchState, setFetchState] = useState<{
    orgId: string | null;
    profile: BusinessProfileData | null;
  }>({ orgId: null, profile: null });

  const { user, updateProfile } = useAuthStore();
  const { activeOrg, fetchBusinessProfile, updateBusinessProfile } = useOrgStore();
  const { isOwner, permissions } = usePermissionStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingAvatar, setPendingAvatar] = useState<string | null>(null);
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);

  const displayName = user?.name || user?.fullName || 'Chủ doanh nghiệp';
  const displayEmail = user?.email || '';
  const displayPhone = user?.phone || user?.phoneNumber || '';
  const displayRole = user?.roleTitle || user?.role || user?.systemRole || 'Chủ doanh nghiệp';
  const activeOrgId = activeOrg?.id || null;
  const loadedBusinessProfile =
    activeOrgId && fetchState.orgId === activeOrgId ? fetchState.profile : null;
  const isLoadingProfile = Boolean(open && activeOrgId && fetchState.orgId !== activeOrgId);

  const hasOrganization = Boolean(activeOrgId);
  const canEditOrg =
    !hasOrganization ||
    isOwner ||
    user?.role === 'owner' ||
    activeOrg?.myRole === 'owner' ||
    permissions.includes('organization.update');

  // Giá trị hiển thị chuẩn ở chế độ Xem (text thuần bôi đen copy thoải mái)
  const resolvedViewData = useMemo(() => {
    const cachedSurvey = loadedBusinessProfile ? null : readCachedSurvey(activeOrgId);

    const fallbackIndustries = (
      Array.isArray(cachedSurvey?.industryTags) && cachedSurvey.industryTags.length > 0
        ? cachedSurvey.industryTags
        : (activeOrg?.industry || '').split(',').map((t) => t.trim())
    ).filter((t) => SUPPORTED_INDUSTRY_TAG_SET.has(t));

    const rawCompanyType =
      loadedBusinessProfile?.companyTypeTag ||
      cachedSurvey?.companyTypeTag ||
      (activeOrg?.legalType?.toLowerCase().includes('một thành viên') ||
      activeOrg?.legalType?.toLowerCase().includes('1 thành viên')
        ? 'TAG_TNHH_1TV'
        : activeOrg?.legalType?.toLowerCase().includes('tnhh')
          ? 'TAG_TNHH_2TV'
          : undefined);

    const companyTypeTag =
      rawCompanyType && SUPPORTED_COMPANY_TYPE_SET.has(rawCompanyType)
        ? rawCompanyType
        : undefined;

    const legalTypeLabel =
      (companyTypeTag && COMPANY_TYPE_MAP[companyTypeTag]) ||
      loadedBusinessProfile?.legalType ||
      activeOrg?.legalType ||
      'Chưa cập nhật';

    const industryTags = loadedBusinessProfile
      ? (loadedBusinessProfile.industryTags || []).filter((tag) =>
          SUPPORTED_INDUSTRY_TAG_SET.has(tag),
        )
      : fallbackIndustries;

    return {
      taxCode: loadedBusinessProfile?.taxCode ?? activeOrg?.taxCode ?? '',
      companyName: loadedBusinessProfile?.name ?? activeOrg?.legalName ?? activeOrg?.name ?? '',
      companyTypeTag,
      legalTypeLabel,
      charterCapital: loadedBusinessProfile?.charterCapital ?? cachedSurvey?.charterCapital ?? 0,
      employeeCount: loadedBusinessProfile?.employeeCount ?? activeOrg?.employeeCount ?? 1,
      industryTags,
    };
  }, [
    activeOrg?.employeeCount,
    activeOrg?.industry,
    activeOrg?.legalName,
    activeOrg?.legalType,
    activeOrg?.name,
    activeOrg?.taxCode,
    activeOrgId,
    loadedBusinessProfile,
  ]);

  // Đồng bộ giá trị vào AntD Form khi mở chế độ chỉnh sửa hoặc hủy chỉnh sửa
  const syncFormToValues = useCallback(
    (profile: BusinessProfileData | null) => {
      const currentUser = useAuthStore.getState().user;
      const currentOrg = useOrgStore.getState().activeOrg;
      const cachedSurvey = profile ? null : readCachedSurvey(currentOrg?.id);

      const fallbackIndustries = (
        Array.isArray(cachedSurvey?.industryTags) && cachedSurvey.industryTags.length > 0
          ? cachedSurvey.industryTags
          : (currentOrg?.industry || '').split(',').map((t) => t.trim())
      ).filter((t) => SUPPORTED_INDUSTRY_TAG_SET.has(t));

      const rawCompanyType =
        profile?.companyTypeTag ||
        cachedSurvey?.companyTypeTag ||
        (currentOrg?.legalType?.toLowerCase().includes('một thành viên') ||
        currentOrg?.legalType?.toLowerCase().includes('1 thành viên')
          ? 'TAG_TNHH_1TV'
          : currentOrg?.legalType?.toLowerCase().includes('tnhh')
            ? 'TAG_TNHH_2TV'
            : undefined);

      const companyTypeTag =
        rawCompanyType && SUPPORTED_COMPANY_TYPE_SET.has(rawCompanyType)
          ? rawCompanyType
          : undefined;

      const industryTags = profile
        ? (profile.industryTags || []).filter((tag) => SUPPORTED_INDUSTRY_TAG_SET.has(tag))
        : fallbackIndustries;

      form.setFieldsValue({
        name: currentUser?.name || currentUser?.fullName || 'Chủ doanh nghiệp',
        email: currentUser?.email || '',
        phone: currentUser?.phone || currentUser?.phoneNumber || '',
        taxCode: profile?.taxCode ?? currentOrg?.taxCode ?? '',
        companyName: profile?.name ?? currentOrg?.legalName ?? currentOrg?.name ?? '',
        companyTypeTag,
        charterCapital: profile?.charterCapital ?? cachedSurvey?.charterCapital ?? 0,
        employeeCount: profile?.employeeCount ?? currentOrg?.employeeCount ?? 1,
        industryTags,
      });
    },
    [form],
  );

  const handleClose = () => {
    setIsEditing(false);
    setPendingAvatar(null);
    setFetchState({ orgId: null, profile: null });
    onClose();
  };

  const handleStartEdit = () => {
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setPendingAvatar(null);
    setIsEditing(false);
  };

  // Nạp dữ liệu mới nhất từ Database khi mở Modal hoặc đổi doanh nghiệp
  useEffect(() => {
    if (!open || !activeOrgId) return;
    let isActive = true;

    fetchBusinessProfile(activeOrgId)
      .then((profile) => {
        if (!isActive) return;
        setFetchState({ orgId: activeOrgId, profile });
      })
      .catch(() => {
        if (!isActive) return;
        setFetchState({ orgId: activeOrgId, profile: null });
      });

    return () => {
      isActive = false;
    };
  }, [open, activeOrgId, fetchBusinessProfile]);

  // Chỉ đổ dữ liệu vào AntD Form khi Form chỉnh sửa đã mount
  useEffect(() => {
    if (open && isEditing) {
      syncFormToValues(loadedBusinessProfile);
    }
  }, [open, isEditing, loadedBusinessProfile, syncFormToValues]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      message.error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      message.error('Kích thước ảnh tối đa là 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        // Tối ưu ảnh avatar thành hình vuông 256x256 sắc nét, dung lượng nhẹ
        let optimizedDataUrl = event.target?.result as string;
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const minDim = Math.min(img.width, img.height);
          const startX = (img.width - minDim) / 2;
          const startY = (img.height - minDim) / 2;
          ctx.drawImage(img, startX, startY, minDim, minDim, 0, 0, size, size);
          optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.88);
        }

        setPendingAvatar(optimizedDataUrl);

        if (isEditing) {
          message.success('Đã tải ảnh lên bản xem trước. Bấm "Lưu thay đổi" để áp dụng!');
          return;
        }

        // Ở chế độ xem: tự động lưu ảnh đại diện ngay sau khi chọn
        try {
          setIsUpdatingAvatar(true);
          await updateProfile({
            name: displayName,
            phone: displayPhone,
            avatar: optimizedDataUrl,
          });
          setPendingAvatar(null);
          message.success('Đã cập nhật ảnh đại diện thành công!');
        } catch (err: unknown) {
          setPendingAvatar(null);
          message.error(
            getApiErrorMessage(err, 'Không thể cập nhật ảnh đại diện. Vui lòng thử lại!'),
          );
        } finally {
          setIsUpdatingAvatar(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!isEditing) return;

    try {
      const values = await form.validateFields();
      setIsSubmitting(true);

      const nextName = values.name.trim();
      const nextPhone = values.phone ? values.phone.trim() : '';
      const nextAvatar = pendingAvatar || user?.avatar || undefined;

      const hasPersonalChanged =
        nextName !== displayName ||
        nextPhone !== displayPhone ||
        Boolean(pendingAvatar && pendingAvatar !== user?.avatar);

      let hasBusinessChanged = false;
      const businessPayload = {
        employeeCount: Number(values.employeeCount ?? 1),
        industryTags: Array.isArray(values.industryTags) ? values.industryTags : [],
      };

      if (activeOrg?.id && canEditOrg) {
        if (!loadedBusinessProfile) {
          hasBusinessChanged = true;
        } else {
          const currentIndustries = (loadedBusinessProfile.industryTags || []).filter((tag) =>
            SUPPORTED_INDUSTRY_TAG_SET.has(tag),
          );
          hasBusinessChanged =
            businessPayload.employeeCount !== (loadedBusinessProfile.employeeCount ?? 1) ||
            !areStringArraysEqual(businessPayload.industryTags, currentIndustries);
        }
      }

      if (!hasBusinessChanged && !hasPersonalChanged) {
        message.info('Không có thay đổi nào cần lưu.');
        setIsEditing(false);
        return;
      }

      // Cập nhật đồng bộ atomic 2 thông số doanh nghiệp được phép sửa (MST, Tên DN, Loại hình, Vốn điều lệ bị khóa cứng)
      if (activeOrg?.id && canEditOrg && hasBusinessChanged) {
        const updatedRes = await updateBusinessProfile(activeOrg.id, businessPayload);
        setFetchState({ orgId: activeOrg.id, profile: updatedRes.businessProfile });
      }

      // Cập nhật Họ tên, Số điện thoại & Avatar (Email đăng nhập bị khóa cứng)
      if (hasPersonalChanged) {
        await updateProfile({
          name: nextName,
          phone: nextPhone,
          avatar: nextAvatar,
        });
      }

      setPendingAvatar(null);
      setIsEditing(false);
      message.success(
        hasBusinessChanged
          ? 'Đã cập nhật Hồ sơ doanh nghiệp & đồng bộ ngữ cảnh rà soát tuân thủ!'
          : 'Cập nhật thông tin tài khoản thành công!',
      );
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return;
      }
      message.error(
        getApiErrorMessage(err, 'Không thể cập nhật Hồ sơ doanh nghiệp. Vui lòng thử lại!'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTopProfileSection = (inEditForm: boolean) => (
    <div
      style={{
        backgroundColor: '#ffffff',
        padding: '22px 22px 14px',
        position: 'relative',
      }}
    >
      <button
        onClick={handleClose}
        type="button"
        aria-label="Đóng"
        style={{
          position: 'absolute',
          top: 14,
          right: 14,
          width: 32,
          height: 32,
          borderRadius: '50%',
          backgroundColor: '#f1f5f9',
          border: '1px solid #e2e8f0',
          color: '#475569',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s',
          zIndex: 2,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#e2e8f0';
          e.currentTarget.style.color = '#0f172a';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = '#f1f5f9';
          e.currentTarget.style.color = '#475569';
        }}
      >
        <CloseOutlined style={{ fontSize: 13 }} />
      </button>

      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleAvatarChange}
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: hasOrganization ? 'flex-start' : 'center',
          flexWrap: 'wrap',
          gap: 20,
          paddingRight: hasOrganization ? 38 : 0,
        }}
      >
        {/* BÊN TRÁI: Avatar (luôn cho phép đổi ảnh tùy chọn) + badge vai trò Chủ doanh nghiệp */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            flexShrink: 0,
            minWidth: 142,
          }}
        >
          <div
            style={{
              position: 'relative',
              flexShrink: 0,
              cursor: isUpdatingAvatar ? 'wait' : 'pointer',
              opacity: isUpdatingAvatar ? 0.7 : 1,
            }}
            onClick={() => {
              if (!isUpdatingAvatar) {
                fileInputRef.current?.click();
              }
            }}
            title="Bấm để tải ảnh đại diện mới"
          >
            <Avatar
              size={84}
              src={pendingAvatar || user?.avatar}
              icon={!pendingAvatar && !user?.avatar && <UserOutlined />}
              style={{
                backgroundColor: '#eff6ff',
                color: '#1677ff',
                fontSize: 34,
                fontWeight: 700,
                boxShadow: '0 6px 16px rgba(15, 23, 42, 0.1)',
                border: '3px solid #dbeafe',
              }}
            >
              {!pendingAvatar && !user?.avatar && (displayName ? displayName.charAt(0).toUpperCase() : 'U')}
            </Avatar>
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                background: '#2563eb',
                borderRadius: '50%',
                width: 28,
                height: 28,
                border: '2px solid #ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 6px rgba(37, 99, 235, 0.35)',
                color: '#ffffff',
                cursor: 'pointer',
                transition: 'transform 0.2s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.12)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              title="Tải ảnh đại diện mới"
            >
              <CameraOutlined style={{ fontSize: 13 }} />
            </div>
          </div>

          <Tag
            style={{
              margin: 0,
              backgroundColor: '#eff6ff',
              borderColor: '#bfdbfe',
              color: '#1d4ed8',
              fontWeight: 600,
              borderRadius: 20,
              padding: '3px 14px',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <CrownOutlined style={{ color: '#f59e0b', fontSize: 12.5 }} />
            {displayRole}
          </Tag>
        </div>

        {/* BÊN PHẢI: 2 hàng xếp dọc (Hàng 1: Mã số thuế, Hàng 2: Loại hình doanh nghiệp) */}
        {hasOrganization && (
          <div
            style={{
              flex: '1 1 280px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {!inEditForm ? (
              <>
                <ReadOnlyField
                  label="Mã số thuế"
                  icon={<IdcardOutlined />}
                  marginBottom={0}
                >
                  {resolvedViewData.taxCode || 'Chưa cập nhật'}
                </ReadOnlyField>

                <ReadOnlyField
                  label="Loại hình doanh nghiệp"
                  marginBottom={0}
                >
                  {resolvedViewData.legalTypeLabel}
                </ReadOnlyField>
              </>
            ) : (
              <>
                <Form.Item
                  name="taxCode"
                  label={
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                      Mã số thuế
                    </span>
                  }
                  style={{ marginBottom: 0 }}
                >
                  <Input
                    prefix={<IdcardOutlined style={{ color: '#94a3b8' }} />}
                    size="large"
                    disabled
                    style={{ borderRadius: 10, borderColor: '#cbd5e1' }}
                  />
                </Form.Item>

                <Form.Item
                  name="companyTypeTag"
                  label={
                    <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                      Loại hình doanh nghiệp
                    </span>
                  }
                  style={{ marginBottom: 0 }}
                >
                  <Select
                    options={COMPANY_TYPE_OPTIONS}
                    placeholder="Loại hình doanh nghiệp"
                    size="large"
                    disabled
                  />
                </Form.Item>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      footer={null}
      title={null}
      closable={false}
      width={700}
      centered
      destroyOnClose
      styles={{
        body: {
          padding: 0,
          borderRadius: 16,
          overflow: 'hidden',
        },
      }}
    >
      {!isEditing ? (
        <>
          {/* 1. PHẦN ĐẦU NỀN TRẮNG: AVATAR TRÁI + MÃ SỐ THUẾ & LOẠI HÌNH BÊN PHẢI */}
          {renderTopProfileSection(false)}

          {/* 2. BODY CONTENT CHẾ ĐỘ XEM (TEXT THUẦN BÔI ĐEN COPY) */}
          <div style={{ padding: '4px 22px 18px', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
            <Spin spinning={isLoadingProfile} tip="Đang đồng bộ hồ sơ doanh nghiệp...">
              <div>
                {hasOrganization && (
                  <>
                    <Row gutter={14}>
                      {/* Tên doanh nghiệp (full chiều ngang) */}
                      <Col xs={24}>
                        <ReadOnlyField label="Tên doanh nghiệp" icon={<BankOutlined />}>
                          {resolvedViewData.companyName || 'Chưa cập nhật'}
                        </ReadOnlyField>
                      </Col>

                      {/* Ngành nghề & Hoạt động kinh doanh thực tế (full chiều ngang) */}
                      <Col xs={24}>
                        <ReadOnlyField
                          label={
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <AppstoreOutlined style={{ color: '#64748b' }} />
                              Ngành nghề &amp; Hoạt động kinh doanh thực tế
                            </span>
                          }
                        >
                          {resolvedViewData.industryTags.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                              {resolvedViewData.industryTags.map((tag) => (
                                <span
                                  key={tag}
                                  style={{
                                    display: 'inline-block',
                                    backgroundColor: '#f1f5f9',
                                    color: '#0f172a',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: 6,
                                    padding: '2px 10px',
                                    fontSize: 13,
                                    lineHeight: 1.5,
                                    userSelect: 'text',
                                  }}
                                >
                                  {INDUSTRY_LABEL_MAP[tag] || tag}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>Chưa cập nhật</span>
                          )}
                        </ReadOnlyField>
                      </Col>

                      {/* Vốn điều lệ (trái) + Quy mô nhân sự (phải) */}
                      <Col xs={24} sm={12}>
                        <ReadOnlyField
                          label="Vốn điều lệ (VNĐ)"
                          icon={<DollarOutlined />}
                          marginBottom={6}
                        >
                          {Number(resolvedViewData.charterCapital || 0).toLocaleString('vi-VN')}
                        </ReadOnlyField>
                      </Col>

                      <Col xs={24} sm={12}>
                        <ReadOnlyField
                          label="Quy mô nhân sự"
                          icon={<TeamOutlined />}
                          marginBottom={6}
                        >
                          {resolvedViewData.employeeCount}
                        </ReadOnlyField>
                      </Col>
                    </Row>

                    <Divider style={{ margin: '18px 0 16px' }} />
                  </>
                )}

                {/* PHẦN B: THÔNG TIN TÀI KHOẢN & LIÊN HỆ */}
                <div style={{ marginBottom: 14 }}>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    <UserOutlined style={{ color: '#1677ff' }} />
                    Thông tin Tài khoản &amp; Liên hệ
                  </h3>
                </div>

                <Row gutter={14}>
                  <Col xs={24} sm={12}>
                    <ReadOnlyField label="Họ và tên chủ tài khoản" icon={<UserOutlined />}>
                      {displayName}
                    </ReadOnlyField>
                  </Col>

                  <Col xs={24} sm={12}>
                    <ReadOnlyField label="Số điện thoại liên hệ" icon={<PhoneOutlined />}>
                      {displayPhone || <span style={{ color: '#94a3b8' }}>Chưa cập nhật</span>}
                    </ReadOnlyField>
                  </Col>

                  <Col xs={24}>
                    <ReadOnlyField
                      marginBottom={6}
                      icon={<MailOutlined />}
                      label="Địa chỉ email"
                    >
                      {displayEmail || 'Chưa cập nhật'}
                    </ReadOnlyField>
                  </Col>
                </Row>
              </div>
            </Spin>
          </div>
        </>
      ) : (
        <Form form={form} layout="vertical" requiredMark={false}>
          {/* 1. PHẦN ĐẦU NỀN TRẮNG Ở CHẾ ĐỘ SỬA (MÃ SỐ THUẾ & LOẠI HÌNH DISABLE) */}
          {renderTopProfileSection(true)}

          {/* 2. BODY CONTENT CHẾ ĐỘ CHỈNH SỬA */}
          <div style={{ padding: '4px 22px 18px', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
            <Spin spinning={isLoadingProfile} tip="Đang đồng bộ hồ sơ doanh nghiệp...">
              {hasOrganization && (
                <>
                  {!canEditOrg && (
                    <div style={{ marginBottom: 12 }}>
                      <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                        Chỉ xem thông tin doanh nghiệp (cần quyền cập nhật hồ sơ doanh nghiệp)
                      </Tag>
                    </div>
                  )}

                  <Row gutter={14}>
                    {/* Tên doanh nghiệp (full chiều ngang, disable) */}
                    <Col xs={24}>
                      <Form.Item
                        name="companyName"
                        label={
                          <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                            Tên doanh nghiệp
                          </span>
                        }
                        style={{ marginBottom: 14 }}
                      >
                        <Input
                          prefix={<BankOutlined style={{ color: '#94a3b8' }} />}
                          size="large"
                          disabled
                          style={{ borderRadius: 10, borderColor: '#cbd5e1' }}
                        />
                      </Form.Item>
                    </Col>

                    {/* Ngành nghề & Hoạt động kinh doanh thực tế (cho phép sửa) */}
                    <Col xs={24}>
                      <Form.Item
                        name="industryTags"
                        label={
                          <span
                            style={{
                              fontWeight: 600,
                              color: '#1e293b',
                              fontSize: 13,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <AppstoreOutlined style={{ color: '#64748b' }} />
                            Ngành nghề &amp; Hoạt động kinh doanh thực tế
                          </span>
                        }
                        rules={[
                          {
                            type: 'array',
                            min: 1,
                            message: 'Vui lòng chọn ít nhất 1 ngành nghề hoạt động',
                          },
                        ]}
                        style={{ marginBottom: 14 }}
                      >
                        <Select
                          mode="multiple"
                          allowClear
                          size="large"
                          disabled={!canEditOrg}
                          placeholder="Chọn ngành nghề kinh doanh của doanh nghiệp"
                          options={INDUSTRY_OPTIONS}
                        />
                      </Form.Item>
                    </Col>

                    {/* Vốn điều lệ (disable cố định) + Quy mô nhân sự (cho phép sửa) */}
                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="charterCapital"
                        label={
                          <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                            Vốn điều lệ (VNĐ)
                          </span>
                        }
                        style={{ marginBottom: 6 }}
                      >
                        <InputNumber<number>
                          min={0}
                          size="large"
                          disabled
                          style={{ width: '100%', borderRadius: 10 }}
                          prefix={<DollarOutlined style={{ color: '#94a3b8' }} />}
                          formatter={(value) =>
                            value !== undefined && value !== null && `${value}` !== ''
                              ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
                              : ''
                          }
                          parser={(value) => Number((value || '').replace(/[^\d]/g, '')) || 0}
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="employeeCount"
                        label={
                          <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                            Quy mô nhân sự
                          </span>
                        }
                        rules={[
                          { required: true, message: 'Vui lòng nhập số nhân sự' },
                          { type: 'number', min: 1, message: 'Tối thiểu 1 nhân sự' },
                        ]}
                        style={{ marginBottom: 6 }}
                      >
                        <InputNumber<number>
                          min={1}
                          max={1000000}
                          precision={0}
                          size="large"
                          disabled={!canEditOrg}
                          style={{ width: '100%', borderRadius: 10 }}
                          prefix={<TeamOutlined style={{ color: '#94a3b8' }} />}
                          placeholder="20"
                        />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Divider style={{ margin: '18px 0 16px' }} />
                </>
              )}

              {/* PHẦN B: FORM CHỈNH SỬA THÔNG TIN TÀI KHOẢN & LIÊN HỆ */}
              <div style={{ marginBottom: 14 }}>
                <h3
                  style={{
                    margin: 0,
                    fontSize: 15,
                    fontWeight: 700,
                    color: '#0f172a',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                  }}
                >
                  <UserOutlined style={{ color: '#1677ff' }} />
                  Thông tin Tài khoản &amp; Liên hệ
                </h3>
              </div>

              <Row gutter={14}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="name"
                    label={
                      <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                        Họ và tên chủ tài khoản
                      </span>
                    }
                    rules={[
                      { required: true, message: 'Vui lòng nhập họ và tên' },
                      { min: 2, message: 'Họ và tên tối thiểu 2 ký tự' },
                    ]}
                    style={{ marginBottom: 14 }}
                  >
                    <Input
                      prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
                      placeholder="Nhập họ và tên"
                      size="large"
                      style={{ borderRadius: 10, borderColor: '#cbd5e1' }}
                    />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12}>
                  <Form.Item
                    name="phone"
                    label={
                      <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                        Số điện thoại liên hệ
                      </span>
                    }
                    rules={[
                      {
                        pattern: /^[0-9+\s-]{9,15}$/,
                        message: 'Số điện thoại không đúng định dạng',
                      },
                    ]}
                    style={{ marginBottom: 14 }}
                  >
                    <Input
                      prefix={<PhoneOutlined style={{ color: '#94a3b8' }} />}
                      placeholder="Ví dụ: 0901234567"
                      size="large"
                      style={{ borderRadius: 10, borderColor: '#cbd5e1' }}
                    />
                  </Form.Item>
                </Col>

                {/* Email đăng nhập luôn disable khi chỉnh sửa */}
                <Col xs={24}>
                  <Form.Item
                    name="email"
                    label={
                      <span style={{ fontWeight: 600, color: '#1e293b', fontSize: 13 }}>
                        Địa chỉ email
                      </span>
                    }
                    style={{ marginBottom: 10 }}
                  >
                    <Input
                      prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                      size="large"
                      disabled
                      style={{ borderRadius: 10, borderColor: '#cbd5e1' }}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Spin>
          </div>
        </Form>
      )}

      {/* 3. FOOTER ACTION BUTTONS */}
      <div
        style={{
          padding: '14px 22px',
          borderTop: '1px solid #f1f5f9',
          background: '#f8fafc',
          display: 'flex',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        {!isEditing ? (
          <>
            <Button
              size="large"
              onClick={handleClose}
              style={{
                borderRadius: 10,
                minWidth: 100,
                fontWeight: 600,
                color: '#475569',
                borderColor: '#cbd5e1',
              }}
            >
              Đóng
            </Button>

            <Button
              type="primary"
              size="large"
              icon={<EditOutlined />}
              disabled={isLoadingProfile}
              onClick={handleStartEdit}
              style={{
                borderRadius: 10,
                minWidth: 175,
                fontWeight: 600,
                background: 'linear-gradient(135deg, #1677ff 0%, #0d2b59 100%)',
                border: 'none',
                boxShadow: '0 4px 14px rgba(22, 119, 255, 0.35)',
              }}
            >
              Thay đổi thông tin
            </Button>
          </>
        ) : (
          <>
            <Button
              size="large"
              onClick={handleCancelEdit}
              disabled={isSubmitting}
              style={{
                borderRadius: 10,
                minWidth: 100,
                fontWeight: 600,
                color: '#475569',
                borderColor: '#cbd5e1',
              }}
            >
              Hủy
            </Button>

            <Button
              type="primary"
              size="large"
              icon={<SaveOutlined />}
              loading={isSubmitting}
              disabled={isLoadingProfile}
              onClick={handleSubmit}
              style={{
                borderRadius: 10,
                minWidth: 160,
                fontWeight: 600,
                background: 'linear-gradient(135deg, #1677ff 0%, #0d2b59 100%)',
                border: 'none',
                boxShadow: '0 4px 14px rgba(22, 119, 255, 0.35)',
              }}
            >
              Lưu thay đổi
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
};

import React, { useMemo } from 'react';
import {
  Alert,
  Avatar,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Popconfirm,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import {
  LockOutlined,
  SafetyCertificateOutlined,
  UnlockOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type {
  OrganizationMemberDetail,
  OrganizationMemberItem,
} from './organizationRole.types';

const { Text, Title } = Typography;

interface MemberDetailDrawerProps {
  open: boolean;
  loading: boolean;
  updatingStatus?: boolean;
  memberDetail: OrganizationMemberDetail | null;
  currentUserId?: string;
  canManageMembers: boolean;
  onClose: () => void;
  onToggleStatus: (member: OrganizationMemberItem) => void;
}

export const getMemberStatusMeta = (
  status?: string,
): { label: string; color: string } => {
  switch (status) {
    case 'active':
      return { label: 'Hoạt động', color: 'green' };
    case 'suspended':
      return { label: 'Đã khóa', color: 'red' };
    case 'pending':
      return { label: 'Chờ kích hoạt', color: 'orange' };
    case 'expired':
      return { label: 'Hết hạn', color: 'default' };
    default:
      return { label: status || 'Không rõ', color: 'default' };
  }
};

const formatDateTime = (value?: string | null): string => {
  if (!value) return 'Chưa có';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Chưa có';
  return date.toLocaleString('vi-VN');
};

export const MemberDetailDrawer: React.FC<MemberDetailDrawerProps> = ({
  open,
  loading,
  updatingStatus = false,
  memberDetail,
  currentUserId,
  canManageMembers,
  onClose,
  onToggleStatus,
}) => {
  const isTargetOwner = Boolean(
    memberDetail &&
      (memberDetail.isOwner ||
        memberDetail.organizationRole?.isProtected ||
        memberDetail.organizationRole?.code === 'OWNER' ||
        memberDetail.role === 'owner'),
  );
  const isSelf = Boolean(
    memberDetail && currentUserId && memberDetail.userId === currentUserId,
  );
  const isSuspended = memberDetail?.status === 'suspended';
  const canToggleThisMember =
    Boolean(memberDetail) &&
    canManageMembers &&
    !isTargetOwner &&
    !isSelf &&
    (memberDetail?.status === 'active' || memberDetail?.status === 'suspended');

  const groupedPermissions = useMemo(() => {
    const permissions = memberDetail?.permissions ?? [];
    const groups = new Map<
      string,
      {
        moduleCode: string;
        moduleName: string;
        items: OrganizationMemberDetail['permissions'];
      }
    >();

    for (const perm of permissions) {
      const existing = groups.get(perm.moduleCode);
      if (existing) {
        existing.items.push(perm);
      } else {
        groups.set(perm.moduleCode, {
          moduleCode: perm.moduleCode,
          moduleName: perm.moduleName,
          items: [perm],
        });
      }
    }

    return Array.from(groups.values());
  }, [memberDetail]);

  const statusMeta = getMemberStatusMeta(memberDetail?.status);

  return (
    <Drawer
      title="Chi tiết thành viên"
      placement="right"
      width={typeof window !== 'undefined' && window.innerWidth < 640 ? '100%' : 600}
      open={open}
      onClose={onClose}
      extra={
        canToggleThisMember && memberDetail ? (
          <Popconfirm
            title={
              isSuspended
                ? 'Mở khóa tài khoản thành viên?'
                : 'Khóa tài khoản thành viên này?'
            }
            description={
              isSuspended
                ? `Thành viên ${memberDetail.user?.name || memberDetail.user?.email} sẽ có thể đăng nhập và truy cập lại doanh nghiệp.`
                : `Thành viên ${memberDetail.user?.name || memberDetail.user?.email} sẽ bị thu hồi phiên đăng nhập và không thể truy cập doanh nghiệp cho đến khi được mở khóa.`
            }
            okText={isSuspended ? 'Mở khóa' : 'Khóa tài khoản'}
            cancelText="Hủy"
            okButtonProps={{ danger: !isSuspended, loading: updatingStatus }}
            onConfirm={() => onToggleStatus(memberDetail)}
          >
            <Button
              type={isSuspended ? 'primary' : 'default'}
              danger={!isSuspended}
              icon={isSuspended ? <UnlockOutlined /> : <LockOutlined />}
              loading={updatingStatus}
            >
              {isSuspended ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
            </Button>
          </Popconfirm>
        ) : null
      }
    >
      {loading ? (
        <div className="flex justify-center items-center py-16">
          <Spin size="large" />
        </div>
      ) : !memberDetail ? (
        <Empty description="Không có dữ liệu thành viên" />
      ) : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
            <Avatar
              size={52}
              src={memberDetail.user?.avatar || undefined}
              icon={<UserOutlined />}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Title level={5} style={{ margin: 0 }}>
                  {memberDetail.user?.name || 'Chưa cập nhật tên'}
                </Title>
                <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
                {isSelf && <Tag color="cyan">Tài khoản của bạn</Tag>}
              </div>
              <Text type="secondary" className="block truncate">
                {memberDetail.user?.email}
              </Text>
            </div>
          </div>

          {isSuspended && (
            <Alert
              type="error"
              showIcon
              message="Tài khoản đang bị khóa trong doanh nghiệp"
              description="Thành viên này không thể truy cập dữ liệu hoặc thực hiện thao tác trong doanh nghiệp hiện tại cho đến khi quản trị viên mở khóa."
            />
          )}

          {canManageMembers && (isTargetOwner || isSelf) && (
            <Alert
              type="info"
              showIcon
              message={
                isTargetOwner
                  ? 'Không thể khóa tài khoản Chủ doanh nghiệp (OWNER).'
                  : 'Bạn không thể tự khóa tài khoản của chính mình.'
              }
            />
          )}

          <Descriptions
            title="Thông tin & Vai trò"
            bordered
            column={1}
            size="small"
          >
            <Descriptions.Item label="Số điện thoại">
              {memberDetail.user?.phone || 'Chưa cập nhật'}
            </Descriptions.Item>
            <Descriptions.Item label="Phòng ban">
              {memberDetail.department ? (
                <Tag>
                  {memberDetail.department.name} ({memberDetail.department.code})
                </Tag>
              ) : (
                <Text type="secondary">Chưa gán</Text>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Vai trò được gán">
              <Tag color={isTargetOwner ? 'gold' : 'blue'}>
                {memberDetail.organizationRole
                  ? `${memberDetail.organizationRole.name} (${memberDetail.organizationRole.code})`
                  : memberDetail.roleTitle || memberDetail.role}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Trạng thái mật khẩu">
              {memberDetail.user?.mustChangePassword ? (
                <Tag color="orange">Chờ đổi mật khẩu lần đầu</Tag>
              ) : (
                <Tag color="green">Đã kích hoạt mật khẩu</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Xác thực 2 lớp (2FA)">
              {memberDetail.user?.isTwoFactorEnabled ? (
                <Tag color="green">Đang bật</Tag>
              ) : (
                <Tag>Chưa bật</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày thêm vào doanh nghiệp">
              {formatDateTime(memberDetail.invitedAt || memberDetail.createdAt)}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày tạo tài khoản">
              {formatDateTime(memberDetail.user?.createdAt)}
            </Descriptions.Item>
          </Descriptions>

          <Divider style={{ margin: '4px 0' }} />

          <div>
            <div className="flex items-center justify-between mb-3">
              <Space>
                <SafetyCertificateOutlined />
                <Text strong>
                  Quyền hạn hiệu lực ({memberDetail.permissions.length})
                </Text>
              </Space>
              {isTargetOwner && (
                <Tag color="gold">Toàn quyền Chủ doanh nghiệp</Tag>
              )}
            </div>

            {groupedPermissions.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Chưa có quyền nào được gán cho vai trò của thành viên này"
              />
            ) : (
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                {groupedPermissions.map((group) => (
                  <div
                    key={group.moduleCode}
                    className="p-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <Text strong className="block mb-2">
                      {group.moduleName}
                    </Text>
                    <div className="flex flex-wrap gap-1.5">
                      {group.items.map((perm) => (
                        <Tag key={perm.code} color="blue">
                          {perm.name}
                        </Tag>
                      ))}
                    </div>
                  </div>
                ))}
              </Space>
            )}
          </div>
        </Space>
      )}
    </Drawer>
  );
};

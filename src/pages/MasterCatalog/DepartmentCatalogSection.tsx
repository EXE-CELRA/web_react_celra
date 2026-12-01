import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import apiClient from '../../api/client';
import { slugifyRoleCode } from '../OrganizationRoles/organizationRole.types';
import { usePermissionStore } from '../OrganizationRoles/usePermissionStore';

const { Text } = Typography;

export interface DepartmentRecord {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  leadName?: string | null;
  memberCount?: number;
  description?: string | null;
  memberships?: Array<{ id: string }>;
  _count?: {
    tasks: number;
  };
}

interface DepartmentFormValues {
  name: string;
  code: string;
  leadName?: string;
  description?: string;
}

function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const m = (err as { message?: string | string[] }).message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string' && m.trim()) return m;
  }
  return fallback;
}

export const DepartmentCatalogSection: React.FC = () => {
  const { isOwner, hasPermission } = usePermissionStore();
  const canManageDepartments =
    isOwner || hasPermission('organization.department.manage');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentRecord | null>(null);
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [form] = Form.useForm<DepartmentFormValues>();

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiClient.get<unknown, DepartmentRecord[]>('/departments');
      setDepartments(Array.isArray(list) ? list : []);
    } catch (err) {
      message.error(extractError(err, 'Không thể tải danh sách phòng ban'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const filteredDepartments = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.leadName || '').toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q),
    );
  }, [departments, searchKeyword]);

  const openCreateModal = () => {
    setEditingDept(null);
    setCodeManuallyEdited(false);
    form.setFieldsValue({
      name: '',
      code: '',
      leadName: '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (dept: DepartmentRecord) => {
    setEditingDept(dept);
    setCodeManuallyEdited(true);
    form.setFieldsValue({
      name: dept.name,
      code: dept.code,
      leadName: dept.leadName || '',
      description: dept.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: DepartmentFormValues) => {
    const cleanCode = slugifyRoleCode(values.code);
    if (!cleanCode) {
      message.warning('Mã phòng ban không hợp lệ');
      return;
    }

    setSubmitting(true);
    try {
      if (editingDept) {
        await apiClient.patch(`/departments/${editingDept.id}`, {
          code: cleanCode,
          name: values.name.trim(),
          leadName: values.leadName?.trim() || undefined,
          description: values.description?.trim() || undefined,
        });
        message.success(`Đã cập nhật phòng ban "${values.name.trim()}"`);
      } else {
        await apiClient.post('/departments', {
          code: cleanCode,
          name: values.name.trim(),
          leadName: values.leadName?.trim() || undefined,
          description: values.description?.trim() || undefined,
        });
        message.success(`Đã tạo phòng ban "${values.name.trim()}" (${cleanCode})`);
      }
      setModalOpen(false);
      await loadDepartments();
    } catch (err) {
      message.error(extractError(err, 'Không thể lưu thông tin phòng ban'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (dept: DepartmentRecord) => {
    try {
      await apiClient.delete(`/departments/${dept.id}`);
      message.success(`Đã xóa phòng ban "${dept.name}"`);
      await loadDepartments();
    } catch (err) {
      message.error(extractError(err, 'Không thể xóa phòng ban'));
    }
  };

  return (
    <>
      <Card
        size="small"
        bordered={false}
        style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
        title={
          <Space wrap>
            <span>Phòng ban</span>
            <Tag color="blue" style={{ margin: 0, fontFamily: 'monospace' }}>
              DEPARTMENT
            </Tag>
            <Text type="secondary" style={{ fontSize: 12 }}>
              ({departments.length} phòng ban)
            </Text>
          </Space>
        }
        extra={
          <Space wrap>
            <Button size="small" icon={<ReloadOutlined />} onClick={loadDepartments}>
              Làm mới
            </Button>
            {canManageDepartments && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
                Thêm phòng ban
              </Button>
            )}
          </Space>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            placeholder="Tìm kiếm theo mã, tên phòng ban hoặc trưởng phòng..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
          />

          <Table<DepartmentRecord>
            rowKey="id"
            size="small"
            bordered
            loading={loading}
            dataSource={filteredDepartments}
            pagination={{ pageSize: 10 }}
            scroll={{ x: 'max-content' }}
            columns={[
              {
                title: 'Mã phòng ban',
                dataIndex: 'code',
                width: 140,
                render: (code: string) => (
                  <Text code style={{ fontSize: 12 }}>
                    {code}
                  </Text>
                ),
              },
              {
                title: 'Tên phòng ban',
                key: 'name',
                render: (_, record) => (
                  <div>
                    <Text strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                      {record.name}
                    </Text>
                    {record.description && (
                      <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                        {record.description}
                      </div>
                    )}
                  </div>
                ),
              },
              {
                title: 'Trưởng phòng',
                dataIndex: 'leadName',
                width: 160,
                render: (leadName?: string | null) =>
                  leadName ? <Text>{leadName}</Text> : <Text type="secondary">—</Text>,
              },
              {
                title: 'Nhân sự',
                key: 'members',
                width: 95,
                align: 'center',
                render: (_, record) => {
                  const count = record.memberships?.length ?? record.memberCount ?? 0;
                  return (
                    <Tag color="blue" style={{ margin: 0 }}>
                      {count} người
                    </Tag>
                  );
                },
              },
              {
                title: 'Nhiệm vụ',
                key: 'tasks',
                width: 95,
                align: 'center',
                render: (_, record) => (
                  <Tag style={{ margin: 0 }}>{record._count?.tasks ?? 0}</Tag>
                ),
              },
              ...(canManageDepartments
                ? [
                    {
                      title: 'Thao tác',
                      key: 'actions',
                      width: 95,
                      align: 'center' as const,
                      render: (_: unknown, record: DepartmentRecord) => (
                        <Space size={4}>
                          <Tooltip title="Chỉnh sửa phòng ban">
                            <Button
                              size="small"
                              type="text"
                              icon={<EditOutlined />}
                              onClick={() => openEditModal(record)}
                            />
                          </Tooltip>
                          <Popconfirm
                            title={`Xóa phòng ban "${record.name}"?`}
                            description="Nhân sự hoặc tác vụ thuộc phòng ban này sẽ được gỡ liên kết phòng ban."
                            okText="Xóa"
                            okType="danger"
                            cancelText="Hủy"
                            onConfirm={() => handleDelete(record)}
                          >
                            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </Card>

      <Modal
        open={modalOpen}
        title={editingDept ? `Chỉnh sửa phòng ban: ${editingDept.name}` : 'Thêm phòng ban mới'}
        okText={editingDept ? 'Lưu thay đổi' : 'Tạo phòng ban'}
        cancelText="Hủy"
        confirmLoading={submitting}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        destroyOnClose
      >
        <Form<DepartmentFormValues> form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="name"
            label="Tên phòng ban"
            rules={[{ required: true, message: 'Vui lòng nhập tên phòng ban' }]}
          >
            <Input
              placeholder="Ví dụ: Phòng Kế toán & Thuế"
              onChange={(e) => {
                if (!editingDept && !codeManuallyEdited) {
                  form.setFieldValue('code', slugifyRoleCode(e.target.value));
                }
              }}
            />
          </Form.Item>

          <Form.Item
            name="code"
            label="Mã phòng ban"
            extra="Chữ in hoa, số hoặc gạch dưới (VD: KE_TOAN, ACC, HR)"
            rules={[{ required: true, message: 'Vui lòng nhập mã phòng ban' }]}
          >
            <Input
              placeholder="KE_TOAN"
              style={{ textTransform: 'uppercase', fontFamily: 'monospace' }}
              onChange={() => setCodeManuallyEdited(true)}
            />
          </Form.Item>

          <Form.Item name="leadName" label="Trưởng phòng (tùy chọn)">
            <Input placeholder="Họ và tên trưởng phòng" />
          </Form.Item>

          <Form.Item name="description" label="Mô tả chức năng / nhiệm vụ (tùy chọn)">
            <Input.TextArea rows={3} maxLength={300} placeholder="Mô tả phạm vi phụ trách..." />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Input,
  message,
  Popconfirm,
  Row,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  ApartmentOutlined,
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { masterCatalogApi } from './masterCatalog.api';
import { useCatalogStore } from './useCatalogStore';
import { usePermissionStore } from '../OrganizationRoles/usePermissionStore';
import { CatalogItemModal } from './CatalogItemModal';
import { DepartmentCatalogSection } from './DepartmentCatalogSection';
import type {
  MasterCatalogGroup,
  MasterCatalogItem,
} from './masterCatalog.types';

const { Title, Text } = Typography;

const BUILTIN_DEPARTMENT_KEY = '__DEPARTMENT__';

function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const m = (err as { message?: string | string[] }).message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string' && m.trim()) return m;
  }
  return fallback;
}

export const MasterCatalogPage: React.FC = () => {
  const { isOwner, hasPermission } = usePermissionStore();
  const fetchGlobalCatalogs = useCatalogStore((s) => s.fetchCatalogs);
  const canViewCatalogs =
    isOwner ||
    hasPermission('master_catalog.view') ||
    hasPermission('master_catalog.create') ||
    hasPermission('master_catalog.update') ||
    hasPermission('master_catalog.delete');
  const canViewDepartments = isOwner || hasPermission('organization.view');
  const canCreate = isOwner || hasPermission('master_catalog.create');
  const canUpdate = isOwner || hasPermission('master_catalog.update');
  const canDelete = isOwner || hasPermission('master_catalog.delete');

  const [loadingGroups, setLoadingGroups] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [groups, setGroups] = useState<MasterCatalogGroup[]>([]);
  const [selectedSectionKey, setSelectedSectionKey] = useState<string>(() =>
    canViewDepartments ? BUILTIN_DEPARTMENT_KEY : '',
  );
  const [currentGroup, setCurrentGroup] = useState<MasterCatalogGroup | null>(null);
  const [items, setItems] = useState<MasterCatalogItem[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterCatalogItem | null>(null);

  const loadGroups = useCallback(async () => {
    if (!canViewCatalogs) {
      setGroups([]);
      setLoadingGroups(false);
      return;
    }
    setLoadingGroups(true);
    try {
      const list = await masterCatalogApi.listGroups();
      const safeList = Array.isArray(list) ? list : [];
      setGroups(safeList);
      setSelectedSectionKey((prev) => {
        if (prev === BUILTIN_DEPARTMENT_KEY && !canViewDepartments) {
          return safeList[0]?.code || '';
        }
        if (!prev) {
          return canViewDepartments ? BUILTIN_DEPARTMENT_KEY : safeList[0]?.code || '';
        }
        return prev;
      });
    } catch {
      setGroups([]);
    } finally {
      setLoadingGroups(false);
    }
  }, [canViewCatalogs, canViewDepartments]);

  const loadItems = useCallback(async (groupCode: string) => {
    setLoadingItems(true);
    try {
      const res = await masterCatalogApi.listItems(groupCode);
      setCurrentGroup(res.group);
      setItems(Array.isArray(res.items) ? res.items : []);
    } catch (err) {
      message.error(extractError(err, 'Không thể tải chi tiết nhóm danh mục'));
    } finally {
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    if (selectedSectionKey && selectedSectionKey !== BUILTIN_DEPARTMENT_KEY) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadItems(selectedSectionKey);
    }
  }, [selectedSectionKey, loadItems]);

  const filteredItems = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q),
    );
  }, [items, searchKeyword]);

  const handleSaveItem = async (values: {
    code: string;
    name: string;
    description?: string;
    color?: string;
    sortOrder?: number;
    isActive?: boolean;
  }) => {
    if (!selectedSectionKey || selectedSectionKey === BUILTIN_DEPARTMENT_KEY) return;
    setSubmitting(true);
    try {
      if (editingItem) {
        await masterCatalogApi.updateItem(editingItem.id, values);
        message.success(`Đã cập nhật mục "${values.name}"`);
      } else {
        await masterCatalogApi.createItem({
          groupCode: selectedSectionKey,
          ...values,
        });
        message.success(`Đã thêm mới mục "${values.name}"`);
      }
      setModalOpen(false);
      await Promise.all([loadItems(selectedSectionKey), fetchGlobalCatalogs()]);
    } catch (err) {
      message.error(extractError(err, 'Không thể lưu mục danh mục'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOrHide = async (item: MasterCatalogItem) => {
    if (!selectedSectionKey || selectedSectionKey === BUILTIN_DEPARTMENT_KEY) return;
    try {
      await masterCatalogApi.deleteOrDisableItem(item.id);
      message.success(
        item.scope === 'GLOBAL' || item.isSystem
          ? `Đã ẩn mục "${item.name}" trong doanh nghiệp`
          : `Đã xóa mục "${item.name}"`,
      );
      await Promise.all([loadItems(selectedSectionKey), fetchGlobalCatalogs()]);
    } catch (err) {
      message.error(extractError(err, 'Không thể xóa/ẩn mục danh mục'));
    }
  };

  if (loadingGroups && groups.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  const canCreateSelectedGroup = Boolean(canCreate && currentGroup?.allowTenant);
  const canUpdateSelectedGroup = Boolean(canUpdate && currentGroup?.allowTenant);
  const canDeleteSelectedGroup = Boolean(canDelete && currentGroup?.allowTenant);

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
          <div>
            <Space align="center" size={8}>
              <AppstoreOutlined style={{ fontSize: 22, color: '#1677ff' }} />
              <Title level={4} style={{ margin: 0 }}>
                Danh mục Dùng chung
              </Title>
            </Space>
          </div>

          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              loadGroups();
              if (selectedSectionKey !== BUILTIN_DEPARTMENT_KEY) {
                loadItems(selectedSectionKey);
              }
            }}
          >
            Làm mới
          </Button>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card
            title={`Nhóm danh mục (${groups.length + (canViewDepartments ? 1 : 0)})`}
            size="small"
            bordered={false}
            style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {canViewDepartments && (
                <div
                  onClick={() => setSelectedSectionKey(BUILTIN_DEPARTMENT_KEY)}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    cursor: 'pointer',
                    border:
                      selectedSectionKey === BUILTIN_DEPARTMENT_KEY
                        ? '1.5px solid #1677ff'
                        : '1px solid #e2e8f0',
                    background:
                      selectedSectionKey === BUILTIN_DEPARTMENT_KEY ? '#f0f7ff' : '#ffffff',
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Space size={6}>
                      <ApartmentOutlined style={{ color: '#1677ff' }} />
                      <Text strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                        Phòng ban
                      </Text>
                    </Space>
                    <Tag color="blue" style={{ margin: 0, fontSize: 10.5 }}>
                      Doanh nghiệp
                    </Tag>
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <Text code style={{ fontSize: 11 }}>
                      DEPARTMENT
                    </Text>
                  </div>
                  <div style={{ marginTop: 4, fontSize: 12, color: '#64748b' }}>
                    Tạo và quản lý cơ cấu phòng ban dùng chung cho nhân sự và nhiệm vụ.
                  </div>
                </div>
              )}

              {groups.map((grp) => {
                const isSelected = grp.code === selectedSectionKey;
                return (
                  <div
                    key={grp.code}
                    onClick={() => setSelectedSectionKey(grp.code)}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      cursor: 'pointer',
                      border: isSelected ? '1.5px solid #1677ff' : '1px solid #e2e8f0',
                      background: isSelected ? '#f0f7ff' : '#ffffff',
                      transition: 'all 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <Text strong style={{ fontSize: 13.5, color: '#0f172a' }}>
                        {grp.name}
                      </Text>
                      {grp.allowTenant ? (
                        <Tag color="green" style={{ margin: 0, fontSize: 10.5 }}>
                          DN tùy biến
                        </Tag>
                      ) : (
                        <Tag color="default" icon={<LockOutlined />} style={{ margin: 0, fontSize: 10.5 }}>
                          Chuẩn hệ thống
                        </Tag>
                      )}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <Text code style={{ fontSize: 11 }}>
                        {grp.code}
                      </Text>
                    </div>
                    {grp.description && (
                      <div style={{ marginTop: 4, fontSize: 12, color: '#64748b' }}>
                        {grp.description}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          {selectedSectionKey === BUILTIN_DEPARTMENT_KEY && canViewDepartments ? (
            <DepartmentCatalogSection />
          ) : (
            <Card
              size="small"
              bordered={false}
              style={{ borderRadius: 12, boxShadow: '0 1px 4px rgba(15, 23, 42, 0.06)' }}
              title={
                currentGroup ? (
                  <Space wrap>
                    <span>{currentGroup.name}</span>
                    <Tag color="blue" style={{ margin: 0, fontFamily: 'monospace' }}>
                      {currentGroup.code}
                    </Tag>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      ({items.length} mục)
                    </Text>
                  </Space>
                ) : (
                  'Chọn một nhóm danh mục'
                )
              }
              extra={
                canCreateSelectedGroup && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setEditingItem(null);
                      setModalOpen(true);
                    }}
                  >
                    Thêm mục mới
                  </Button>
                )
              }
            >
              {!currentGroup ? (
                <Empty description="Chưa chọn nhóm danh mục" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {!currentGroup.allowTenant && (
                    <Alert
                      type="info"
                      showIcon
                      message="Nhóm danh mục chuẩn toàn hệ thống"
                      description="Nhóm này dùng chung để đồng bộ với cơ chế quét tự động của hệ thống."
                    />
                  )}

                  <Input
                    allowClear
                    prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="Tìm kiếm theo mã hoặc tên mục..."
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                  />

                  <Table<MasterCatalogItem>
                    rowKey="id"
                    size="small"
                    bordered
                    loading={loadingItems}
                    dataSource={filteredItems}
                    pagination={{ pageSize: 12 }}
                    scroll={{ x: 'max-content' }}
                    columns={[
                      {
                        title: 'STT',
                        dataIndex: 'sortOrder',
                        width: 65,
                        align: 'center',
                      },
                      {
                        title: 'Mã (Code)',
                        dataIndex: 'code',
                        width: 170,
                        render: (code: string) => (
                          <Text code style={{ fontSize: 11.5 }}>
                            {code}
                          </Text>
                        ),
                      },
                      {
                        title: 'Tên hiển thị',
                        key: 'name',
                        render: (_, record) => (
                          <div>
                            <Space size={6} wrap>
                              {record.color && record.color !== 'default' ? (
                                <Tag color={record.color} style={{ margin: 0 }}>
                                  {record.name}
                                </Tag>
                              ) : (
                                <Text strong style={{ fontSize: 13 }}>
                                  {record.name}
                                </Text>
                              )}
                            </Space>
                            {record.description && (
                              <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                                {record.description}
                              </div>
                            )}
                          </div>
                        ),
                      },
                      {
                        title: 'Phạm vi',
                        dataIndex: 'scope',
                        width: 115,
                        align: 'center',
                        render: (scope: 'GLOBAL' | 'TENANT') => (
                          <Tag color={scope === 'GLOBAL' ? 'default' : 'blue'} style={{ margin: 0 }}>
                            {scope === 'GLOBAL' ? 'Dùng chung' : 'Riêng DN'}
                          </Tag>
                        ),
                      },
                      {
                        title: 'Trạng thái',
                        dataIndex: 'isActive',
                        width: 100,
                        align: 'center',
                        render: (isActive: boolean) => (
                          <Tag color={isActive ? 'green' : 'red'} style={{ margin: 0 }}>
                            {isActive ? 'Đang dùng' : 'Đã ẩn'}
                          </Tag>
                        ),
                      },
                      ...(canUpdateSelectedGroup || canDeleteSelectedGroup
                        ? [
                            {
                              title: 'Thao tác',
                              key: 'actions',
                              width: 95,
                              align: 'center' as const,
                              render: (_: unknown, record: MasterCatalogItem) => (
                                <Space size={4}>
                                  {canUpdateSelectedGroup && (
                                    <Tooltip title="Chỉnh sửa / Tùy biến">
                                      <Button
                                        size="small"
                                        type="text"
                                        icon={<EditOutlined />}
                                        onClick={() => {
                                          setEditingItem(record);
                                          setModalOpen(true);
                                        }}
                                      />
                                    </Tooltip>
                                  )}
                                  {canDeleteSelectedGroup && (
                                    <Popconfirm
                                      title={
                                        record.scope === 'GLOBAL' || record.isSystem
                                          ? `Ẩn "${record.name}" khỏi doanh nghiệp này?`
                                          : `Xóa "${record.name}" khỏi danh mục?`
                                      }
                                      okText="Đồng ý"
                                      cancelText="Hủy"
                                      onConfirm={() => handleDeleteOrHide(record)}
                                    >
                                      <Button
                                        size="small"
                                        type="text"
                                        danger
                                        icon={<DeleteOutlined />}
                                      />
                                    </Popconfirm>
                                  )}
                                </Space>
                              ),
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>
              )}
            </Card>
          )}
        </Col>
      </Row>

      <CatalogItemModal
        open={modalOpen}
        group={currentGroup}
        editingItem={editingItem}
        submitting={submitting}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSaveItem}
      />
    </div>
  );
};

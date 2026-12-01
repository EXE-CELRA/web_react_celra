import React, { useEffect, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Progress,
  Typography,
  Button,
  Table,
  Space,
  Empty,
  Tag,
  message,
  Alert,
  Modal,
  Radio,
  Spin,
} from 'antd';
import {
  CheckCircleOutlined,
  ArrowRightOutlined,
  ThunderboltOutlined,
  WarningOutlined,
  CompassOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import apiClient from '../../api/client';
import { formatIndustryTagsLabel } from '../../constants/businessProfile';
import { useOrgStore } from '../../store/useOrgStore';
import { usePermissionStore } from '../OrganizationRoles/usePermissionStore';
import { TaskStatusTag, PriorityTag } from '../../components/common/StatusBadge';

ChartJS.register(ArcElement, Tooltip, Legend);

const { Title, Text, Paragraph } = Typography;

interface PendingLegalUpdateItem {
  id: string;
  sourceType: 'LEGAL_DOCUMENT' | 'RULE';
  sourceCode: string;
  sourceVersion: string;
  title: string;
  legalReference: string;
  issuedBy: string;
  effectiveDate: string;
  sourceUrl?: string;
  syncedAt: string;
  question: string;
  options: string[];
}

interface DashboardStatusDistributionItem {
  key: 'completed' | 'inProgress' | 'attentionRequired' | 'overdue';
  label: string;
  count: number;
  percent: number;
  color: string;
}

interface DashboardPriorityTaskItem {
  id: string;
  code: string;
  title: string;
  category: string;
  legalBasis: string;
  status: string;
  priority: 'high' | 'urgent';
  originalPriority: string;
  dueDate: string | null;
  assigneeRole: string;
  assigneeName: string;
  isOverdue: boolean;
  isDanger: boolean;
  isEscalatedOverdue: boolean;
  dangerLabel: string | null;
  daysOverdue: number;
  daysLeft: number;
}

interface TaskDashboardSummary {
  hasData: boolean;
  totalTasks: number;
  cancelledTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  attentionRequiredTasks: number;
  overdueTasks: number;
  highPriorityTasksCount: number;
  escalatedOverdueCount: number;
  complianceScore: number | null;
  scoreLabel: string;
  priorityStatusLabel: string;
  highPriorityTasks: DashboardPriorityTaskItem[];
  statusDistribution: DashboardStatusDistributionItem[];
  generatedAt: string;
}

const EMPTY_SUMMARY: TaskDashboardSummary = {
  hasData: false,
  totalTasks: 0,
  cancelledTasks: 0,
  completedTasks: 0,
  inProgressTasks: 0,
  attentionRequiredTasks: 0,
  overdueTasks: 0,
  highPriorityTasksCount: 0,
  escalatedOverdueCount: 0,
  complianceScore: null,
  scoreLabel: 'Chưa có dữ liệu đánh giá',
  priorityStatusLabel: 'Chưa có nghĩa vụ được theo dõi',
  highPriorityTasks: [],
  statusDistribution: [],
  generatedAt: '',
};

const ROLE_LABELS: Record<string, string> = {
  owner: 'Chủ doanh nghiệp',
  staff: 'Nhân viên',
  internal_accountant: 'Kế toán nội bộ',
  service_accountant: 'Kế toán dịch vụ',
  hr_staff: 'Nhân sự',
  expert: 'Chuyên gia',
  admin: 'Quản trị viên',
};

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeOrg, organizations } = useOrgStore();
  const { isOwner, hasPermission, hasLoaded: hasPermissionsLoaded } = usePermissionStore();
  const canViewContext = isOwner || hasPermission('context_engine.view');
  const canViewTasks = isOwner || hasPermission('task.view');

  const [summary, setSummary] = useState<TaskDashboardSummary>(EMPTY_SUMMARY);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const [pendingUpdates, setPendingUpdates] = useState<PendingLegalUpdateItem[]>([]);
  const [microSurveyVisible, setMicroSurveyVisible] = useState(false);
  const [microSelectedOption, setMicroSelectedOption] = useState<string>('Đã hoàn thành / Tuân thủ đầy đủ');
  const [updatingLawContext, setUpdatingLawContext] = useState(false);

  const activeUpdate = pendingUpdates[0] || null;
  const orgId = activeOrg?.id;

  const hasOrgProfile = Boolean(activeOrg?.taxCode && activeOrg?.name);

  const handleOpenMicroSurvey = () => {
    if (!activeUpdate) return;
    setMicroSelectedOption(activeUpdate.options[0] || 'Đã hoàn thành / Tuân thủ đầy đủ');
    setMicroSurveyVisible(true);
  };

  const handleAcknowledgeUpdate = async (status: 'CONFIRMED' | 'DISMISSED') => {
    if (!activeUpdate) return;
    setUpdatingLawContext(true);
    try {
      await apiClient.post('/context-facts/legal-updates/acknowledge', {
        sourceType: activeUpdate.sourceType,
        sourceCode: activeUpdate.sourceCode,
        sourceVersion: activeUpdate.sourceVersion,
        status,
        selectedOption: status === 'CONFIRMED' ? microSelectedOption : undefined,
        title: activeUpdate.title,
        legalReference: activeUpdate.legalReference,
      });

      if (status === 'CONFIRMED') {
        message.success(`Đã ghi nhận xác nhận tuân thủ cho ${activeUpdate.sourceCode} vào cơ sở dữ liệu!`);
        setMicroSurveyVisible(false);
      } else {
        message.info(`Đã tạm hoãn thông báo cho ${activeUpdate.sourceCode}.`);
      }

      setPendingUpdates((prev) => prev.filter((item) => item.id !== activeUpdate.id));
    } catch {
      message.error('Lỗi khi lưu xác nhận cập nhật bối cảnh pháp luật');
    } finally {
      setUpdatingLawContext(false);
    }
  };

  useEffect(() => {
    let active = true;

    const run = async () => {
      if (!orgId || !(isOwner || hasPermissionsLoaded)) {
        if (active) {
          setSummary(EMPTY_SUMMARY);
          setPendingUpdates([]);
          setLoadingSummary(false);
        }
        return;
      }

      // 1. Kéo thông báo cập nhật pháp luật ĐÃ ĐƯỢC ADMIN PHÊ DUYỆT từ Backend
      if (canViewContext) {
        apiClient
          .get<unknown, { pendingUpdates?: PendingLegalUpdateItem[] }>('/context-facts/legal-updates/pending')
          .then((res) => {
            if (active) {
              setPendingUpdates(Array.isArray(res?.pendingUpdates) ? res.pendingUpdates : []);
            }
          })
          .catch(() => {
            if (active) {
              setPendingUpdates([]);
            }
          });
      } else if (active) {
        setPendingUpdates([]);
      }

      // 2. Kéo toàn bộ chỉ số Dashboard đã được tính sẵn từ Backend (không tính trên Frontend)
      if (!canViewTasks) {
        if (active) {
          setSummary(EMPTY_SUMMARY);
          setLoadingSummary(false);
        }
        return;
      }

      if (active) {
        setLoadingSummary(true);
      }
      try {
        const res = await apiClient.get<unknown, TaskDashboardSummary>('/tasks/dashboard-summary');
        if (active) {
          if (res && typeof res.totalTasks === 'number') {
            setSummary(res);
          } else {
            setSummary(EMPTY_SUMMARY);
          }
        }
      } catch (err) {
        console.error('Lỗi tải tổng hợp Dashboard:', err);
        if (active) {
          setSummary(EMPTY_SUMMARY);
        }
      } finally {
        if (active) {
          setLoadingSummary(false);
        }
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [orgId, isOwner, hasPermissionsLoaded, canViewContext, canViewTasks]);

  // Chuẩn bị dữ liệu biểu đồ thuần từ mảng statusDistribution do Backend trả về
  const hasChartData = summary.hasData && summary.statusDistribution.length > 0;
  const chartData = {
    labels: hasChartData
      ? summary.statusDistribution.map((item) => item.label)
      : ['Chưa có dữ liệu'],
    datasets: [
      {
        data: hasChartData
          ? summary.statusDistribution.map((item) => item.count)
          : [1],
        backgroundColor: hasChartData
          ? summary.statusDistribution.map((item) => item.color)
          : ['#e2e8f0'],
        hoverBackgroundColor: hasChartData
          ? summary.statusDistribution.map((item) => item.color)
          : ['#cbd5e1'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  // Hàm chuyển đổi mã ngành nghề sang tiếng Việt thân thiện (hỗ trợ cả nhiều ngành)
  const formatIndustry = (code?: string) => formatIndustryTagsLabel(code);

  // Hàm chuyển đổi mã quy mô sang tiếng Việt thân thiện
  const formatScale = (scale?: string, employeeCount?: number) => {
    if (scale) {
      if (scale === 'MICRO') return 'Siêu nhỏ (< 10 nhân sự)';
      if (scale === 'SMALL') return 'Nhỏ (10 - 50 nhân sự)';
      if (scale === 'MEDIUM') return 'Vừa (50 - 200 nhân sự)';
      if (scale === 'LARGE') return 'Lớn (> 200 nhân sự)';
      return scale;
    }
    if (typeof employeeCount === 'number' && employeeCount > 0) {
      if (employeeCount < 10) return `Siêu nhỏ (${employeeCount} nhân sự)`;
      if (employeeCount <= 50) return `Nhỏ (${employeeCount} nhân sự)`;
      if (employeeCount <= 200) return `Vừa (${employeeCount} nhân sự)`;
      return `Lớn (${employeeCount} nhân sự)`;
    }
    return 'Chưa xác định';
  };

  if (!activeOrg && organizations.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px' }}>
        <Empty
          description="Bạn chưa có hồ sơ doanh nghiệp nào trên hệ thống"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button type="primary" size="large" onClick={() => navigate('/survey')}>
            Bắt đầu tạo hồ sơ doanh nghiệp ngay
          </Button>
        </Empty>
      </div>
    );
  }

  const scoreValue = summary.complianceScore;
  const scoreColor =
    scoreValue === null
      ? '#64748b'
      : scoreValue >= 80
        ? '#16a34a'
        : scoreValue >= 50
          ? '#2563eb'
          : '#d97706';
  const scoreBorder =
    scoreValue === null
      ? '#cbd5e1'
      : scoreValue >= 80
        ? '#bbf7d0'
        : scoreValue >= 50
          ? '#bfdbfe'
          : '#fde68a';

  const priorityAccentColor = !summary.hasData
    ? '#64748b'
    : summary.overdueTasks > 0
      ? '#dc2626'
      : summary.highPriorityTasksCount > 0
        ? '#ea580c'
        : '#16a34a';
  const priorityBorderColor = !summary.hasData
    ? '#cbd5e1'
    : summary.overdueTasks > 0
      ? '#fecaca'
      : summary.highPriorityTasksCount > 0
        ? '#fed7aa'
        : '#bbf7d0';

  const orgEmployeeScale =
    activeOrg?.scale ||
    (activeOrg && 'employeeScale' in activeOrg
      ? String((activeOrg as { employeeScale?: string }).employeeScale || '')
      : undefined);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* 🔔 BANNER CẬP NHẬT PHÁP LUẬT MỚI (CHỈ HIỆN KHI ADMIN ĐÃ PHÊ DUYỆT & PHÁT HÀNH) */}
      {activeUpdate && (
        <Alert
          message={
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <Space wrap>
                <Tag color="volcano" style={{ fontWeight: 'bold' }}>CẬP NHẬT PHÁP LUẬT MỚI</Tag>
                <Tag color="blue" style={{ fontWeight: 'bold' }}>
                  {activeUpdate.sourceCode}
                </Tag>
                {pendingUpdates.length > 1 && (
                  <Tag color="default">Còn {pendingUpdates.length} mục chờ xác nhận</Tag>
                )}
                <strong style={{ fontSize: 14 }}>
                  {activeUpdate.title}
                </strong>
              </Space>
              <Space wrap>
                <Button
                  type="primary"
                  size="small"
                  icon={<ThunderboltOutlined />}
                  onClick={handleOpenMicroSurvey}
                  style={{ backgroundColor: '#fa541c', borderColor: '#fa541c', fontWeight: 600 }}
                >
                  Xác Nhận Nhanh
                </Button>
                <Button
                  type="text"
                  size="small"
                  loading={updatingLawContext}
                  onClick={() => handleAcknowledgeUpdate('DISMISSED')}
                  style={{ color: '#8c8c8c' }}
                >
                  Để sau
                </Button>
              </Space>
            </div>
          }
          description={
            <div style={{ marginTop: 6, fontSize: 12, color: '#595959' }}>
              Nguồn: <strong>{activeUpdate.issuedBy}</strong> • Hiệu lực: <strong>{activeUpdate.effectiveDate}</strong>. Bạn <strong>không cần</strong> làm lại toàn bộ bài khảo sát, chỉ cần xác nhận nhanh tình trạng tuân thủ cho quy định vừa được cập nhật.
              {activeUpdate.sourceUrl && (
                <a
                  href={activeUpdate.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ marginLeft: 8, color: '#1677ff', fontWeight: 600 }}
                >
                  Xem văn bản gốc ↗
                </a>
              )}
            </div>
          }
          type="warning"
          showIcon
          style={{
            borderRadius: 12,
            border: '1px solid #ffbb96',
            backgroundColor: '#fff7e6',
            boxShadow: '0 2px 8px rgba(250, 84, 28, 0.08)',
          }}
        />
      )}

      {/* BANNER THÔNG TIN DOANH NGHIỆP */}
      <Card
        style={{
          background: 'linear-gradient(135deg, #0d3b66 0%, #1677ff 100%)',
          borderRadius: 12,
          color: '#fff',
          border: 'none',
        }}
      >
        <Row align="middle">
          <Col xs={24}>
            <Title level={3} style={{ color: '#fff', margin: 0 }}>
              {hasOrgProfile ? (activeOrg?.legalName || activeOrg?.name || 'Chưa xác định') : 'Chưa xác định'}
            </Title>
            <Paragraph style={{ color: 'rgba(255,255,255,0.85)', margin: '8px 0 0' }}>
              Mã số thuế:{' '}
              <strong style={{ color: '#fff' }}>
                {hasOrgProfile ? (activeOrg?.taxCode || 'Chưa xác định') : 'Chưa xác định'}
              </strong>{' '}
              | Ngành nghề:{' '}
              <strong style={{ color: '#fff' }}>
                {hasOrgProfile ? formatIndustry(activeOrg?.industry) : 'Chưa xác định'}
              </strong>{' '}
              | Quy mô:{' '}
              <strong style={{ color: '#fff' }}>
                {hasOrgProfile
                  ? formatScale(orgEmployeeScale, activeOrg?.employeeCount)
                  : 'Chưa xác định'}
              </strong>
            </Paragraph>
          </Col>
        </Row>
      </Card>

      {/* 3 THẺ KPI TỔNG HỢP TỪ BACKEND */}
      <Spin spinning={loadingSummary}>
        <Row gutter={[16, 16]}>
          {/* Card 1: Điểm Tuân Thủ Toàn Diện */}
          <Col xs={24} sm={12} lg={8}>
            <div
              style={{
                background: '#ffffff',
                borderRadius: 14,
                border: `1px solid ${scoreBorder}`,
                borderLeft: `5px solid ${scoreColor}`,
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                padding: '16px 20px',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.2s ease',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  ĐIỂM TUÂN THỦ TOÀN DIỆN
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 800,
                    color: scoreColor,
                    lineHeight: 1.2,
                    marginTop: 4,
                  }}
                >
                  {scoreValue === null ? '—' : scoreValue}{' '}
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#94a3b8' }}>/ 100</span>
                </div>
              </div>
              <div style={{ marginTop: 8 }}>
                <Progress
                  percent={scoreValue ?? 0}
                  strokeColor={scoreValue === null ? '#cbd5e1' : scoreColor}
                  showInfo={false}
                  size="small"
                  style={{ margin: '0 0 6px 0' }}
                />
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {summary.scoreLabel}
                </div>
              </div>
            </div>
          </Col>

          {/* Card 2: Tổng Nghĩa Vụ Đang Quản Lý */}
          <Col xs={24} sm={12} lg={8}>
            <div
              style={{
                background: '#ffffff',
                borderRadius: 14,
                border: '1px solid #bfdbfe',
                borderLeft: '5px solid #2563eb',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                padding: '16px 20px',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.2s ease',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  TỔNG NGHĨA VỤ ĐANG QUẢN LÝ
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 800,
                    color: '#0f172a',
                    lineHeight: 1.2,
                    marginTop: 4,
                  }}
                >
                  {summary.totalTasks}
                </div>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
                {summary.hasData ? (
                  <>
                    Đã hoàn tất: <Text strong style={{ color: '#16a34a' }}>{summary.completedTasks}</Text> / {summary.totalTasks} việc
                    {summary.cancelledTasks > 0 && (
                      <span style={{ marginLeft: 6, color: '#94a3b8' }}>
                        (Đã hủy: {summary.cancelledTasks})
                      </span>
                    )}
                  </>
                ) : (
                  <span>Chưa có nghĩa vụ nào được tạo từ rà soát</span>
                )}
              </div>
            </div>
          </Col>

          {/* Card 3: Nghĩa Vụ Ưu Tiên Cao */}
          <Col xs={24} sm={12} lg={8}>
            <div
              style={{
                background: '#ffffff',
                borderRadius: 14,
                border: `1px solid ${priorityBorderColor}`,
                borderLeft: `5px solid ${priorityAccentColor}`,
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                padding: '16px 20px',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.2s ease',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  NGHĨA VỤ ƯU TIÊN CAO
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <span
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: priorityAccentColor,
                      lineHeight: 1.2,
                    }}
                  >
                    {summary.highPriorityTasksCount}
                  </span>
                  {summary.escalatedOverdueCount > 0 && (
                    <Tag color="error" style={{ margin: 0, fontSize: 11, fontWeight: 600 }}>
                      +{summary.escalatedOverdueCount} quá hạn nâng mức
                    </Tag>
                  )}
                </div>
              </div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 8, paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
                {!summary.hasData ? (
                  <Text type="secondary">{summary.priorityStatusLabel}</Text>
                ) : summary.overdueTasks > 0 ? (
                  <Text type="danger" strong>{summary.priorityStatusLabel}</Text>
                ) : summary.highPriorityTasksCount > 0 ? (
                  <Text style={{ color: '#ea580c', fontWeight: 600 }}>{summary.priorityStatusLabel}</Text>
                ) : (
                  <Text type="success" strong>{summary.priorityStatusLabel}</Text>
                )}
              </div>
            </div>
          </Col>
        </Row>
      </Spin>

      {/* BẢNG NGHĨA VỤ ƯU TIÊN CAO CẦN XỬ LÝ NGAY & BIỂU ĐỒ PHÂN BỔ */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            title={
              <Space wrap size={8}>
                <span>Nghĩa Vụ Cần Xử Lý Ngay</span>
                {summary.highPriorityTasksCount > 0 && (
                  <Tag color={summary.overdueTasks > 0 ? 'error' : 'orange'} style={{ margin: 0, fontWeight: 600 }}>
                    {summary.highPriorityTasksCount} ưu tiên cao
                  </Tag>
                )}
              </Space>
            }
            extra={
              <Button type="link" onClick={() => navigate('/tasks')} icon={<ArrowRightOutlined />}>
                Xem tất cả ({summary.totalTasks})
              </Button>
            }
            style={{ borderRadius: 10 }}
          >
            {!summary.hasData ? (
              <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                <CompassOutlined style={{ fontSize: 34, color: '#94a3b8' }} />
                <Paragraph strong style={{ marginTop: 12, marginBottom: 4, color: '#334155' }}>
                  Chưa có nghĩa vụ tuân thủ nào được theo dõi
                </Paragraph>
                <Paragraph type="secondary" style={{ fontSize: 12.5, maxWidth: 460, margin: '0 auto 14px' }}>
                  Hãy vào mục Rà Soát Doanh Nghiệp để rà soát và xác nhận bộ nghĩa vụ tuân thủ phù hợp với doanh nghiệp.
                </Paragraph>
                {canViewContext && (
                  <Button
                    type="primary"
                    icon={<ThunderboltOutlined />}
                    onClick={() => navigate('/context')}
                  >
                    Đi đến Rà Soát Doanh Nghiệp
                  </Button>
                )}
              </div>
            ) : summary.highPriorityTasks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 12px' }}>
                <CheckCircleOutlined style={{ fontSize: 36, color: '#52c41a' }} />
                <Paragraph style={{ marginTop: 12, marginBottom: 0 }}>
                  Không có nghĩa vụ ưu tiên cao hoặc quá hạn nào cần xử lý ngay!
                </Paragraph>
              </div>
            ) : (
              <Table<DashboardPriorityTaskItem>
                dataSource={summary.highPriorityTasks}
                rowKey="id"
                pagination={{ pageSize: 5, hideOnSinglePage: true, size: 'small' }}
                size="small"
                scroll={{ x: 'max-content' }}
                columns={[
                  {
                    title: 'Tên nghĩa vụ',
                    dataIndex: 'title',
                    width: 260,
                    render: (text: string, record) => (
                      <div style={{ maxWidth: 260 }}>
                        <Text
                          strong
                          style={{ cursor: 'pointer', color: '#1677ff', fontSize: 13 }}
                          onClick={() => navigate('/tasks', { state: { openTaskId: record.id } })}
                        >
                          {text}
                        </Text>
                        <div style={{ fontSize: 11, color: '#8c8c8c' }}>
                          {record.legalBasis || record.category}
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: 'Mức độ & Cảnh báo',
                    dataIndex: 'priority',
                    width: 170,
                    render: (_priority, record) => (
                      <Space direction="vertical" size={4}>
                        <Space size={4} wrap>
                          <PriorityTag priority={record.priority} />
                          {record.isDanger && (
                            <Tag
                              color="error"
                              icon={<WarningOutlined />}
                              style={{ margin: 0, fontWeight: 700, fontSize: 11 }}
                            >
                              Nguy hiểm
                            </Tag>
                          )}
                        </Space>
                        {record.dangerLabel && (
                          <span style={{ fontSize: 11, color: '#dc2626', fontWeight: 600 }}>
                            {record.dangerLabel}
                          </span>
                        )}
                        {record.isEscalatedOverdue && (
                          <span style={{ fontSize: 10.5, color: '#b91c1c' }}>
                            Tự nâng từ mức {record.originalPriority === 'medium' ? 'Trung bình' : 'Thấp'} do quá hạn
                          </span>
                        )}
                      </Space>
                    ),
                  },
                  {
                    title: 'Hạn chót',
                    dataIndex: 'dueDate',
                    width: 110,
                    render: (dueDate: string | null, record) => {
                      if (!dueDate) return <Text type="secondary">Chưa ấn định</Text>;
                      const formatted = new Date(dueDate).toLocaleDateString('vi-VN');
                      return (
                        <div style={{ fontSize: 12 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              color: record.isOverdue
                                ? '#dc2626'
                                : record.daysLeft <= 7
                                  ? '#ea580c'
                                  : '#334155',
                            }}
                          >
                            {formatted}
                          </div>
                          {!record.isOverdue && (
                            <div style={{ fontSize: 10.5, color: '#64748b' }}>
                              Còn {record.daysLeft} ngày
                            </div>
                          )}
                        </div>
                      );
                    },
                  },
                  {
                    title: 'Trạng thái',
                    dataIndex: 'status',
                    width: 130,
                    render: (status: string) => <TaskStatusTag status={status} />,
                  },
                  {
                    title: 'Vai trò phụ trách',
                    dataIndex: 'assigneeRole',
                    width: 135,
                    render: (role: string) => (
                      <Tag color="blue" style={{ margin: 0 }}>
                        {ROLE_LABELS[role] || role || 'Chủ doanh nghiệp'}
                      </Tag>
                    ),
                  },
                ]}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card title="Phân Bổ Tình Trạng Tuân Thủ" style={{ borderRadius: 10, height: '100%' }}>
            <div style={{ height: 210, display: 'flex', justifyContent: 'center' }}>
              <Doughnut
                data={chartData}
                options={{
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: {
                    legend: { display: !hasChartData, position: 'top' },
                    tooltip: {
                      enabled: hasChartData,
                      callbacks: {
                        label: (ctx) => {
                          const item = summary.statusDistribution[ctx.dataIndex];
                          if (!item) return `${ctx.label}: ${ctx.parsed}`;
                          return ` ${item.label}: ${item.count} việc (${item.percent}%)`;
                        },
                      },
                    },
                  },
                }}
              />
            </div>

            {hasChartData ? (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {summary.statusDistribution.map((item) => (
                  <div
                    key={item.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          backgroundColor: item.color,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                    </div>
                    <span style={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                      {item.count} <span style={{ color: '#64748b', fontWeight: 500 }}>({item.percent}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8', marginTop: 12 }}>
                Chưa có nghĩa vụ để thống kê phân bổ
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* MODAL XÁC NHẬN CẬP NHẬT PHÁP LUẬT ĐÃ ĐƯỢC ADMIN PHÊ DUYỆT */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ThunderboltOutlined style={{ color: '#fa541c', fontSize: 18 }} />
            <span>Xác Nhận Cập Nhật Quy Định Mới</span>
          </div>
        }
        open={microSurveyVisible && Boolean(activeUpdate)}
        onCancel={() => setMicroSurveyVisible(false)}
        footer={[
          <Button key="back" onClick={() => setMicroSurveyVisible(false)}>
            Đóng
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={updatingLawContext}
            onClick={() => handleAcknowledgeUpdate('CONFIRMED')}
            style={{ backgroundColor: '#fa541c', borderColor: '#fa541c' }}
          >
            Lưu Cập Nhật Bối Cảnh Mới
          </Button>,
        ]}
      >
        {activeUpdate && (
          <div style={{ padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '10px 14px', backgroundColor: '#fafafa', borderRadius: 8, border: '1px solid #f0f0f0' }}>
              <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>VĂN BẢN / QUY ĐỊNH MỚI CẬP NHẬT:</Text>
              <Text strong style={{ fontSize: 13, color: '#1677ff' }}>
                {activeUpdate.legalReference}
              </Text>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                {activeUpdate.issuedBy} • Hiệu lực: {activeUpdate.effectiveDate}
              </div>
            </div>

            <div>
              <Text strong style={{ fontSize: 13 }}>
                Câu hỏi rà soát nhanh:
              </Text>
              <Paragraph style={{ marginTop: 6, fontSize: 13, color: '#262626' }}>
                &ldquo;{activeUpdate.question}&rdquo;
              </Paragraph>
            </div>

            <div>
              <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
                Chọn tình trạng tuân thủ thực tế của doanh nghiệp:
              </Text>
              <Radio.Group
                value={microSelectedOption}
                onChange={(e) => setMicroSelectedOption(e.target.value)}
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                {activeUpdate.options.map((opt) => (
                  <Radio key={opt} value={opt}>{opt}</Radio>
                ))}
              </Radio.Group>
            </div>

            <div style={{ fontSize: 11, color: '#8c8c8c', fontStyle: 'italic' }}>
              * Lưu ý: Câu trả lời được lưu vào hồ sơ bối cảnh của doanh nghiệp và giữ nguyên toàn bộ bản ghi lịch sử trước đó theo nguyên tắc Luật không hồi tố.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

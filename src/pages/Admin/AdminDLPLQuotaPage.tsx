import React, { useEffect, useState } from 'react';
import {
  Card,
  Progress,
  Button,
  Tag,
  Typography,
  Space,
  Spin,
  message,
  Modal,
  Pagination,
} from 'antd';
import {
  BookOutlined,
  CloudSyncOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  KeyOutlined,
  DeleteOutlined,
  NotificationOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { Input } from 'antd';
import apiClient from '../../api/client';
import { CelraTable } from '../../components/common/CelraTable';

const { Title, Text } = Typography;

export const AdminDLPLQuotaPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [quotaData, setQuotaData] = useState<any>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [confirmSyncModalOpen, setConfirmSyncModalOpen] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['TAX_CIT']);
  const [docPage, setDocPage] = useState<number>(1);
  const [docTotal, setDocTotal] = useState<number>(20);
  const [fetchingDocs, setFetchingDocs] = useState<boolean>(false);
  const [syncedLegalDocs, setSyncedLegalDocs] = useState<any[]>([
    {
      code: '67/2025/QH15',
      name: 'Luật Thuế thu nhập doanh nghiệp 2025 (Chính sách phân bậc thuế suất 15%, 17%, miễn thuế <= 1 tỷ)',
      category: 'TAX_CIT',
      issuedBy: 'Quốc hội',
      status: 'Còn hiệu lực',
      effectiveDate: '01/10/2025',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '320/2025/NĐ-CP',
      name: 'Nghị định 320/2025/NĐ-CP quy định chi tiết thi hành Luật Thuế TNDN 67/2025 (Đính chính bởi QĐ 517/QĐ-BTC)',
      category: 'TAX_CIT',
      issuedBy: 'Chính phủ',
      status: 'Còn hiệu lực',
      effectiveDate: '15/12/2025',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '20/2026/TT-BTC',
      name: 'Thông tư 20/2026/TT-BTC hướng dẫn Luật Thuế TNDN và Nghị định 320/2025/NĐ-CP (Thay thế TT 96/2015/TT-BTC)',
      category: 'TAX_CIT',
      issuedBy: 'Bộ Tài chính',
      status: 'Còn hiệu lực',
      effectiveDate: '12/03/2026',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '20/2026/NĐ-CP',
      name: 'Nghị định 20/2026/NĐ-CP hỗ trợ doanh nghiệp nhỏ và vừa thành lập mới, miễn thuế TNDN 3 năm đầu',
      category: 'TAX_CIT',
      issuedBy: 'Chính phủ',
      status: 'Còn hiệu lực',
      effectiveDate: '15/01/2026',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '141/2026/NĐ-CP',
      name: 'Nghị định 141/2026/NĐ-CP quy định chính sách miễn thuế TNDN cho doanh nghiệp có doanh thu từ 1 tỷ đồng trở xuống',
      category: 'TAX_CIT',
      issuedBy: 'Chính phủ',
      status: 'Còn hiệu lực',
      effectiveDate: '01/01/2026',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '198/2025/QH15',
      name: 'Nghị quyết 198/2025/QH15 về cơ chế, chính sách đặc thù hỗ trợ phát triển doanh nghiệp nhỏ và vừa',
      category: 'TAX_CIT',
      issuedBy: 'Quốc hội',
      status: 'Còn hiệu lực',
      effectiveDate: '01/01/2026',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '48/2024/QH15',
      name: 'Luật Thuế Giá trị gia tăng 2024 (Quy định ngưỡng thanh toán không dùng tiền mặt từ 5.000.000 VNĐ)',
      category: 'TAX_CIT',
      issuedBy: 'Quốc hội',
      status: 'Còn hiệu lực',
      effectiveDate: '01/07/2025',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '91/2022/NĐ-CP',
      name: 'Nghị định 91/2022/NĐ-CP sửa đổi Nghị định 126/2020 (Quy định tạm nộp thuế TNDN 4 quý đạt tối thiểu 80%)',
      category: 'TAX_CIT',
      issuedBy: 'Chính phủ',
      status: 'Còn hiệu lực',
      effectiveDate: '30/10/2022',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
    {
      code: '96/2015/TT-BTC',
      name: 'Thông tư 96/2015/TT-BTC hướng dẫn thuế TNDN (Đã được thay thế bởi TT 20/2026/TT-BTC - Dùng tra cứu kỳ cũ)',
      category: 'TAX_CIT',
      issuedBy: 'Bộ Tài chính',
      status: 'Hết hiệu lực (Lưu trữ)',
      effectiveDate: '06/08/2015',
      sourceUrl: 'https://dulieuphapluat.vn',
      syncedAt: 'Cổng DLPL',
    },
  ]);
  // Danh sách thông báo cập nhật luật ĐÃ ĐƯỢC ADMIN PHÊ DUYỆT phát hành lên Dashboard doanh nghiệp (DB thực tế)
  interface ApprovedLegalUpdateView {
    id: string;
    sourceType: 'LEGAL_DOCUMENT' | 'RULE';
    sourceCode: string;
    sourceVersion: string;
    title: string;
    approvedAt: string;
    confirmedCount?: number;
    dismissedCount?: number;
  }
  const [approvedUpdates, setApprovedUpdates] = useState<ApprovedLegalUpdateView[]>([]);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [approvingTarget, setApprovingTarget] = useState<{
    sourceType: 'LEGAL_DOCUMENT' | 'RULE';
    sourceCode: string;
    title: string;
    legalReference: string;
    issuedBy: string;
    effectiveDate: string;
    sourceUrl?: string;
    sourceVersion?: string;
  } | null>(null);
  const [approveQuestion, setApproveQuestion] = useState('');
  const [submittingApprove, setSubmittingApprove] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const handleOpenApproveModal = (target: {
    sourceType: 'LEGAL_DOCUMENT' | 'RULE';
    sourceCode: string;
    title: string;
    legalReference?: string;
    issuedBy?: string;
    effectiveDate?: string;
    sourceUrl?: string;
    sourceVersion?: string;
    defaultQuestion?: string;
  }) => {
    setApprovingTarget({
      sourceType: target.sourceType,
      sourceCode: target.sourceCode,
      title: target.title,
      legalReference: target.legalReference || `${target.sourceCode} — ${target.title}`,
      issuedBy: target.issuedBy || 'Cổng Dữ Liệu Pháp Luật',
      effectiveDate: target.effectiveDate || 'Đang có hiệu lực',
      sourceUrl: target.sourceUrl,
      sourceVersion: target.sourceVersion,
    });
    setApproveQuestion(
      target.defaultQuestion ||
        `Doanh nghiệp đã rà soát và áp dụng các yêu cầu của "${target.sourceCode} — ${target.title}" vào hồ sơ tuân thủ kỳ hiện tại chưa?`,
    );
    setApproveModalOpen(true);
  };

  const handleConfirmApproveUpdate = async () => {
    if (!approvingTarget) return;
    setSubmittingApprove(true);
    try {
      const res = await apiClient.post<unknown, { message?: string }>('/admin/dlpl/approve-update', {
        sourceType: approvingTarget.sourceType,
        sourceCode: approvingTarget.sourceCode,
        title: approvingTarget.title,
        legalReference: approvingTarget.legalReference,
        issuedBy: approvingTarget.issuedBy,
        effectiveDate: approvingTarget.effectiveDate,
        sourceUrl: approvingTarget.sourceUrl,
        sourceVersion: approvingTarget.sourceVersion,
        question: approveQuestion.trim() || undefined,
      });
      message.success(
        res?.message || `Đã phê duyệt & phát hành thông báo "${approvingTarget.sourceCode}" ra Dashboard doanh nghiệp!`,
      );
      setApproveModalOpen(false);
      setApprovingTarget(null);
      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi máy chủ';
      message.error('Không thể phê duyệt thông báo: ' + msg);
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handleRevokeApprovedUpdate = async (idOrCode: string) => {
    setRevokingId(idOrCode);
    try {
      const res = await apiClient.delete<unknown, { message?: string }>(
        `/admin/dlpl/approved-updates/${encodeURIComponent(idOrCode)}`,
      );
      message.info(res?.message || 'Đã thu hồi thông báo khỏi Dashboard doanh nghiệp.');
      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lỗi máy chủ';
      message.error('Không thể thu hồi thông báo: ' + msg);
    } finally {
      setRevokingId(null);
    }
  };

  const fetchLegalDocsServerSide = async (page: number) => {
    setFetchingDocs(true);
    try {
      const res: any = await apiClient.get('/admin/dlpl/documents', {
        params: { page, limit: 10, query: 'thuế thu nhập doanh nghiệp' },
      });
      const list = Array.isArray(res?.items) ? res.items : (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));
      if (list.length > 0) {
        setSyncedLegalDocs(list);
        setDocTotal(res?.total || 20);
        setDocPage(page);
      }
    } catch (err: any) {
      console.warn('Fallback local docs on page change:', err);
    } finally {
      setFetchingDocs(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [quotaRes, rulesRes, approvedRes]: [any, any, any] = await Promise.all([
        apiClient.get('/admin/dlpl/quota'),
        apiClient.get('/rules'),
        apiClient.get('/admin/dlpl/approved-updates').catch(() => ({ items: [] })),
      ]);
      setQuotaData(quotaRes);
      setRules(Array.isArray(rulesRes) ? rulesRes : []);
      setApprovedUpdates(Array.isArray(approvedRes?.items) ? approvedRes.items : []);
      fetchLegalDocsServerSide(docPage || 1);
    } catch (err: any) {
      message.error('Không thể tải thông tin Quota: ' + (err.message || 'Lỗi'));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchData();
  }, []);

  const CATEGORY_CARDS = [
    {
      key: 'TAX_CIT',
      title: 'Đồng Bộ Toàn Bộ Văn Bản Pháp Luật Thuế TNDN',
      docCount: 20,
      quotaEstimate: 2, // 2 lượt gọi API (Trang 1 và Trang 2) kéo trọn vẹn toàn bộ 20 văn bản còn hiệu lực
      color: '#0d9488',
      bgColor: '#f0fdfa',
      borderColor: '#99f6e4',
      activeDocs: 'Kéo trực tiếp toàn bộ văn bản mới nhất từ Cổng Dữ Liệu Pháp Luật theo từ khóa "Thuế thu nhập doanh nghiệp"',
      apiUrlDesc: 'https://api.dulieuphapluat.vn/v1/legal-documents?q=thuế thu nhập doanh nghiệp',
      ready: true,
    },
  ];

  // Tính số lượt quota sẽ bị trừ dựa trên các thẻ đang chọn
  const estimatedDeduction = selectedCategories.reduce((acc, catKey) => {
    const found = CATEGORY_CARDS.find((c) => c.key === catKey);
    return acc + (found?.quotaEstimate || 0);
  }, 0);

  const toggleCategorySelection = (catKey: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catKey) ? prev.filter((k) => k !== catKey) : [...prev, catKey]
    );
  };

  const handleInstantSync = async () => {
    if (selectedCategories.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 thẻ chủ đề luật để đồng bộ!');
      return;
    }

    setSyncing(true);
    message.loading({ content: `Đang kết nối API DLPL để kéo văn bản mới cho ${selectedCategories.length} chủ đề (Dự kiến tiêu tốn ${estimatedDeduction} lượt)...`, key: 'syncing' });
    try {
      const res: any = await apiClient.post('/admin/dlpl/sync-now', { categories: selectedCategories });
      message.success({
        content: res.message || `Đồng bộ thành công! Đã trừ ${estimatedDeduction} lượt API từ tài khoản DLPL.`,
        key: 'syncing',
        duration: 4,
      });
      if (res.details?.syncedDocs && Array.isArray(res.details.syncedDocs) && res.details.syncedDocs.length > 0) {
        setSyncedLegalDocs(res.details.syncedDocs);
      }
      fetchData();
    } catch (err: any) {
      message.error({
        content: 'Đồng bộ thất bại: ' + (err.message || 'Vui lòng kiểm tra API key'),
        key: 'syncing',
      });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip="Đang kiểm tra kết nối API Dữ Liệu Pháp Luật..." />
      </div>
    );
  }

  const columns = [
    {
      title: 'Mã Quy Tắc',
      dataIndex: 'code',
      key: 'code',
      render: (code: string) => <Tag color="blue" style={{ fontWeight: 600 }}>{code}</Tag>,
    },
    {
      title: 'Tiêu Đề Quy Định',
      dataIndex: 'title',
      key: 'title',
      render: (title: string, record: any) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1e293b' }}>{title}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>{record.conditionSummary}</div>
        </div>
      ),
    },
    {
      title: 'Văn Bản Pháp Luật Căn Cứ',
      dataIndex: 'legalReference',
      key: 'legalReference',
      render: (ref: string) => (
        <Tag color="cyan" style={{ fontSize: 12 }}>
          {ref || 'Thông tư / Nghị định'}
        </Tag>
      ),
    },
    {
      title: 'Độ Ưu Tiên',
      dataIndex: 'priority',
      key: 'priority',
      render: (priority: string) => {
        const color = priority === 'high' || priority === 'urgent' ? 'red' : 'orange';
        return <Tag color={color}>{priority ? priority.toUpperCase() : 'MEDIUM'}</Tag>;
      },
    },
    {
      title: 'Phiên Bản',
      dataIndex: 'version',
      key: 'version',
      render: (v: string) => <Text code>{v || '1.0'}</Text>,
    },
    {
      title: 'Thông Báo Dashboard DN',
      key: 'broadcast',
      render: (_: unknown, record: any) => {
        const published = approvedUpdates.find((u) => u.sourceCode === record.code);
        return published ? (
          <Space size={6} wrap>
            <Tag color="green" style={{ margin: 0 }}>Đang phát hành</Tag>
            <Button
              size="small"
              danger
              icon={<StopOutlined />}
              loading={revokingId === published.id}
              onClick={() => handleRevokeApprovedUpdate(published.id)}
            >
              Thu hồi
            </Button>
          </Space>
        ) : (
          <Button
            size="small"
            type="primary"
            ghost
            icon={<NotificationOutlined />}
            onClick={() =>
              handleOpenApproveModal({
                sourceType: 'RULE',
                sourceCode: record.code,
                title: record.title,
                legalReference: record.legalReference || record.code,
                issuedBy: `Phiên bản quy tắc ${record.version || '1.0'}`,
                effectiveDate: record.effectiveDate
                  ? new Date(record.effectiveDate).toLocaleDateString('vi-VN')
                  : 'Đang áp dụng',
                sourceVersion: `${record.version || '1.0'}_${Date.now()}`,
                defaultQuestion:
                  record.conditionSummary ||
                  `Doanh nghiệp đã đáp ứng điều kiện tuân thủ cho "${record.title}" chưa?`,
              })
            }
          >
            Duyệt &amp; Phát hành
          </Button>
        );
      },
    },
  ];

  return (
    <div>
      {/* Page Title */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: '#0f172a' }}>
            Quản Trị Tri Thức Luật
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Đồng bộ văn bản luật từ Cổng Dữ Liệu Pháp Luật Việt Nam (dulieuphapluat.vn) và kiểm soát bộ quy tắc tuân thủ.
          </Text>
        </div>
      </div>

      {/* QUẢN LÝ THÔNG BÁO CẬP NHẬT PHÁP LUẬT ĐÃ PHÊ DUYỆT RA DASHBOARD DOANH NGHIỆP */}
      <Card
        size="small"
        style={{
          marginBottom: 20,
          borderRadius: 12,
          border: approvedUpdates.length > 0 ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
          background: approvedUpdates.length > 0 ? '#f0fdf4' : '#f8fafc',
        }}
        title={
          <Space wrap>
            <NotificationOutlined style={{ color: approvedUpdates.length > 0 ? '#16a34a' : '#64748b' }} />
            <span style={{ fontWeight: 700, fontSize: 14 }}>
              Thông Báo Cập Nhật Luật Đang Phát Hành Lên Dashboard Doanh Nghiệp ({approvedUpdates.length})
            </span>
          </Space>
        }
      >
        {approvedUpdates.length === 0 ? (
          <Text type="secondary" style={{ fontSize: 12.5 }}>
            Hiện chưa có thông báo cập nhật luật nào đang phát hành. Các văn bản kéo từ DLPL chỉ nằm trong kho tra cứu nội bộ — Dashboard doanh nghiệp chỉ hiển thị khi Admin bấm <strong>"Duyệt &amp; Phát hành"</strong> bên dưới.
          </Text>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {approvedUpdates.map((item) => (
              <div
                key={item.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid #dcfce7',
                  borderRadius: 10,
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                  <Space wrap size={6}>
                    <Tag color="green" style={{ margin: 0, fontWeight: 600 }}>ĐANG PHÁT HÀNH</Tag>
                    <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>{item.sourceCode}</Tag>
                    <Text strong style={{ fontSize: 13 }}>{item.title}</Text>
                  </Space>
                  <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                    Duyệt lúc: <strong>{new Date(item.approvedAt).toLocaleString('vi-VN')}</strong>
                    {' • '}Đã xác nhận: <strong style={{ color: '#16a34a' }}>{item.confirmedCount || 0}</strong> DN
                    {' • '}Để sau: <strong>{item.dismissedCount || 0}</strong> DN
                  </div>
                </div>
                <Button
                  size="small"
                  danger
                  icon={<StopOutlined />}
                  loading={revokingId === item.id}
                  onClick={() => handleRevokeApprovedUpdate(item.id)}
                >
                  Thu hồi thông báo
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Card 1: Dữ Liệu Pháp Luật (DLPL) Quota & Thống kê */}
      <Card
        title={
          <Space wrap>
            <BookOutlined style={{ color: '#2563eb' }} />
            <span>Hạn Mức &amp; Kiểm Soát API Dữ Liệu Pháp Luật (dulieuphapluat.vn)</span>
          </Space>
        }
        extra={
          <Space wrap>
            {quotaData?.hasCustomKey && (
              <Tag color="cyan" style={{ fontSize: 11, margin: 0 }}>
                Key tuỳ chỉnh: {quotaData.customApiKey}
              </Tag>
            )}
            <Button
              icon={<KeyOutlined />}
              size="small"
              onClick={() => {
                setCustomKeyInput('');
                setKeyModalOpen(true);
              }}
              style={{ borderRadius: 6, fontWeight: 600, fontSize: 12 }}
            >
              {quotaData?.hasCustomKey ? 'Đổi API Key Khác' : 'Gắn API Key Mới'}
            </Button>
          </Space>
        }
        style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
            <div>
              <Text type="secondary" style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>SỐ LƯỢT GỌI API CÒN LẠI TRONG THÁNG</Text>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#0f172a' }}>
                <span style={{ color: '#2563eb' }}>{quotaData?.remainingCalls || 0}</span>{' '}
                <span style={{ fontSize: 15, fontWeight: 500, color: '#64748b' }}>
                  / {quotaData?.totalMonthlyLimit || 1000} lượt
                </span>
              </div>
            </div>
            <Tag color="green" style={{ fontSize: 12, padding: '3px 8px', borderRadius: 6, fontWeight: 600 }}>
              Đã dùng {quotaData?.usedCalls || 0} lượt ({quotaData?.usagePercent || 0}%)
            </Tag>
          </div>
          <Progress percent={quotaData?.usagePercent || 0} strokeColor="#2563eb" status="active" />
        </div>

      </Card>

      {/* Card 3: BẢNG DANH SÁCH VĂN BẢN ĐÃ KÉO VỀ TỪ DLPL (CÓ TAB PHÂN LOẠI) */}
      <Card
        title={
          <Space>
            <BookOutlined style={{ color: '#0d9488' }} />
            <span style={{ fontWeight: 800 }}>
              Danh Sách Văn Bản Luật Đã Kéo Về Từ DLPL
            </span>
          </Space>
        }
        extra={
          <Button
            type="primary"
            icon={<CloudSyncOutlined />}
            loading={syncing}
            onClick={() => setConfirmSyncModalOpen(true)}
            style={{
              borderRadius: 8,
              background: '#0d9488',
              borderColor: '#0d9488',
              fontWeight: 700,
              fontSize: 12,
              height: 34,
              padding: '0 16px',
            }}
          >
            Cập Nhật Toàn Bộ
          </Button>
        }
        bordered={false}
        style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: 20 }}
      >
        {(() => {
          const filteredDocs = syncedLegalDocs;

          return (
            <div>
              <div style={{ overflowX: 'auto', marginTop: 8 }}>
                {fetchingDocs && (
                  <div style={{ textAlign: 'center', padding: '20px 0' }}>
                    <Spin tip="Đang tải dữ liệu từ Cổng Dữ Liệu Pháp Luật..." />
                  </div>
                )}
                {!fetchingDocs && (
                  <table style={{ width: '100%', minWidth: 700, textAlign: 'left', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: 11, textTransform: 'uppercase' }}>
                        <th style={{ padding: '10px 12px' }}>Số Hiệu</th>
                        <th style={{ padding: '10px 12px' }}>Tên Văn Bản Pháp Luật</th>
                        <th style={{ padding: '10px 12px' }}>Chủ Đề</th>
                        <th style={{ padding: '10px 12px' }}>Cơ Quan</th>
                        <th style={{ padding: '10px 12px' }}>Tình Trạng</th>
                        <th style={{ padding: '10px 12px' }}>Hiệu Lực</th>
                        <th style={{ padding: '10px 12px' }}>Thông Báo DN</th>
                        <th style={{ padding: '10px 12px', textAlign: 'right' }}>Nguồn DLPL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDocs.length > 0 ? (
                        filteredDocs.map((doc, idx) => {
                          const published = approvedUpdates.find((u) => u.sourceCode === doc.code);
                          return (
                          <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>
                              {doc.code}
                            </td>
                            <td style={{ padding: '10px 12px', fontWeight: 600, color: '#1e293b', maxWidth: 360 }}>
                              {doc.name}
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <Tag color="teal" style={{ fontSize: 11, margin: 0, fontWeight: 600 }}>
                                Thuế TNDN
                              </Tag>
                            </td>
                            <td style={{ padding: '10px 12px', color: '#64748b' }}>
                              {doc.issuedBy || 'Chính phủ'}
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <Tag color="green" style={{ fontSize: 11, margin: 0 }}>
                                {doc.status}
                              </Tag>
                            </td>
                            <td style={{ padding: '10px 12px', color: '#64748b', fontSize: 11.5 }}>
                              {doc.effectiveDate}
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              {published ? (
                                <Space size={4} wrap>
                                  <Tag color="green" style={{ fontSize: 11, margin: 0 }}>Đã phát hành</Tag>
                                  <Button
                                    size="small"
                                    danger
                                    type="link"
                                    style={{ padding: 0, height: 'auto', fontSize: 11 }}
                                    loading={revokingId === published.id}
                                    onClick={() => handleRevokeApprovedUpdate(published.id)}
                                  >
                                    Thu hồi
                                  </Button>
                                </Space>
                              ) : (
                                <Button
                                  size="small"
                                  type="primary"
                                  ghost
                                  icon={<NotificationOutlined />}
                                  style={{ fontSize: 11 }}
                                  onClick={() =>
                                    handleOpenApproveModal({
                                      sourceType: 'LEGAL_DOCUMENT',
                                      sourceCode: doc.code,
                                      title: doc.name,
                                      legalReference: `${doc.code} — ${doc.name}`,
                                      issuedBy: doc.issuedBy || 'Cổng Dữ Liệu Pháp Luật',
                                      effectiveDate: doc.effectiveDate || 'Đang áp dụng',
                                      sourceUrl: doc.sourceUrl,
                                    })
                                  }
                                >
                                  Duyệt &amp; Phát hành
                                </Button>
                              )}
                            </td>
                            <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                              <a
                                href={doc.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                style={{ color: '#0d9488', fontWeight: 600, textDecoration: 'none' }}
                              >
                                Xem văn bản gốc &rarr;
                              </a>
                            </td>
                          </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '24px 0', color: '#94a3b8' }}>
                            Chưa có văn bản nào được kéo về cho chủ đề này.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* BỘ PHÂN TRANG CANH GIỮA */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: 16, paddingTop: 14, borderTop: '1px solid #f1f5f9' }}>
                <Pagination
                  current={docPage}
                  pageSize={10}
                  total={docTotal}
                  onChange={(newPage) => {
                    fetchLegalDocsServerSide(newPage);
                  }}
                  showSizeChanger={false}
                  size="small"
                />
              </div>
            </div>
          );
        })()}
      </Card>

      {/* Card 4: Rules Table */}
      <Card
        title={
          <Space>
            <BookOutlined />
            <span>Danh Mục Quy Tắc Luật Cốt Lõi Đang Áp Dụng Rà Soát ({rules.length} quy tắc)</span>
          </Space>
        }
        bordered={false}
        style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
      >
        <CelraTable
          columns={columns}
          dataSource={rules}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showTotal: (total: number) => `Tổng số ${total} quy tắc pháp lý`,
          }}
        />
      </Card>

      {/* MODAL PHÊ DUYỆT & PHÁT HÀNH THÔNG BÁO CẬP NHẬT PHÁP LUẬT CHO DOANH NGHIỆP */}
      <Modal
        title={
          <Space>
            <NotificationOutlined style={{ color: '#16a34a' }} />
            <span style={{ fontWeight: 700, fontSize: 16 }}>Phê Duyệt &amp; Phát Hành Thông Báo Cập Nhật Luật</span>
          </Space>
        }
        open={approveModalOpen && Boolean(approvingTarget)}
        onCancel={() => setApproveModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setApproveModalOpen(false)}>
            Hủy
          </Button>,
          <Button
            key="approve"
            type="primary"
            icon={<CheckCircleOutlined />}
            loading={submittingApprove}
            style={{ background: '#16a34a', borderColor: '#16a34a' }}
            onClick={handleConfirmApproveUpdate}
          >
            Phê Duyệt &amp; Hiển Thị Lên Dashboard DN
          </Button>,
        ]}
        width={680}
        centered
        destroyOnClose
      >
        {approvingTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <Space wrap size={6} style={{ marginBottom: 6 }}>
                <Tag color="blue">{approvingTarget.sourceCode}</Tag>
                <Tag color="cyan">
                  {approvingTarget.sourceType === 'RULE' ? 'Quy tắc tuân thủ' : 'Văn bản pháp luật'}
                </Tag>
              </Space>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{approvingTarget.title}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                Cơ quan/Nguồn: <strong>{approvingTarget.issuedBy}</strong> • Hiệu lực:{' '}
                <strong>{approvingTarget.effectiveDate}</strong>
              </div>
            </div>

            <div>
              <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                Câu hỏi rà soát nhanh gửi tới Dashboard doanh nghiệp:
              </Text>
              <Input.TextArea
                rows={3}
                value={approveQuestion}
                onChange={(e) => setApproveQuestion(e.target.value)}
                placeholder="Nhập câu hỏi kiểm tra nhanh tình trạng tuân thủ theo quy định mới..."
              />
            </div>

            <div style={{ background: '#eff6ff', border: '1px dashed #93c5fd', borderRadius: 8, padding: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <SafetyCertificateOutlined style={{ color: '#2563eb' }} />
                <Text strong style={{ color: '#1e40af', fontSize: 12.5 }}>
                  Cơ Chế Phát Hành Kiểm Soát (Admin-Approved):
                </Text>
              </div>
              <div style={{ fontSize: 12, color: '#1e3a8a', lineHeight: 1.55 }}>
                Chỉ sau khi Admin bấm phê duyệt tại đây, banner thông báo cập nhật luật mới xuất hiện trên Dashboard của doanh nghiệp. Doanh nghiệp xác nhận hoặc tạm ẩn xong sẽ không bị lặp lại thông báo cũ và vẫn bảo toàn 100% lịch sử tuân thủ trước đó.
              </div>
            </div>
          </div>
        )}
      </Modal>
      {/* MODAL CẤU HÌNH API KEY DỮ LIỆU PHÁP LUẬT TUỲ CHỈNH */}
      <Modal
        title={
          <Space>
            <KeyOutlined style={{ color: '#0d9488' }} />
            <span style={{ fontWeight: 700, fontSize: 16 }}>Gắn API Key Dữ Liệu Pháp Luật (dulieuphapluat.vn)</span>
          </Space>
        }
        open={keyModalOpen}
        onCancel={() => setKeyModalOpen(false)}
        footer={[
          quotaData?.hasCustomKey && (
            <Button
              key="delete"
              danger
              icon={<DeleteOutlined />}
              onClick={async () => {
                try {
                  await apiClient.delete('/admin/dlpl/config');
                  message.success('Đã xóa key tùy chỉnh, quay về cấu hình .env mặc định');
                  setKeyModalOpen(false);
                  fetchData();
                } catch (err: any) {
                  message.error(err.message || 'Lỗi khi xóa key');
                }
              }}
            >
              Xóa Key Tùy Chỉnh
            </Button>
          ),
          <Button key="cancel" onClick={() => setKeyModalOpen(false)}>
            Hủy
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={savingKey}
            disabled={!customKeyInput.trim()}
            style={{ background: '#0d9488', borderColor: '#0d9488', fontWeight: 600 }}
            onClick={async () => {
              setSavingKey(true);
              const hide = message.loading({ content: 'Đang kết nối đến máy chủ Cổng Dữ Liệu Pháp Luật để kiểm tra tính hợp lệ của Key...', key: 'verifyKey' });
              try {
                const res: any = await apiClient.post('/admin/dlpl/config', { apiKey: customKeyInput.trim() });
                hide();
                message.success({
                  content: res.message || '✅ Xác thực thành công! API Key hợp lệ và đã được kích hoạt.',
                  key: 'verifyKey',
                  duration: 5,
                });
                setKeyModalOpen(false);
                setCustomKeyInput('');
                fetchData();
              } catch (err: any) {
                hide();
                message.error({
                  content: err.response?.data?.message || err.message || '❌ Kết nối thất bại: API Key không hợp lệ hoặc đã hết hạn!',
                  key: 'verifyKey',
                  duration: 6,
                });
              } finally {
                setSavingKey(false);
              }
            }}
          >
            Xác Thực &amp; Kích Hoạt Key
          </Button>,
        ]}
        centered
      >
        <div style={{ padding: '8px 0' }}>
          <p style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.5, margin: '0 0 12px 0' }}>
            Khi tài khoản cũ hết lượt (1.000 lượt/tháng), bạn chỉ cần dán <strong>API Key mới</strong> lấy từ cổng <a href="https://dulieuphapluat.vn" target="_blank" rel="noreferrer" style={{ color: '#0d9488', fontWeight: 600 }}>dulieuphapluat.vn</a> vào đây. Hệ thống sẽ lập tức nhận key mới và làm mới hạn mức mà <strong>không cần phải sửa file .env hay khởi động lại server</strong>!
          </p>
          <div style={{ marginBottom: 8, fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
            Nhập chuỗi Bearer API Key mới:
          </div>
          <Input.Password
            placeholder="Dán API Key (Ví dụ: eyJhbGciOi...)"
            value={customKeyInput}
            onChange={(e) => setCustomKeyInput(e.target.value)}
            style={{ height: 40, borderRadius: 8 }}
          />
        </div>
      </Modal>

      {/* MODAL XÁC NHẬN CHỌN THẺ VÀ DỰ TOÁN QUOTA TRƯỚC KHI KÉO LUẬT */}
      <Modal
        title={
          <Space>
            <CloudSyncOutlined style={{ color: '#0d9488', fontSize: 18 }} />
            <span style={{ fontWeight: 800, fontSize: 16 }}>Xác Nhận Kéo Dữ Liệu Pháp Luật Từ DLPL</span>
          </Space>
        }
        open={confirmSyncModalOpen}
        onCancel={() => setConfirmSyncModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setConfirmSyncModalOpen(false)}>
            Hủy Bỏ
          </Button>,
          <Button
            key="confirm"
            type="primary"
            loading={syncing}
            disabled={selectedCategories.length === 0}
            style={{ background: '#0d9488', borderColor: '#0d9488', fontWeight: 700 }}
            onClick={async () => {
              setConfirmSyncModalOpen(false);
              await handleInstantSync();
            }}
          >
            Xác Nhận Kéo Toàn Bộ Văn Bản
          </Button>,
        ]}
        centered
        width={600}
      >
        <div style={{ padding: '8px 0' }}>
          <p style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.5, margin: '0 0 14px 0' }}>
            Vui lòng chọn các thẻ chủ đề pháp luật bạn muốn đồng bộ. Hệ thống sẽ kết nối trực tiếp đến Cổng <strong>dulieuphapluat.vn</strong> và trừ số lượt gọi tương ứng vào hạn ngạch tài khoản của bạn.
          </p>

          {/* Danh sách thẻ để chọn */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>
              Chọn các thẻ chủ đề cần kéo dữ liệu mới:
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {CATEGORY_CARDS.map((cat) => {
                const isChecked = selectedCategories.includes(cat.key);
                return (
                  <div
                    key={cat.key}
                    onClick={() => toggleCategorySelection(cat.key)}
                    style={{
                      cursor: 'pointer',
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: isChecked ? cat.bgColor : '#f8fafc',
                      border: `1.5px solid ${isChecked ? cat.color : '#e2e8f0'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                        {isChecked ? '☑ ' : '☐ '} {cat.title}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        {cat.activeDocs}
                      </div>
                    </div>
                    <Tag color="cyan" style={{ fontWeight: 700, margin: 0, fontSize: 11 }}>
                      1 lượt / 1 trang kết quả
                    </Tag>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </Modal>
    </div>
  );
};

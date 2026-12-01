import React, { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContextStore } from '../../store/useContextStore';
import { useWalletStore } from '../../store/useWalletStore';
import { useOrgStore } from '../../store/useOrgStore';
import { useTaskStore } from '../../store/useTaskStore';
import { EtaxPaymentGuideModal } from '../../components/tax/EtaxPaymentGuideModal';
import { useCitLedgerState } from './audit/useCitLedgerState';
import { CitLedgerSection } from './audit/CitLedgerSection';
import { CitLedgerModals } from './audit/CitLedgerModals';

// Re-export constants & types for backwards compatibility
export {
  STATUTORY_PENALTY_RISKS,
  STANDARD_21_CONTEXT_FACTS,
  DEFAULT_REVENUE_ROWS,
  DEFAULT_EXPENSE_ROWS,
  type PeriodFinancialData,
  type PeriodStore,
} from './audit/audit.constants';

export const ContextAuditPage: React.FC = () => {
  const navigate = useNavigate();

  const { facts, fetchFacts, isLoading, createFact, updateFact } = useContextStore();
  const { fetchWallet } = useWalletStore();
  const { activeOrg } = useOrgStore();
  const { fetchTasks, fetchNotifications } = useTaskStore();

  const handleResetOnOrgChange = useCallback(() => {
    if (activeOrg?.id) {
      fetchFacts();
    }
  }, [activeOrg?.id, fetchFacts]);

  // Hook quản lý toàn bộ Sổ thu chi & Dự toán Thuế TNDN (Mục B4)
  const cit = useCitLedgerState({
    activeOrg,
    facts,
    isLoadingFacts: isLoading,
    createFact,
    updateFact,
    fetchTasks,
    fetchNotifications,
    onNavigateTasks: () => navigate('/tasks'),
    onResetParentOnOrgChange: handleResetOnOrgChange,
  });

  useEffect(() => {
    fetchWallet();
    fetchFacts();
  }, [fetchFacts, fetchWallet]);

  const handleOpenTaxChecklistModal = () => {
    cit.setSelectedChecklistQuarter(cit.taxQuarter === 'ALL' ? 1 : cit.taxQuarter);
    cit.setSelectedChecklistYear(cit.taxYear);
    cit.setIsChecklistModalOpen(true);
  };

  return (
    <div className="w-full space-y-6 pb-24">
      <CitLedgerSection
        taxQuarter={cit.taxQuarter}
        taxYear={cit.taxYear}
        dynamicYearOptions={cit.dynamicYearOptions}
        citTierResult={cit.citTierResult}
        citSummary={cit.citSummary}
        citCalcResult={cit.citCalcResult}
        financialTab={cit.financialTab}
        isExcelUploading={cit.isExcelUploading}
        revenuesData={cit.revenuesData}
        revenuesTotal={cit.revenuesTotal}
        revenuePage={cit.revenuePage}
        revenueLimit={cit.revenueLimit}
        revenueSearch={cit.revenueSearch}
        isRevenueLoading={cit.isRevenueLoading}
        expensesData={cit.expensesData}
        expensesTotal={cit.expensesTotal}
        expensePage={cit.expensePage}
        expenseLimit={cit.expenseLimit}
        expenseSearch={cit.expenseSearch}
        expenseFilterB4={cit.expenseFilterB4}
        isExpenseLoading={cit.isExpenseLoading}
        onQuarterChange={cit.handleQuarterChange}
        onYearChange={cit.handleYearChange}
        onChangeFinancialTab={cit.setFinancialTab}
        onOpenChecklistModal={handleOpenTaxChecklistModal}
        onOpenEtaxModal={() => cit.setShowEtaxModal(true)}
        onRevenueSearchChange={cit.setRevenueSearch}
        onRevenueSearchSubmit={() => {
          cit.setRevenuePage(1);
          cit.fetchRevenues();
        }}
        onRevenuePageChange={(page, pageSize) => {
          cit.setRevenuePage(page);
          cit.setRevenueLimit(pageSize);
        }}
        onOpenAddRevenue={cit.handleOpenAddRevenue}
        onOpenEditRevenue={cit.handleOpenEditRevenue}
        onDeleteRevenue={cit.handleDeleteRevenue}
        onUploadRevenueExcel={cit.handleUploadRevenueExcel}
        onExpenseSearchChange={cit.setExpenseSearch}
        onExpenseSearchSubmit={() => {
          cit.setExpensePage(1);
          cit.fetchExpenses();
        }}
        onExpenseFilterB4Change={(filter) => {
          cit.setExpenseFilterB4(filter);
          cit.setExpensePage(1);
        }}
        onExpensePageChange={(page, pageSize) => {
          cit.setExpensePage(page);
          cit.setExpenseLimit(pageSize);
        }}
        onOpenAddExpense={cit.handleOpenAddExpense}
        onOpenEditExpense={cit.handleOpenEditExpense}
        onDeleteExpense={cit.handleDeleteExpense}
        onUploadExpenseExcel={cit.handleUploadExpenseExcel}
      />

      {/* CÁC MODAL SỔ THU CHI & CHECKLIST */}
      <CitLedgerModals
        taxQuarter={cit.taxQuarter}
        taxYear={cit.taxYear}
        citSummary={cit.citSummary}
        dynamicYearOptions={cit.dynamicYearOptions}
        isImportConfirmModalOpen={cit.isImportConfirmModalOpen}
        pendingImportData={cit.pendingImportData}
        duplicateRows={cit.duplicateRows}
        onCloseImportConfirm={() => {
          cit.setIsImportConfirmModalOpen(false);
          cit.setPendingImportData(null);
          cit.setDuplicateRows(null);
        }}
        onConfirmOverwrite={cit.handleConfirmOverwrite}
        onConfirmAppend={cit.handleConfirmAppend}
        revenueForm={cit.revenueForm}
        isRevenueModalOpen={cit.isRevenueModalOpen}
        editingRevenueId={cit.editingRevenueId}
        onCloseRevenueModal={() => cit.setIsRevenueModalOpen(false)}
        onSaveRevenue={cit.handleSaveRevenue}
        expenseForm={cit.expenseForm}
        isExpenseModalOpen={cit.isExpenseModalOpen}
        editingExpenseId={cit.editingExpenseId}
        onCloseExpenseModal={() => cit.setIsExpenseModalOpen(false)}
        onSaveExpense={cit.handleSaveExpense}
        isChecklistModalOpen={cit.isChecklistModalOpen}
        selectedChecklistQuarter={cit.selectedChecklistQuarter}
        selectedChecklistYear={cit.selectedChecklistYear}
        isCreatingChecklist={cit.isCreatingChecklist}
        onChangeChecklistQuarter={cit.setSelectedChecklistQuarter}
        onChangeChecklistYear={cit.setSelectedChecklistYear}
        onCloseChecklistModal={() => cit.setIsChecklistModalOpen(false)}
        onConfirmCreateChecklist={cit.handleConfirmCreateChecklist}
      />

      {/* MODAL HƯỚNG DẪN NỘP THUẾ ETAX */}
      <EtaxPaymentGuideModal
        visible={cit.showEtaxModal}
        onClose={() => cit.setShowEtaxModal(false)}
        taxCode={cit.orgTaxCode}
        companyName={cit.orgName}
        prepaymentAmount={
          cit.citSummary.statutoryPrepayment80 || cit.citCalcResult?.statutoryPrepayment80 || 0
        }
        totalAnnualEstimatedTax={
          cit.citSummary.estimatedTaxAmount || cit.citCalcResult?.estimatedTaxAmount || 0
        }
        paidQuarter1To3={
          cit.taxQuarter === 4
            ? cit.citSummary.statutoryPrepayment80 > 0
              ? Math.round(cit.citSummary.statutoryPrepayment80 * 0.5)
              : undefined
            : undefined
        }
        cqtName={cit.orgCity}
        quarter={cit.taxQuarter}
        year={cit.taxYear}
        onUploadEvidence={() => navigate('/evidence')}
      />
    </div>
  );
};

export default ContextAuditPage;

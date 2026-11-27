import React from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  CashierActivityPage,
  CashierReceiptPage,
  CashierReportPage,
  CashierScanPage,
  CashierSellPage,
  CashierStudentsPage,
} from './CashierPages';

const ReceiptRoute: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  if (!id) return <Navigate to="/cashier/activity" replace />;
  return <CashierReceiptPage saleId={id} />;
};

const CashierRoutes: React.FC = () => (
  <Routes>
    <Route element={<DashboardLayout role="cashier" />}>
      <Route index element={<CashierSellPage />} />
      <Route path="students" element={<CashierStudentsPage />} />
      <Route path="scan" element={<CashierScanPage />} />
      <Route path="activity" element={<CashierActivityPage />} />
      <Route path="report" element={<CashierReportPage />} />
      <Route path="receipt/:id" element={<ReceiptRoute />} />
      <Route path="*" element={<Navigate to="/cashier" replace />} />
    </Route>
  </Routes>
);

export default CashierRoutes;

import React from 'react';
import { Route, Routes } from 'react-router';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { NotificationsPage } from '../shared/NotificationsPage';
import { NotFoundPage } from '../public/InfoPages';
import { AccountSettingsPage, StudentProfilePage, SupportPage } from './StudentAccount';
import { StudentHistoryHub, StudentTransactionsPage } from './StudentHistoryHub';
import { BookingHistoryPage, MyBookingsPage, PastSeminarsPage, StudentOverview, UpcomingSeminarsPage } from './StudentPages';
import { StudentReceiptDetailPage, StudentTuitionPage } from './StudentTuitionPage';
import { MyTicketsPage, SavedSeminarsPage, TicketDetailPage } from './StudentTickets';
import { StudentCoursePage, StudentLmsPage, StudentQuizPage } from './StudentLmsPage';
import { CalendarPage } from '../shared/CalendarPage';

const StudentRoutes: React.FC = () => (
  <Routes>
    <Route element={<DashboardLayout role="student" />}>
      <Route index element={<StudentOverview />} />
      <Route path="calendar" element={<CalendarPage />} />
      <Route path="bookings" element={<MyBookingsPage />} />
      <Route path="upcoming" element={<UpcomingSeminarsPage />} />
      <Route path="past" element={<PastSeminarsPage />} />
      <Route path="history" element={<StudentHistoryHub />} />
      <Route path="orders" element={<BookingHistoryPage />} />
      <Route path="transactions" element={<StudentTransactionsPage />} />
      <Route path="tickets" element={<MyTicketsPage />} />
      <Route path="tickets/:ticketId" element={<TicketDetailPage />} />
      <Route path="class-fees" element={<StudentTuitionPage />} />
      <Route path="payments" element={<StudentTuitionPage />} />
      <Route path="payments/receipts/:receiptId" element={<StudentReceiptDetailPage />} />
      <Route path="learning" element={<StudentLmsPage />} />
      <Route path="learning/:batchId" element={<StudentCoursePage />} />
      <Route path="learning/:batchId/quiz/:quizId" element={<StudentQuizPage />} />
      <Route path="saved" element={<SavedSeminarsPage />} />
      <Route path="notifications" element={<NotificationsPage role="student" />} />
      <Route path="profile" element={<StudentProfilePage />} />
      <Route path="settings" element={<AccountSettingsPage role="student" />} />
      <Route path="support" element={<SupportPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
);

export default StudentRoutes;

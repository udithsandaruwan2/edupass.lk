import React from 'react';
import {
  BadgeDollarSign,
  BarChart3,
  CreditCard,
  FileText,
  FolderTree,
  Image,
  Megaphone,
  PieChart,
  RotateCcw,
  User,
} from 'lucide-react';
import { SettingsHub, type SettingsLink } from '../../components/SettingsHub';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import { PlatformSettingsPage } from './AdminContent';

const ADMIN_ACCOUNT_LINKS: SettingsLink[] = [
  { to: '/admin/profile', title: 'Admin profile', description: 'Your name and console access', icon: User },
  { to: '/admin/plans', title: 'Subscription plans', description: 'Institute plan catalogue', icon: BadgeDollarSign },
];

const ADMIN_MONEY_LINKS: SettingsLink[] = [
  { to: '/admin/payments', title: 'Payment records', description: 'Bank slips and payment status', icon: CreditCard },
  { to: '/admin/refunds', title: 'Refund requests', description: 'Review and process refunds', icon: RotateCcw },
  { to: '/admin/revenue', title: 'Revenue overview', description: 'Platform fee and sales totals', icon: PieChart },
  { to: '/admin/reports', title: 'Reports & analytics', description: 'Exportable platform reports', icon: BarChart3 },
];

const ADMIN_CONTENT_LINKS: SettingsLink[] = [
  { to: '/admin/categories', title: 'Categories', description: 'Catalogue tags for seminars', icon: FolderTree },
  { to: '/admin/content', title: 'Content & FAQ', description: 'Public help articles', icon: FileText },
  { to: '/admin/banners', title: 'Homepage banners', description: 'Marketing slides on the home page', icon: Image },
  { to: '/admin/notifications', title: 'Notifications', description: 'Broadcast messages to users', icon: Megaphone },
];

/** Settings landing: secondary tools + platform fee form. */
export const AdminSettingsHubPage: React.FC = () => {
  useDocumentTitle('Settings');
  return (
    <>
      <PageHeader
        title="Settings"
        description="Platform configuration and secondary tools. Approvals and daily queues stay on Overview."
      />
      <SettingsHub links={ADMIN_ACCOUNT_LINKS} title="Account & plans" />
      <SettingsHub links={ADMIN_MONEY_LINKS} title="Money" description="Payments, refunds, and platform revenue." />
      <SettingsHub links={ADMIN_CONTENT_LINKS} title="Content" description="Public site copy, banners, and broadcasts." />
      <PlatformSettingsPage embed />
    </>
  );
};
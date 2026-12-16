import * as React from 'react';
import { createBrowserRouter } from 'react-router-dom';

const AdminLayout = React.lazy(() => import('./components/admin/AdminLayout'));
const AdminLogin = React.lazy(() => import('./pages/admin/AdminLogin'));
const AdminLogout = React.lazy(() => import('./pages/admin/AdminLogout'));
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminTransactions = React.lazy(() => import('./pages/admin/AdminTransactions'));
const AdminCustomers = React.lazy(() => import('./pages/admin/AdminCustomers'));
const AdminAnalytics = React.lazy(() => import('./pages/admin/AdminAnalytics'));
const AdminReceipts = React.lazy(() => import('./pages/admin/AdminReceipts'));
const AdminSettings = React.lazy(() => import('./pages/admin/AdminSettings'));
const AdminProfile = React.lazy(() => import('./pages/admin/AdminProfile'));

export const router = createBrowserRouter([
  { path: '/admin/login', element: <AdminLogin /> },
  { path: '/admin/logout', element: <AdminLogout /> },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: 'dashboard', element: <AdminDashboard /> },
      { path: 'transactions', element: <AdminTransactions /> },
      { path: 'customers', element: <AdminCustomers /> },
      { path: 'analytics', element: <AdminAnalytics /> },
      { path: 'receipts', element: <AdminReceipts /> },
      { path: 'settings', element: <AdminSettings /> },
      { path: 'profile', element: <AdminProfile /> },
    ],
  },
  { path: '*', element: <AdminDashboard /> },
]);

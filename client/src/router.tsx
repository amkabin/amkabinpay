import * as React from 'react';
import { createBrowserRouter } from 'react-router-dom';

// Customer pages (lazy-loaded to keep initial bundle small).
const Home = React.lazy(() => import('./pages/customer/Home'));
const PaymentDetails = React.lazy(() => import('./pages/customer/PaymentDetails'));
const PaymentProcessing = React.lazy(() => import('./pages/customer/PaymentProcessing'));
const PaymentSuccess = React.lazy(() => import('./pages/customer/PaymentSuccess'));
const PaymentFailed = React.lazy(() => import('./pages/customer/PaymentFailed'));

// Admin pages.
const AdminLayout = React.lazy(() => import('./components/adminLayout'));
const AdminLogin = React.lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminTransactions = React.lazy(() => import('./pages/admin/AdminTransactions'));
const AdminCustomers = React.lazy(() => import('./pages/admin/AdminCustomers'));
const AdminReceipts = React.lazy(() => import('./pages/admin/AdminReceipts'));
const AdminSettings = React.lazy(() => import('./pages/admin/AdminSettings'));
const AdminProfile = React.lazy(() => import('./pages/admin/AdminProfile'));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Home />,
  },
  { path: '/payment-details', element: <PaymentDetails /> },
  {
    path: '/payment-processing/:transactionId',
    element: <PaymentProcessing />,
  },
  {
    path: '/payment-success/:transactionId',
    element: <PaymentSuccess />,
  },
  {
    path: '/payment-failed/:transactionId',
    element: <PaymentFailed />,
  },
  { path: '/admin/login', element: <AdminLogin /> },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: 'dashboard', element: <AdminDashboard /> },
      { path: 'transactions', element: <AdminTransactions /> },
      { path: 'customers', element: <AdminCustomers /> },
      { path: 'receipts', element: <AdminReceipts /> },
      { path: 'settings', element: <AdminSettings /> },
      { path: 'profile', element: <AdminProfile /> },
    ],
  },
  { path: '*', element: <Home /> },
]);


import * as React from 'react';
import { createBrowserRouter } from 'react-router-dom';

// Customer pages (lazy-loaded to keep initial bundle small).
const Home = React.lazy(() => import('./pages/customer/Home'));
const PaymentDetails = React.lazy(() => import('./pages/customer/PaymentDetails'));
const PaymentProcessing = React.lazy(() => import('./pages/customer/PaymentProcessing'));
const PaymentSuccess = React.lazy(() => import('./pages/customer/PaymentSuccess'));
const PaymentFailed = React.lazy(() => import('./pages/customer/PaymentFailed'));

export const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/payment', element: <PaymentDetails /> },
  { path: '/payment/status/:transactionId', element: <PaymentProcessing /> },
  { path: '/payment/success/:transactionId', element: <PaymentSuccess /> },
  { path: '/payment/failed/:transactionId', element: <PaymentFailed /> },
  { path: '*', element: <Home /> },
]);

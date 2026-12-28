import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import MainLayout from '@/components/templates/MainLayout';
import { GeneratorPage, PricingPage, Songs } from '@/pages';
import HomePage from '@/pages/home';
import { LoginPage, RegisterPage, VerifyPage, GoogleAuthCallback } from '@/pages/auth';
import { PaymentPage, PaymentSuccessPage } from '@/pages/payment';
import SongDetail from '@/pages/songpage';
import { useAuthStore } from '@/store/useAuthStore';

function StudioAccess() {
  const { pathname, search } = useLocation();
  const user = useAuthStore(state => state.user);
  if (!user) return <Navigate replace to={'/auth/login?next=' + encodeURIComponent(pathname + search)} />;
  return <Outlet />;
}

function PublicAccess() {
  const user = useAuthStore(state => state.user);
  return user ? <Navigate replace to="/generator" /> : <Outlet />;
}

const router = createBrowserRouter([
  {
    path: '/', element: <MainLayout />, children: [
      { index: true, element: <HomePage /> },
      { path: 'pricing', element: <PricingPage /> },
      { element: <StudioAccess />, children: [
        { path: 'generator', element: <GeneratorPage /> },
        { path: 'libreria', element: <Songs /> },
        { path: 'songpage/:id', element: <SongDetail /> },
        { path: 'payment', element: <PaymentPage /> },
        { path: 'payment/success', element: <PaymentSuccessPage /> }
      ] },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  },
  { path: '/auth', element: <PublicAccess />, children: [
    { index: true, element: <Navigate replace to="login" /> },
    { path: 'login', element: <LoginPage /> },
    { path: 'register', element: <RegisterPage /> },
    { path: 'verify', element: <VerifyPage /> },
    { path: 'google/callback', element: <GoogleAuthCallback /> }
  ] }
]);

export const AppRouter = () => <RouterProvider router={router} />;

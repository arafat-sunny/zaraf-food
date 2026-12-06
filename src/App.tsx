import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { ToastViewport } from './components/ToastViewport';
import { StoreProvider } from './context/StoreContext';
import { CartPage } from './pages/CartPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CustomerAccountPage } from './pages/CustomerAccountPage';
import { CmsContentPage } from './pages/EditorialPages';
import { HomePage } from './pages/HomePage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const StorefrontRoutes: React.FC = () => (
  <Layout>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/shop" element={<ShopPage />} />
      <Route path="/categories" element={<CategoriesPage />} />
      <Route path="/product/:slug" element={<ProductDetailPage />} />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
      <Route path="/track-order" element={<TrackOrderPage />} />
      <Route path="/account" element={<CustomerAccountPage />} />
      <Route path="/about" element={<CmsContentPage forcedSlug="about" />} />
      <Route path="/quality" element={<CmsContentPage forcedSlug="quality" />} />
      <Route path="/contact" element={<CmsContentPage forcedSlug="contact" />} />
      <Route path="/faq" element={<CmsContentPage forcedSlug="faq" />} />
      <Route path="/policy/:type" element={<CmsContentPage />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  </Layout>
);

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/:section" element={<AdminDashboard />} />
            <Route path="/*" element={<StorefrontRoutes />} />
          </Routes>
          <ToastViewport />
        </BrowserRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}

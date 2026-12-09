import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Suspense, lazy, useEffect, useState } from 'react';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/LoginPage';
import PrivateRoute from './components/PrivateRoute';
import ErrorBoundary from './components/ErrorBoundary';
import { Toaster } from 'react-hot-toast';
import './App.css';

// Lazy-load route pages so heavy charts, maps, editors, and exporters stay out of the initial bundle
const NewDashboard = lazy(() => import('./pages/NewDashboard/NewDashboard'));
const OrderPage = lazy(() => import('./pages/OrderPage'));
const OrderDetailsPage = lazy(() => import('./components/molecules/OrderDetailsPage'));
const LeadsPage = lazy(() => import('./pages/LeadsPage'));
const ProductList = lazy(() => import('./components/molecules/ProductList'));
const ProductFormModal = lazy(() => import('./components/AddProducts/ProductFormModal'));
const EditProduct = lazy(() => import('./components/AddProducts/EditProduct'));
const TopSellersList = lazy(() => import('./pages/TopSellers'));
const PushNotificationManager = lazy(() => import('./pages/PushNotificationManager'));
const PaymentDashboard = lazy(() => import('./components/molecules/PaymentDashboard'));
const ProfilePage = lazy(() => import('./pages/profilepage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PageCms = lazy(() => import('./pages/PageCms/PageCms'));
const CategoryPage = lazy(() => import('./pages/Categorypage'));
const CategoryForm = lazy(() => import('./pages/CategoryForm'));
const DistributionMapPage = lazy(() => import('./pages/DistributionMapPage'));
const Blog = lazy(() => import('./pages/BlogPage/Blog'));
const BlogView = lazy(() => import('./pages/BlogPage/BlogView'));
const BlogEditor = lazy(() => import('./pages/BlogPage/BlogEditor'));
const ForgotPassword = lazy(() => import('./components/ForgotPassword'));
const ComingSoonPage = lazy(() => import('./pages/ComingSoonPage'));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
    </div>
  );
}

export default function App() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [blogs, setBlogs] = useState([]);
  useEffect(() => {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      window.deferredPWA = e; // store globally for other components
    });

    window.addEventListener("appinstalled", () => {
      window.deferredPWA = null;
    });
  }, []);

  return (
    <ErrorBoundary>
      <Router>
        <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Protected Routes */}
          <Route element={<PrivateRoute />}>
            <Route path="/" element={<DashboardLayout />}>
              <Route index element={<NewDashboard />} />
              <Route path="/orders" element={<OrderPage />} />
              <Route path="/orders/:orderId" element={<OrderDetailsPage />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/products" element={<ProductList />} />
              <Route path="/Addproducts" element={<ProductFormModal />} />
              <Route path="/editproduct/:productId" element={<EditProduct />} />
              <Route path="/topsellers" element={<TopSellersList />} />
              <Route path="/marketing" element={<PushNotificationManager />} />
              <Route path="/payments" element={<PaymentDashboard />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/cms/pages" element={<PageCms />} />
              <Route path="/categories" element={<CategoryPage />} />
              <Route path="/distribution-map" element={<DistributionMapPage />} />
              <Route path="/categories/form" element={<CategoryForm />} />
              <Route path="/categories/form/:id" element={<CategoryForm />} />
              <Route path="/Blogs" element={<Blog />} />
              <Route path="/Blogs/blog-view/:id" element={<BlogView />} />
              <Route
                path="/Blogs/update"
                element={<BlogEditor setBlogs={setBlogs} />}
              />

              <Route
                path="/Blogs/update/:id"
                element={<BlogEditor setBlogs={setBlogs} />}
              />
              <Route path="*" element={<ComingSoonPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
      <Toaster position="bottom-center" />
      </Router>
    </ErrorBoundary>
  );
}

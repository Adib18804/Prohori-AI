import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';

import './App.css';

// Pages
import ProtectedChat from '@/pages/ProtectedChat';
import Dashboard from '@/pages/Dashboard';
import IncidentViewer from '@/pages/IncidentViewer';
import AttackMemory from '@/pages/AttackMemory';
import AuditReport from '@/pages/AuditReport';
import Settings from '@/pages/Settings';
import Profile from '@/pages/Profile';
import DebateTranscriptPage from '@/pages/DebateTranscript';
import Login from '@/pages/Login';
import ResetPassword from '@/pages/ResetPassword';
import Chat from '@/pages/Chat';
import Pricing from '@/pages/Pricing';
import Billing from '@/pages/Billing';
import ProductCenter from '@/pages/ProductCenter';
import HelpCenter from '@/pages/HelpCenter';
import GettingStarted from '@/pages/GettingStarted';
import CompanyWorkspace from '@/pages/CompanyWorkspace';
import LandingOrDashboard from '@/pages/LandingOrDashboard';
import Developers from '@/pages/Developers';
import ApiDocsPage from '@/pages/ApiDocsPage';
import PrivacyPolicy from '@/pages/legal/PrivacyPolicy';
import TermsOfService from '@/pages/legal/TermsOfService';
import SecurityOverview from '@/pages/legal/SecurityOverview';

// Admin Layout & Components
import AdminGuard from '@/components/admin/AdminGuard';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminHome from '@/pages/admin/AdminHome';
import UsersTab from '@/pages/admin/UsersTab';
import RevenueTab from '@/pages/admin/RevenueTab';
import RequestsTab from '@/pages/admin/RequestsTab';
import AttacksTab from '@/pages/admin/AttacksTab';
import SystemTab from '@/pages/admin/SystemTab';
import SettingsTab from '@/pages/admin/SettingsTab';
import DocsAdmin from '@/pages/admin/DocsAdmin';
import SupportAdmin from '@/pages/admin/SupportAdmin';
import ApiKeysTab from '@/pages/admin/ApiKeysTab';
import OrganizationsTab from '@/pages/admin/OrganizationsTab';

// Layout
import Layout from '@/layouts/Layout';

// Auth context
import { AuthProvider } from '@/contexts/AuthContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <div className="min-h-screen bg-background">
            <Routes>
              {/* Public Landing Page */}
              <Route path="/" element={<LandingOrDashboard />} />
              <Route path="/login" element={<Login />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/security" element={<SecurityOverview />} />
              <Route path="/developers" element={<Developers />} />
              <Route path="/api-docs" element={<ApiDocsPage />} />
              <Route path="/pricing" element={<Pricing />} />

              {/* Dedicated Super Admin Control Room */}
              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <AdminLayout />
                  </AdminGuard>
                }
              >
                <Route index element={<AdminHome />} />
                <Route path="organizations" element={<OrganizationsTab />} />
                <Route path="users" element={<UsersTab />} />
                <Route
                  path="revenue"
                  element={
                    <AdminGuard requireSuperAdmin={true}>
                      <RevenueTab />
                    </AdminGuard>
                  }
                />
                <Route path="requests" element={<RequestsTab />} />
                <Route path="attacks" element={<AttacksTab />} />
                <Route path="system" element={<SystemTab />} />
                <Route path="api-keys" element={<ApiKeysTab />} />
                <Route path="support" element={<SupportAdmin />} />
                <Route path="docs" element={<DocsAdmin />} />
                <Route
                  path="settings"
                  element={
                    <AdminGuard requireSuperAdmin={true}>
                      <SettingsTab />
                    </AdminGuard>
                  }
                />
              </Route>

              {/* User Application Routes - All require authentication via Layout */}
              <Route element={<Layout />}>
                <Route path="chat" element={<Chat />} />
                <Route path="profile" element={<Profile />} />
                <Route path="protected-chat" element={<ProtectedChat />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="billing" element={<Billing />} />
                <Route path="notifications" element={<ProductCenter />} />
                <Route path="support" element={<ProductCenter />} />
                <Route path="help" element={<HelpCenter />} />
                <Route path="getting-started" element={<GettingStarted />} />
                <Route path="company-workspace" element={<CompanyWorkspace />} />
                <Route path="incidents" element={<IncidentViewer />} />
                <Route path="incidents/:id" element={<IncidentViewer />} />
                <Route path="debates/:id" element={<DebateTranscriptPage />} />
                <Route path="memory" element={<AttackMemory />} />
                <Route path="audit" element={<AuditReport />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Routes>
            <Toaster />
          </div>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;

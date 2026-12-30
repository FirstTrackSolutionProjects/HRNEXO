import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/SkeletonLoader';
import { ROLE_HOME } from '@/constants/features';
import { useAuth } from '@/context/AuthContext';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AdminAnalyticsPage } from '@/pages/admin/AdminAnalyticsPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { AdminTeamPage } from '@/pages/admin/AdminTeamPage';
import { EmployeeHomePage } from '@/pages/employee/EmployeeHomePage';
import { EmployeeInterviewsPage } from '@/pages/employee/EmployeeInterviewsPage';
import { EmployeeMeetingsPage } from '@/pages/employee/EmployeeMeetingsPage';
import { EmployeeOnboardingPage } from '@/pages/employee/EmployeeOnboardingPage';
import { EmployeeProfilePage } from '@/pages/employee/EmployeeProfilePage';
import { EmployeeRequestsPage } from '@/pages/employee/EmployeeRequestsPage';
import { EmployeeSquadsPage } from '@/pages/employee/EmployeeSquadsPage';
import { EmployeeTeamPage } from '@/pages/employee/EmployeeTeamPage';
import { ManagerRequisitionsPage } from '@/pages/employee/ManagerRequisitionsPage';
import { EmployeesPage } from '@/pages/hr/employees/EmployeesPage';
import { OperationsPage } from '@/pages/hr/operations/OperationsPage';
import { OrgStructurePage } from '@/pages/hr/org/OrgStructurePage';
import { HrPartnersPage } from '@/pages/hr/partners/HrPartnersPage';
import { PayrollPage } from '@/pages/hr/payroll/PayrollPage';
import { RecruitmentPage } from '@/pages/hr/recruitment/RecruitmentPage';
import { PartnerPortalPage } from '@/pages/portal/PartnerPortalPage';
import { AcceptInvitePage } from '@/pages/public/AcceptInvitePage';
import { CareersPage } from '@/pages/public/CareersPage';
import { JobApplyPortalPage } from '@/pages/public/JobApplyPortalPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { OfferResponsePage } from '@/pages/public/OfferResponsePage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { BillingInvoicesPage } from '@/pages/superadmin/BillingInvoicesPage';
import { PlansMatrixPage } from '@/pages/superadmin/PlansMatrixPage';
import { SuperadminOverviewPage } from '@/pages/superadmin/SuperadminOverviewPage';
import { SystemLogsPage } from '@/pages/superadmin/SystemLogsPage';
import { ProtectedRoute } from './ProtectedRoute';

function PublicOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (isAuthenticated && role) return <Navigate to={ROLE_HOME[role]} replace />;
  return <>{children}</>;
}

function RootRedirect() {
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (!isAuthenticated || !role) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[role]} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/reset-password" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
      <Route path="/accept-invite" element={<PublicOnly><AcceptInvitePage /></PublicOnly>} />
      <Route path="/apply/:token" element={<JobApplyPortalPage />} />
      <Route path="/offer-response/:token" element={<OfferResponsePage />} />
      <Route path="/careers/:companySlug" element={<CareersPage />} />
      <Route path="/careers/:companySlug/:jobId" element={<CareersPage />} />

      <Route path="/" element={<RootRedirect />} />

      {/* SUPER_ADMIN routes */}
      <Route path="/superadmin" element={<ProtectedRoute allow={['SUPER_ADMIN']}><DashboardLayout><SuperadminOverviewPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/superadmin/plans" element={<ProtectedRoute allow={['SUPER_ADMIN']}><DashboardLayout><PlansMatrixPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/superadmin/billing" element={<ProtectedRoute allow={['SUPER_ADMIN']}><DashboardLayout><BillingInvoicesPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/superadmin/logs" element={<ProtectedRoute allow={['SUPER_ADMIN']}><DashboardLayout><SystemLogsPage /></DashboardLayout></ProtectedRoute>} />

      {/* COMPANY_ADMIN routes */}
      <Route path="/admin" element={<ProtectedRoute allow={['COMPANY_ADMIN']}><DashboardLayout><AdminDashboardPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/analytics" element={<ProtectedRoute allow={['COMPANY_ADMIN']}><DashboardLayout><AdminAnalyticsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/team" element={<ProtectedRoute allow={['COMPANY_ADMIN']}><DashboardLayout><AdminTeamPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute allow={['COMPANY_ADMIN']}><DashboardLayout><AdminSettingsPage /></DashboardLayout></ProtectedRoute>} />

      {/* HR & COMPANY_ADMIN workspace routes */}
      <Route path="/hr" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><Navigate to="/hr/employees" replace /></ProtectedRoute>} />
      <Route path="/hr/employees" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><DashboardLayout><EmployeesPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/hr/org" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><DashboardLayout><OrgStructurePage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/hr/recruitment" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><DashboardLayout><RecruitmentPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/hr/partners" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><DashboardLayout><HrPartnersPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/hr/payroll" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><DashboardLayout><PayrollPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/hr/operations" element={<ProtectedRoute allow={['HR', 'COMPANY_ADMIN']}><DashboardLayout><OperationsPage /></DashboardLayout></ProtectedRoute>} />

      {/* Shared Collaboration routes (Admin, HR, Employee) */}
      <Route path="/squads" element={<ProtectedRoute allow={['COMPANY_ADMIN', 'HR', 'EMPLOYEE']}><DashboardLayout><EmployeeSquadsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/meetings" element={<ProtectedRoute allow={['COMPANY_ADMIN', 'HR', 'EMPLOYEE']}><DashboardLayout><EmployeeMeetingsPage /></DashboardLayout></ProtectedRoute>} />

      {/* EMPLOYEE Self-Service routes */}
      <Route path="/employee" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeHomePage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/onboarding" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeOnboardingPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/requests" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeRequestsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/profile" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeProfilePage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/squads" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeSquadsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/meetings" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeMeetingsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/interviews" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeInterviewsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/requisitions" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><ManagerRequisitionsPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/employee/team" element={<ProtectedRoute allow={['EMPLOYEE']}><DashboardLayout><EmployeeTeamPage /></DashboardLayout></ProtectedRoute>} />

      {/* Siloed PARTNER Portal routes */}
      <Route path="/portal" element={<ProtectedRoute allow={['PARTNER']}><DashboardLayout><PartnerPortalPage /></DashboardLayout></ProtectedRoute>} />
      <Route path="/partner" element={<ProtectedRoute allow={['PARTNER']}><Navigate to="/portal" replace /></ProtectedRoute>} />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

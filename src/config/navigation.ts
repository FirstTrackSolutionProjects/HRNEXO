import {
  Activity,
  Banknote,
  Briefcase,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Laptop,
  LayoutDashboard,
  Layers,
  Receipt,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react';
import type { FeatureCode, PartnerType, Role } from '@/types';

export interface NavItemDef {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  roles: Role[];
  featureCode?: FeatureCode;
  partnerTypes?: PartnerType[];
  requiresManager?: boolean;
}

export interface NavSectionDef {
  id: string;
  title: string;
  roles: Role[];
  items: NavItemDef[];
}

export const NAV_SECTIONS: NavSectionDef[] = [
  /* ----------------------------- SUPER_ADMIN ----------------------------- */
  {
    id: 'sa-platform',
    title: 'Platform',
    roles: ['SUPER_ADMIN'],
    items: [
      { id: 'sa-overview', label: 'Overview & Tenants', to: '/superadmin', icon: LayoutDashboard, roles: ['SUPER_ADMIN'] },
      { id: 'sa-billing', label: 'Billing & Invoices', to: '/superadmin/billing', icon: CreditCard, roles: ['SUPER_ADMIN'] },
    ],
  },
  {
    id: 'sa-config',
    title: 'Governance & Logs',
    roles: ['SUPER_ADMIN'],
    items: [
      { id: 'sa-plans', label: 'Plans & Feature Matrix', to: '/superadmin/plans', icon: Layers, roles: ['SUPER_ADMIN'] },
      { id: 'sa-logs', label: 'Audit & Email Logs', to: '/superadmin/logs', icon: ShieldCheck, roles: ['SUPER_ADMIN'] },
    ],
  },

  /* ---------------------------- COMPANY_ADMIN ---------------------------- */
  {
    id: 'ca-overview',
    title: 'Executive',
    roles: ['COMPANY_ADMIN'],
    items: [
      { id: 'ca-dashboard', label: 'Executive Dashboard', to: '/admin', icon: LayoutDashboard, roles: ['COMPANY_ADMIN'] },
      { id: 'ca-analytics', label: 'Hiring TAT & HR Metrics', to: '/admin/analytics', icon: Activity, roles: ['COMPANY_ADMIN'] },
    ],
  },
  {
    id: 'ca-org',
    title: 'Organization',
    roles: ['COMPANY_ADMIN'],
    items: [
      { id: 'ca-team', label: 'HR Team & Invitations', to: '/admin/team', icon: Users, roles: ['COMPANY_ADMIN'] },
      { id: 'ca-settings', label: 'Settings & Subscription', to: '/admin/settings', icon: Settings, roles: ['COMPANY_ADMIN'] },
    ],
  },
  {
    id: 'ca-hr-view',
    title: 'HR Modules (View / FnF)',
    roles: ['COMPANY_ADMIN'],
    items: [
      { id: 'ca-employees', label: 'Employees & FnF', to: '/hr/employees', icon: UserPlus, roles: ['COMPANY_ADMIN'], featureCode: 'employee_lifecycle' },
      { id: 'ca-recruitment', label: 'Recruitment', to: '/hr/recruitment', icon: Briefcase, roles: ['COMPANY_ADMIN'], featureCode: 'recruitment_tracker' },
      { id: 'ca-partners', label: 'Partners & Compliance', to: '/hr/partners', icon: ShieldCheck, roles: ['COMPANY_ADMIN'], featureCode: 'partner_portal' },
      { id: 'ca-payroll', label: 'Payroll Runs', to: '/hr/payroll', icon: Banknote, roles: ['COMPANY_ADMIN'], featureCode: 'payroll' },
      { id: 'ca-operations', label: 'HR Operations', to: '/hr/operations', icon: CalendarClock, roles: ['COMPANY_ADMIN'], featureCode: 'attendance' },
      { id: 'ca-squads', label: 'Squads & Standups', to: '/squads', icon: FolderKanban, roles: ['COMPANY_ADMIN'], featureCode: 'task_kanban' },
      { id: 'ca-meetings', label: 'Meetings', to: '/meetings', icon: Video, roles: ['COMPANY_ADMIN'], featureCode: 'meeting_scheduler' },
    ],
  },

  /* --------------------------------- HR ---------------------------------- */
  {
    id: 'hr-talent',
    title: 'People & Hiring',
    roles: ['HR'],
    items: [
      { id: 'hr-employees', label: 'Employees & Lifecycle', to: '/hr/employees', icon: Users, roles: ['HR'], featureCode: 'employee_lifecycle' },
      { id: 'hr-org', label: 'Org Structure', to: '/hr/org', icon: UserPlus, roles: ['HR'] },
      { id: 'hr-pipeline', label: 'Recruitment & ATS', to: '/hr/recruitment', icon: Briefcase, roles: ['HR'], featureCode: 'recruitment_tracker' },
      { id: 'hr-partners', label: 'Partners & Compliance', to: '/hr/partners', icon: ShieldCheck, roles: ['HR'], featureCode: 'partner_portal' },
    ],
  },
  {
    id: 'hr-ops',
    title: 'Payroll & Operations',
    roles: ['HR'],
    items: [
      { id: 'hr-payroll', label: 'Payroll Engine', to: '/hr/payroll', icon: Banknote, roles: ['HR'], featureCode: 'payroll' },
      { id: 'hr-attendance', label: 'Attendance & Policies', to: '/hr/operations?tab=attendance', icon: CalendarClock, roles: ['HR'], featureCode: 'attendance' },
      { id: 'hr-leaves', label: 'Leaves & Holidays', to: '/hr/operations?tab=leaves', icon: CalendarDays, roles: ['HR'], featureCode: 'leave_management' },
      { id: 'hr-reimbursements', label: 'Reimbursements', to: '/hr/operations?tab=reimbursements', icon: Receipt, roles: ['HR'], featureCode: 'reimbursements' },
    ],
  },
  {
    id: 'hr-assets-docs',
    title: 'Assets, Letters & Collab',
    roles: ['HR'],
    items: [
      { id: 'hr-assets', label: 'IT Assets', to: '/hr/operations?tab=assets', icon: Laptop, roles: ['HR'], featureCode: 'asset_management' },
      { id: 'hr-documents', label: 'PDF Letters', to: '/hr/operations?tab=documents', icon: FileText, roles: ['HR'], featureCode: 'document_letters' },
      { id: 'hr-squads', label: 'Squads & Standups', to: '/squads', icon: FolderKanban, roles: ['HR'], featureCode: 'task_kanban' },
      { id: 'hr-meetings', label: 'Meetings', to: '/meetings', icon: Video, roles: ['HR'], featureCode: 'meeting_scheduler' },
    ],
  },

  /* ------------------------------ EMPLOYEE ------------------------------- */
  {
    id: 'emp-self',
    title: 'My Workspace',
    roles: ['EMPLOYEE'],
    items: [
      { id: 'emp-home', label: 'Home & Attendance', to: '/employee', icon: LayoutDashboard, roles: ['EMPLOYEE'] },
      { id: 'emp-onboarding', label: 'Onboarding & KYC', to: '/employee/onboarding', icon: FileText, roles: ['EMPLOYEE'] },
      { id: 'emp-requests', label: 'Leaves & Claims', to: '/employee/requests', icon: CalendarDays, roles: ['EMPLOYEE'], featureCode: 'leave_management' },
      { id: 'emp-profile', label: 'Profile, Payslips & Exit', to: '/employee/profile', icon: Banknote, roles: ['EMPLOYEE'] },
    ],
  },
  {
    id: 'emp-collab',
    title: 'Collaboration',
    roles: ['EMPLOYEE'],
    items: [
      { id: 'emp-board', label: 'Teams & Tasks', to: '/employee/squads', icon: FolderKanban, roles: ['EMPLOYEE'], featureCode: 'task_kanban' },
      { id: 'emp-meetings', label: 'Meetings', to: '/employee/meetings', icon: Video, roles: ['EMPLOYEE'], featureCode: 'meeting_scheduler' },
      { id: 'emp-interviews', label: 'Assigned Interviews', to: '/employee/interviews', icon: Briefcase, roles: ['EMPLOYEE'], featureCode: 'recruitment_tracker' },
      { id: 'emp-requisitions', label: 'Hiring Requisitions', to: '/employee/requisitions', icon: UserPlus, roles: ['EMPLOYEE'], requiresManager: true, featureCode: 'recruitment_tracker' },
      { id: 'emp-team', label: 'Team Approvals', to: '/employee/team', icon: CheckSquare, roles: ['EMPLOYEE'], requiresManager: true },
    ],
  },

  /* ------------------------------- PARTNER ------------------------------- */
  {
    id: 'ptr-hiring',
    title: 'Hiring Agency',
    roles: ['PARTNER'],
    items: [
      { id: 'ptr-jobs', label: 'Partner Portal', to: '/portal', icon: Briefcase, roles: ['PARTNER'], featureCode: 'partner_portal', partnerTypes: ['HIRING'] },
    ],
  },
  {
    id: 'ptr-ca',
    title: 'CA Compliance',
    roles: ['PARTNER'],
    items: [
      { id: 'ptr-compliance', label: 'Statutory Summaries', to: '/portal', icon: FileSpreadsheet, roles: ['PARTNER'], featureCode: 'compliance_partner', partnerTypes: ['COMPLIANCE_CA'] },
    ],
  },
];

export function filterNavItemsForUser(
  items: NavItemDef[],
  opts: { role: Role; partnerType: PartnerType | null; isManager: boolean },
): NavItemDef[] {
  return items.filter((item) => {
    if (!item.roles.includes(opts.role)) return false;
    if (item.requiresManager && !opts.isManager) return false;
    if (item.partnerTypes && opts.role === 'PARTNER') {
      if (opts.partnerType && !item.partnerTypes.includes(opts.partnerType)) return false;
    }
    return true;
  });
}

export function getFlatNavItems(opts: {
  role: Role;
  partnerType: PartnerType | null;
  isManager: boolean;
}): NavItemDef[] {
  return NAV_SECTIONS.flatMap((section) =>
    section.roles.includes(opts.role) ? filterNavItemsForUser(section.items, opts) : [],
  );
}

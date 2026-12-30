import type { FeatureCode, PlanCode, Role } from '@/types';

export const ROLES: Record<Role, Role> = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  HR: 'HR',
  EMPLOYEE: 'EMPLOYEE',
  PARTNER: 'PARTNER',
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Superadmin',
  COMPANY_ADMIN: 'Company Admin',
  HR: 'HR Manager',
  EMPLOYEE: 'Employee',
  PARTNER: 'Partner',
};

export const ROLE_HOME: Record<Role, string> = {
  SUPER_ADMIN: '/superadmin',
  COMPANY_ADMIN: '/admin',
  HR: '/hr/employees',
  EMPLOYEE: '/employee',
  PARTNER: '/portal',
};

export const ALL_FEATURES: FeatureCode[] = [
  'employee_lifecycle',
  'attendance',
  'geo_attendance',
  'leave_management',
  'asset_management',
  'document_letters',
  'recruitment_tracker',
  'partner_portal',
  'payroll',
  'reimbursements',
  'task_kanban',
  'meeting_scheduler',
  'audit_tracker',
  'compliance_partner',
];

export const FEATURE_LABELS: Record<FeatureCode, string> = {
  employee_lifecycle: 'Employee Lifecycle',
  attendance: 'Attendance',
  geo_attendance: 'IP / Geo Attendance',
  leave_management: 'Leave Management',
  asset_management: 'Asset Management',
  document_letters: 'PDF Letters & Docs',
  recruitment_tracker: 'Recruitment Tracker',
  partner_portal: 'Partner Portal',
  payroll: 'Payroll & Payslips',
  reimbursements: 'Reimbursements',
  task_kanban: 'Groups & Kanban Tasks',
  meeting_scheduler: 'Meeting Scheduler',
  audit_tracker: 'HR Audit Tracker',
  compliance_partner: 'CA Compliance Portal',
};

/** Default plan -> feature entitlements matching backend migration 0004_subscriptions_and_feature_flags.sql */
export const PLAN_FEATURES: Record<PlanCode, FeatureCode[]> = {
  BASIC: [
    'employee_lifecycle',
    'attendance',
    'leave_management',
    'asset_management',
    'document_letters',
  ],
  PRO: [
    'employee_lifecycle',
    'attendance',
    'leave_management',
    'asset_management',
    'document_letters',
    'geo_attendance',
    'recruitment_tracker',
    'partner_portal',
    'payroll',
    'reimbursements',
    'task_kanban',
    'meeting_scheduler',
    'audit_tracker',
  ],
  ENTERPRISE: ALL_FEATURES,
};

export const PLAN_OPTIONS: Array<{
  code: PlanCode;
  name: string;
  tagline: string;
  highlights: string[];
}> = [
  {
    code: 'BASIC',
    name: 'Basic',
    tagline: 'Core HR essentials for growing teams',
    highlights: ['Employee lifecycle & onboarding', 'Attendance & leave management', 'Asset tracking & PDF letters'],
  },
  {
    code: 'PRO',
    name: 'Pro',
    tagline: 'Full HRMS with payroll & hiring',
    highlights: ['Everything in Basic', 'Payroll, payslips & reimbursements', 'Recruitment tracker, Kanban & meetings'],
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise',
    tagline: 'Scale with CA compliance & full suite',
    highlights: ['Everything in Pro', 'CA / Compliance partner portal', 'Priority limits & custom overrides'],
  },
];

export const DEV_CREDENTIALS = {
  email: 'admin@hrnexo.com',
  password: 'Admin@12345',
} as const;

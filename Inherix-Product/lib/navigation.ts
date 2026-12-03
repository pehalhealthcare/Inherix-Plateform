import {
  Activity,
  Bell,
  BookOpen,
  CheckSquare,
  FolderLock,
  History as HistoryIcon,
  Home,
  LayoutGrid,
  Link2,
  Lock,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Star,
  Upload,
  UserCheck,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  ClipboardCheck,
  Settings,
  FolderOpen,
  FileText,
  Key,
  Crown,
} from "lucide-react";
import type { ComponentType } from "react";
import type { AccountRole } from "@/lib/account";

export type NavigationItem = {
  title: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  requiredPermission?: string;
};

export type NavigationSection = {
  title: string;
  items: NavigationItem[];
};

export function getActiveNavigationHref(pathname: string, items: NavigationItem[]) {
  const normalizedPathname = pathname.replace(/\/+$/, "") || "/";

  const matches = items
    .filter((item) => {
      const normalizedHref = item.href.replace(/\/+$/, "") || "/";
      return normalizedPathname === normalizedHref || normalizedPathname.startsWith(`${normalizedHref}/`);
    })
    .sort((left, right) => right.href.length - left.href.length);

  return matches[0]?.href ?? null;
}

const customerNavigationSections: NavigationSection[] = [
  {
    title: "VAULT SUITE",
    items: [
      { title: "Home", href: "/dashboard", icon: Home },
      { title: "Create Vault Profile", href: "/dashboard/vault", icon: FolderLock },
      { title: "Beneficiaries", href: "/dashboard/family", icon: Users },
      { title: "My Vault", href: "/dashboard/records", icon: FolderOpen },
      { title: "My Digital Assets", href: "/dashboard/tasks", icon: LayoutGrid },
      { title: "Digital Instructions", href: "/dashboard/connections", icon: BookOpen },
      { title: "Emergency Trigger", href: "/dashboard/emergency", icon: ShieldAlert },
      { title: "Family Access Plan", href: "/dashboard/activation", icon: ShieldCheck },
    ],
  },
  {
    title: "SECURITY & COMPLIANCE",
    items: [
      { title: "Subscription & Plan", href: "/dashboard/subscription", icon: Crown },
      { title: "Settings", href: "/dashboard/profile", icon: Settings },
    ],
  },
];

const nomineeNavigationSections: NavigationSection[] = [
  {
    title: "NOMINEE WORKFLOW",
    items: [
      { title: "Step 1: Assigned Documents", href: "/dashboard/released-documents", icon: FolderOpen, requiredPermission: "NOMINEE_VIEW_RELEASED_DOCUMENT" },
      { title: "Step 2: Proof Request Desk", href: "/dashboard/released-documents/request", icon: ShieldCheck, requiredPermission: "NOMINEE_RAISE_TRIGGER" },
      { title: "Step 3: Proof Upload", href: "/dashboard/emergency/upload-proof", icon: Upload, requiredPermission: "NOMINEE_UPLOAD_PROOF" },
    ],
  },
];

const verificationNavigationSections: NavigationSection[] = [
  {
    title: "Verification Operations",
    items: [
      { title: "Verification Dashboard", href: "/dashboard/emergency/verification", icon: ShieldCheck, requiredPermission: "VERIFICATION_VIEW_ASSIGNED_CASE" },
    ],
  },
];

const adminNavigationSections: NavigationSection[] = [
  {
    title: "Admin Suite",
    items: [
      { title: "Admin Dashboard", href: "/dashboard/admin", icon: Home },
      { title: "Users & Nominees", href: "/dashboard/admin/users", icon: UsersRound, requiredPermission: "SUPER_ADMIN_MANAGE_ADMINS" },
      { title: "Subscriptions", href: "/dashboard/admin/subscriptions", icon: Crown, requiredPermission: "SUPER_ADMIN_MANAGE_ADMINS" },
      { title: "Trigger Queue", href: "/dashboard/admin?view=triggers", icon: LayoutGrid, requiredPermission: "ADMIN_VIEW_TRIGGER_QUEUE" },
      { title: "Final Approvals", href: "/dashboard/admin/approvals", icon: ClipboardCheck, requiredPermission: "SUPER_ADMIN_MANAGE_SYSTEM_SETTINGS" },
      { title: "Release Console", href: "/dashboard/releases", icon: FolderOpen, requiredPermission: "ADMIN_RELEASE_DOCUMENT" },
      { title: "Officers Registry", href: "/dashboard/admin/officers", icon: Users, requiredPermission: "SUPER_ADMIN_MANAGE_ADMINS" },
      { title: "Admin & Officer SetUp", href: "/dashboard/admin/setup", icon: UserCog, requiredPermission: "SUPER_ADMIN_MANAGE_SYSTEM_SETTINGS" },
      { title: "RBAC Matrix", href: "/dashboard/admin/rbac", icon: ShieldCheck, requiredPermission: "SUPER_ADMIN_MANAGE_PERMISSIONS" },
      { title: "Profile Matrix", href: "/dashboard/admin/profiles", icon: UserCheck, requiredPermission: "SUPER_ADMIN_MANAGE_PERMISSIONS" },
      { title: "Audit Center", href: "/dashboard/admin/audit", icon: HistoryIcon, requiredPermission: "ADMIN_VIEW_AUDIT_LOG" },
      { title: "Security Center", href: "/dashboard/admin/security", icon: ShieldAlert, requiredPermission: "ADMIN_VIEW_SECURITY_EVENTS" },
      { title: "Settings", href: "/dashboard/profile", icon: Settings },
    ],
  },
];

export function getNavigationSectionsForRole(role: AccountRole | null | undefined) {
  if (role === "CUSTOMER") {
    return customerNavigationSections;
  }

  if (role === "NOMINEE") {
    return nomineeNavigationSections;
  }

  if (role === "ADMIN" || role === "SUPER_ADMIN") {
    return adminNavigationSections;
  }

  if (role === "VERIFICATION_OFFICER") {
    return verificationNavigationSections;
  }

  return [];
}

export const navigationSections = customerNavigationSections;

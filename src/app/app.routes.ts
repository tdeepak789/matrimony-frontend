import { Routes } from '@angular/router';
import { adminGuard, adminHomeGuard, authGuard, guestGuard, permissionGuard, staffGuard } from './core/auth/guards';
import { PERM } from './core/staff.store';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
    title: 'Shubh Vivah',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
    title: 'Sign in · Shubh Vivah',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
    title: 'Create your profile · Shubh Vivah',
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/forgot-password').then((m) => m.ForgotPassword),
    title: 'Reset password · Shubh Vivah',
  },
  {
    path: 'complete-profile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/complete-profile').then((m) => m.CompleteProfile),
    title: 'Complete your profile · Shubh Vivah',
  },
  {
    path: 'me',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/my-profile').then((m) => m.MyProfile),
    title: 'My profile · Shubh Vivah',
  },
  {
    path: 'discover',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/discover').then((m) => m.Discover),
    title: 'Discover · Shubh Vivah',
  },
  {
    path: 'profiles/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/profile-view').then((m) => m.ProfileView),
    title: 'Profile · Shubh Vivah',
  },
  {
    path: 'interests',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/interests').then((m) => m.Interests),
    title: 'Interests · Shubh Vivah',
  },
  {
    path: 'shortlist',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/shortlist').then((m) => m.Shortlist),
    title: 'Shortlist · Shubh Vivah',
  },
  {
    path: 'p/:token',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/profile-view').then((m) => m.ProfileView),
    title: 'Shared profile · Shubh Vivah',
  },
  {
    path: 'plan',
    canActivate: [authGuard],
    loadComponent: () => import('./features/plan/my-plan').then((m) => m.MyPlan),
    title: 'My plan · Shubh Vivah',
  },
  {
    path: 'support',
    canActivate: [authGuard],
    loadComponent: () => import('./features/support/support-page').then((m) => m.SupportPage),
    title: 'Help and support · Shubh Vivah',
  },
  {
    path: 'support/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/support/ticket-page').then((m) => m.TicketPage),
    title: 'Request · Shubh Vivah',
  },
  {
    path: 'account',
    canActivate: [authGuard],
    loadComponent: () => import('./features/account/account').then((m) => m.Account),
    title: 'My account · Shubh Vivah',
  },
  {
    path: 'admin',
    canActivate: [authGuard, staffGuard],
    loadComponent: () => import('./features/admin/admin-shell').then((m) => m.AdminShell),
    title: 'Admin console · Shubh Vivah',
    children: [
      { path: '', pathMatch: 'full', canActivate: [adminHomeGuard], children: [] },
      {
        path: 'directory',
        canActivate: [permissionGuard(PERM.profiles)],
        loadComponent: () => import('./features/admin/directory-page').then((m) => m.DirectoryPage),
        title: 'Directory · Admin · Shubh Vivah',
      },
      {
        path: 'directory/:id',
        canActivate: [permissionGuard(PERM.profiles)],
        loadComponent: () => import('./features/admin/directory-detail').then((m) => m.DirectoryDetailPage),
        title: 'Member · Admin · Shubh Vivah',
      },
      {
        path: 'tickets',
        canActivate: [permissionGuard(PERM.tickets)],
        loadComponent: () => import('./features/admin/tickets-page').then((m) => m.TicketsPage),
        title: 'Support · Admin · Shubh Vivah',
      },
      {
        path: 'tickets/:id',
        canActivate: [permissionGuard(PERM.tickets)],
        loadComponent: () => import('./features/admin/ticket-detail').then((m) => m.TicketDetailPage),
        title: 'Request · Admin · Shubh Vivah',
      },
      {
        path: 'reports',
        canActivate: [permissionGuard(PERM.reports)],
        loadComponent: () => import('./features/admin/reports-page').then((m) => m.ReportsPage),
        title: 'Reports · Admin · Shubh Vivah',
      },
      {
        path: 'staff',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/staff-page').then((m) => m.StaffPage),
        title: 'Staff · Admin · Shubh Vivah',
      },
      {
        path: 'audit',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/audit-page').then((m) => m.AuditPage),
        title: 'Audit log · Admin · Shubh Vivah',
      },
      { path: 'lists', canActivate: [permissionGuard(PERM.lists)], loadComponent: () => import('./features/admin/lists-page').then((m) => m.ListsPage), title: 'Lists · Admin · Shubh Vivah' },
      { path: 'plans', canActivate: [adminGuard], loadComponent: () => import('./features/admin/plans-page').then((m) => m.PlansPage), title: 'Plans · Admin · Shubh Vivah' },
      { path: 'members', canActivate: [permissionGuard(PERM.plans)], loadComponent: () => import('./features/admin/members-page').then((m) => m.MembersPage), title: 'Member plans · Admin · Shubh Vivah' },
      {
        path: 'upgrade-requests',
        canActivate: [permissionGuard(PERM.plans)],
        loadComponent: () => import('./features/admin/upgrade-requests-page').then((m) => m.UpgradeRequestsPage),
        title: 'Upgrade requests · Admin · Shubh Vivah',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

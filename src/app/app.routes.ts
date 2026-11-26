import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/auth/guards';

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
    path: 'account',
    canActivate: [authGuard],
    loadComponent: () => import('./features/account/account').then((m) => m.Account),
    title: 'My account · Shubh Vivah',
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./features/admin/admin-shell').then((m) => m.AdminShell),
    title: 'Admin console · Shubh Vivah',
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'lists' },
      { path: 'lists', loadComponent: () => import('./features/admin/lists-page').then((m) => m.ListsPage), title: 'Lists · Admin · Shubh Vivah' },
      { path: 'plans', loadComponent: () => import('./features/admin/plans-page').then((m) => m.PlansPage), title: 'Plans · Admin · Shubh Vivah' },
      { path: 'members', loadComponent: () => import('./features/admin/members-page').then((m) => m.MembersPage), title: 'Member plans · Admin · Shubh Vivah' },
      {
        path: 'upgrade-requests',
        loadComponent: () => import('./features/admin/upgrade-requests-page').then((m) => m.UpgradeRequestsPage),
        title: 'Upgrade requests · Admin · Shubh Vivah',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

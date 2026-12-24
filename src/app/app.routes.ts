import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Api } from './core/api';
import { Login, home } from './pages/login';
import { Shell } from './shell';

const signedIn: CanActivateFn = () => { const a = inject(Api), m = a.me(); return m && !m['must_change_password'] ? true : inject(Router).parseUrl('/login'); };
/** Menu items a role cannot see cannot be opened by address either. The server checks every request as well. */
const page = (key: string): CanActivateFn => () => { const a = inject(Api); return (a.me()?.['menu'] ?? []).some((m: any) => m.key === key) || inject(Router).parseUrl(home(a)); };
const superOnly: CanActivateFn = () => { const a = inject(Api); return (a.me()?.['super'] && !a.company()) || inject(Router).parseUrl(home(a)); };

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Sign in' },
  { path: 'wallboard', canActivate: [signedIn, page('floor')], loadComponent: () => import('./pages/wallboard').then((m) => m.Wallboard), title: 'Wallboard' },
  { path: '', component: Shell, canActivate: [signedIn], children: [
    { path: '', pathMatch: 'full', canActivate: [() => { const a = inject(Api); return inject(Router).parseUrl(home(a)); }], children: [] },
    { path: 'home', canActivate: [page('home')], loadComponent: () => import('./pages/home').then((m) => m.Home), title: 'Overview' },
    { path: 'desk', canActivate: [page('desk')], loadComponent: () => import('./pages/desk').then((m) => m.DeskPage), title: 'Agent desk' },
    { path: 'inbox', canActivate: [page('inbox')], loadComponent: () => import('./pages/inbox').then((m) => m.Inbox), title: 'Inbox' },
    { path: 'floor', canActivate: [page('floor')], loadComponent: () => import('./pages/floor').then((m) => m.Floor), title: 'Live floor' },
    { path: 'contacts', canActivate: [page('contacts')], loadComponent: () => import('./pages/contacts').then((m) => m.Contacts), title: 'Contacts' },
    { path: 'contacts/:id', canActivate: [page('contacts')], loadComponent: () => import('./pages/contact').then((m) => m.Contact), title: 'Contact' },
    { path: 'deals', canActivate: [page('deals')], loadComponent: () => import('./pages/deals').then((m) => m.Deals), title: 'Deals' },
    { path: 'tasks', canActivate: [page('tasks')], loadComponent: () => import('./pages/tasks').then((m) => m.Tasks), title: 'Tasks' },
    { path: 'tickets', canActivate: [page('tickets')], loadComponent: () => import('./pages/tickets').then((m) => m.Tickets), title: 'Tickets' },
    { path: 'campaigns', canActivate: [page('campaigns')], loadComponent: () => import('./pages/campaigns').then((m) => m.Campaigns), title: 'Dialer campaigns' },
    { path: 'orders', canActivate: [page('orders')], loadComponent: () => import('./pages/orders').then((m) => m.Orders), title: 'Order confirmation' },
    { path: 'broadcasts', canActivate: [page('broadcasts')], loadComponent: () => import('./pages/broadcasts').then((m) => m.Broadcasts), title: 'WhatsApp broadcasts' },
    { path: 'ads', canActivate: [page('ads')], loadComponent: () => import('./pages/ads').then((m) => m.Ads), title: 'Ad campaigns' },
    { path: 'calls', canActivate: [page('calls')], loadComponent: () => import('./pages/calls').then((m) => m.Calls), title: 'Call history' },
    { path: 'reports', canActivate: [page('reports')], loadComponent: () => import('./pages/reports').then((m) => m.Reports), title: 'Reports' },
    { path: 'flows', canActivate: [page('flows')], loadComponent: () => import('./pages/flows').then((m) => m.Flows), title: 'Call flows' },
    { path: 'flows/:id', canActivate: [page('flows')], loadComponent: () => import('./pages/builder').then((m) => m.Builder), title: 'Call flow' },
    { path: 'queues', canActivate: [page('queues')], loadComponent: () => import('./pages/queues').then((m) => m.Queues), title: 'Queues' },
    { path: 'telephony', canActivate: [page('telephony')], loadComponent: () => import('./pages/telephony').then((m) => m.Telephony), title: 'Phone system' },
    { path: 'integrations', canActivate: [page('integrations')], loadComponent: () => import('./pages/integrations').then((m) => m.Integrations), title: 'Integrations' },
    { path: 'team', canActivate: [page('team')], loadComponent: () => import('./pages/team').then((m) => m.Team), title: 'Team and roles' },
    { path: 'settings', canActivate: [page('settings')], loadComponent: () => import('./pages/settings').then((m) => m.Settings), title: 'Settings' },
    { path: 'account', loadComponent: () => import('./pages/account').then((m) => m.Account), title: 'Account' },
    { path: 'platform', canActivate: [superOnly], loadChildren: () => import('./pages/platform').then((m) => m.PLATFORM_ROUTES) },
  ] },
  { path: '**', redirectTo: '' },
];

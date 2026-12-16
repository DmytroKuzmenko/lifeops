import { Routes } from '@angular/router';

import { onboardingGuard } from './core/settings/onboarding.guard';
import { ShellPage } from './features/shell/shell.page';

export const routes: Routes = [
  {
    path: 'welcome',
    loadComponent: () => import('./features/welcome/welcome.page').then((m) => m.WelcomePage),
  },
  {
    path: '',
    component: ShellPage,
    canActivate: [onboardingGuard],
    children: [
      {
        path: 'home',
        loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'home/search',
        loadComponent: () => import('./features/search/search.page').then((m) => m.SearchPage),
      },
      {
        path: 'tasks',
        loadComponent: () => import('./features/tasks/task-list.page').then((m) => m.TaskListPage),
      },
      {
        path: 'tasks/archived',
        loadComponent: () =>
          import('./features/tasks/archived-tasks.page').then((m) => m.ArchivedTasksPage),
      },
      {
        path: 'tasks/new',
        loadComponent: () => import('./features/tasks/task-edit.page').then((m) => m.TaskEditPage),
      },
      {
        path: 'tasks/:id',
        loadComponent: () => import('./features/tasks/task-edit.page').then((m) => m.TaskEditPage),
      },
      {
        path: 'history/new',
        loadComponent: () =>
          import('./features/history/entry-edit.page').then((m) => m.EntryEditPage),
      },
      {
        path: 'history/:id',
        loadComponent: () =>
          import('./features/history/entry-edit.page').then((m) => m.EntryEditPage),
      },
      {
        path: 'history',
        loadComponent: () => import('./features/history/history.page').then((m) => m.HistoryPage),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'home' },
    ],
  },
  { path: '**', redirectTo: '' },
];

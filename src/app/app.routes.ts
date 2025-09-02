// src/app/app.routes.ts
import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home.page';
import { ManagePage } from './pages/manage/manage.page';
import { SettingsPage } from './pages/settings/settings.page';

export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: HomePage },
  { path: 'manage', component: ManagePage },
  { path: 'settings', component: SettingsPage },
  { path: '**', redirectTo: 'home' },
];

import { bootstrapApplication } from '@angular/platform-browser';
import { importProvidersFrom } from '@angular/core';
import { provideRouter } from '@angular/router';
import { IonicModule } from '@ionic/angular';


import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

// 👇 registra el custom element del plugin jeep-sqlite para web
import { defineCustomElements as jeepSqliteCE } from 'jeep-sqlite/loader';
jeepSqliteCE(window);

bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(routes),
    importProvidersFrom(IonicModule.forRoot()),
  ],
}).catch(err => console.error(err));

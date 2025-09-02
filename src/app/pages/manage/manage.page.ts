import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { Observable } from 'rxjs';

import { SqliteQuotesService, Quote } from '../../services/sqlite-quotes.service';

@Component({
  selector: 'app-manage',
  standalone: true,
  templateUrl: './manage.page.html',
  styleUrls: ['./manage.page.css'],
  imports: [CommonModule, IonicModule, ReactiveFormsModule, RouterLink],
})
export class ManagePage implements OnInit {
  form = this.fb.group({
    text: ['', [Validators.required, Validators.minLength(2)]],
    author: ['', [Validators.required, Validators.minLength(2)]],
  });
  quotes$!: Observable<Quote[]>;

  constructor(
    private fb: FormBuilder,
    private sqliteSvc: SqliteQuotesService,
    private toastCtrl: ToastController,
    private router: Router
  ) {}

  async ngOnInit() {
    await this.sqliteSvc.init();
    this.quotes$ = this.sqliteSvc.quotes$;
  }

  async add() {
    if (this.form.invalid) return;
    const { text, author } = this.form.value;
    await this.sqliteSvc.add(text!.trim(), author!.trim());
    this.form.reset();
    const t = await this.toastCtrl.create({ message: 'Cita agregada', duration: 1200 });
    await t.present();
    // Si quieres volver a inicio al guardar, descomenta:
    // this.router.navigateByUrl('/home');
  }

  async remove(id: number) { await this.sqliteSvc.remove(id); }
  trackById(_i: number, q: Quote) { return q.id; }
}

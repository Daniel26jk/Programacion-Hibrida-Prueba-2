import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { SqliteQuotesService, Quote } from '../../services/sqlite-quotes.service';
import { SettingsService } from '../../services/settings.service';

// Este compònente es la pagina principal (home)
// Aqui se manejan las citas, sus ciclos de vida y la navegazion entre ellas
@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.page.html',
  imports: [CommonModule, IonicModule, RouterLink],
})
export class HomePage implements OnInit, OnDestroy {
  quotes: Quote[] = [];   // lista de todas las citas que se cargan desde sqlite
  current?: Quote;        // la cita que se esta mostrando en este momnto
  idx = 0;                // indice pa recorrer la lista

  private sub?: Subscription; // subcripcion al observable de las citas

  constructor(
    private sqlite: SqliteQuotesService,  // servicio pa manejar BD sqlite
    private settings: SettingsService     // servicio pa guardar las preferencias del usuàrio
  ) {}

  async ngOnInit() {
    // Inicializar base de datoz, altiro apenas carga la vista
    await this.sqlite.init();

    // Revisar preferencia: si hay que borrar toas las citas al arrancar
    const clear = await this.settings.getClearOnStart();
    if (clear) {
      await this.sqlite.clearAll();
    }

    // Suscribirse a la lista "viva" de citas (observable que avisa cambios)
    this.sub = this.sqlite.quotes$.subscribe(list => {
      this.quotes = list ?? [];
      // Si no hay ninguna cita, reseteamos todo
      if (!this.quotes.length) {
        this.current = undefined;
        this.idx = 0;
        return;
      }
      // Asegurar que el indice sea valido, pa que no se caiga la app
      if (this.idx >= this.quotes.length) this.idx = 0;
      if (this.idx < 0) this.idx = this.quotes.length - 1;
      this.current = this.quotes[this.idx];
    });
  }

  // Metodo del ciclo de vida, pa limpiar la suscripcion
  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  // Moverse a la sigiente cita
  next() {
    if (!this.quotes.length) return; // si no hay nada, salir altiro
    this.idx = (this.idx + 1) % this.quotes.length;
    this.current = this.quotes[this.idx];
  }

  // Moverse a la cita anterior
  prev() {
    if (!this.quotes.length) return;
    this.idx = (this.idx - 1 + this.quotes.length) % this.quotes.length;
    this.current = this.quotes[this.idx];
  }

  // Escoger una cita al azar
  random() {
    if (!this.quotes.length) return;
    let n = Math.floor(Math.random() * this.quotes.length);
    // Si hay mas de una cita, evita repetir la misma pa q no sea fome
    if (this.quotes.length > 1 && n === this.idx) {
      n = (n + 1) % this.quotes.length;
    }
    this.idx = n;
    this.current = this.quotes[this.idx];
  }
}

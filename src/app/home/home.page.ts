import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import { SqliteQuotesService, Quote } from './../services/sqlite-quotes.service';
import { SettingsService } from './../services/settings.service';

//  Decorador que define el componente principal pa la pagina Home
@Component({
  selector: 'app-home',              // nombre del componente en el html
  standalone: true,                  // se puede usar sin modulos extras
  templateUrl: './home.page.html',   // la vista q corresponde a este comp
  styleUrls: ['./home.page.css'],    // los estilos pa darle pinta
  imports: [CommonModule, IonicModule, RouterLink],
})
export class HomePage implements OnInit {
  quote?: Quote;    //  guarda una cita random q se va a mostrar
  loading = true;   //  pa mostrar q esta cargando (banderita)

  constructor(
    private sqlite: SqliteQuotesService, // servicio pa manejar la base de datos sqlite
    private settings: SettingsService    // servicio pa las configuraziones
  ) {}

  //  este metodo se ejecuta al iniciar la pagina
  async ngOnInit() {
    try {
      await this.sqlite.init(); // inicializa la base de datos, altiro no ma

      //  revisa si el usuario tiene activa la opcion de borrar todas las citas al inicio
      const clearOnStart = await this.settings.getClearOnStart();
      if (clearOnStart) {
        await this.sqlite.clearAll(); // borra toas las citaz po
      }

      //  despues elige una cita random
      await this.pickRandom();
    } finally {
      this.loading = false; // deja de mostrar la bandera de cargando
    }
  }

  //  metodo pa seleccionar una cita random desde la base de datos
  async pickRandom() {
    const all = await this.sqlite.getAll(); // trae toas las citaz guardadas
    if (!all.length) {
      this.quote = undefined; // si no hay, no muestra na po
      return;
    }
    const idx = Math.floor(Math.random() * all.length); // saca un numero random
    this.quote = all[idx]; // asigna esa cita pa mostrarla
  }
}

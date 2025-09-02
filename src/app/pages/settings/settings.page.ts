import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController, AlertController } from '@ionic/angular';
import { SettingsService } from '../../services/settings.service';
import { SqliteQuotesService } from '../../services/sqlite-quotes.service';

// Este compnente es la pagina de configuracion (settings)
// Aki el usuario puede elejir si kiere borrar toas las citas al inisio, cachai
@Component({
  selector: 'app-settings',
  standalone: true,
  templateUrl: './settings.page.html',
  imports: [CommonModule, IonicModule],
})
export class SettingsPage implements OnInit {
  clearOnStart = false; // variable pa guardar si hay q borrar citas al iniciar
  saving = false;       // flag pa mostrar q se esta guardando la preferencia

  constructor(
    private settings: SettingsService,      // servicio de preferensias
    private sqlite: SqliteQuotesService,    // servicio pa manipular sqlite
    private toast: ToastController,         // pa mostrar msj cortos (tipo notificacion)
    private alert: AlertController          // pa mostrar confirmaciones
  ) {}

  async ngOnInit() {
    // cuando carga la pag, trae la preferencia actual
    this.clearOnStart = await this.settings.getClearOnStart();
  }

  // Cuando el usuario cambia el switch, se guarda la preferencia
  async onToggle(ev: CustomEvent) {
    this.saving = true;
    try {
      const checked = !!(ev.detail as any).checked; // el valor del switch (true/false)
      await this.settings.setClearOnStart(checked); // guardar en el servicio

      // lanzar un toast pa avisar, como pa dejar claro altiro
      const t = await this.toast.create({
        message: checked
          ? 'Se borraran las citas al iniciar la app'  // msj si queda activado
          : 'Ya no se borraran las citas al iniciar', // msj si queda desactivado
        duration: 1200,
      });
      await t.present();
    } finally {
      this.saving = false; // terminar el guardado
    }
  }

  // Botón extra pa probar el borrado de citas altiro (manual)
  async clearNow() {
    // lanzar un alerta de confirmacion, onda "¿estas seguro po?"
    const confirm = await this.alert.create({
      header: 'Confirmar',
      message: '¿Borrar toas las citas ahora mismo?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' }, // si el usuario se arrepiente
        {
          text: 'Sí, borrar',  // si confirma q hay q borrar todo
          role: 'destructive',
          handler: async () => {
            await this.sqlite.clearAll(); // el servicio se encarga de limpiar la BD
            const t = await this.toast.create({
              message: 'Citas borradas',
              duration: 1200
            });
            await t.present();
          },
        },
      ],
    });
    await confirm.present();
  }
  async resetExamples() {
  await this.sqlite.reseedDefaults();
  const t = await this.toast.create({ message: 'Se cargaron 3 citas de ejemplo', duration: 1200 });
  await t.present();
}

}

import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Quote } from '../../models/quote';

//  Decorador que define el componentte de Angular
@Component({
  selector: 'app-quote-card', //  asi se llama el tag HTML para usar este comp0nente
  standalone: true,           //  dice que es independiente, no nesesita un modulo
  imports: [CommonModule, IonicModule], // 🔌 importa modulos basicos de angular e ionic
  template: `
<ion-card> <!-- Tarjeta visual de ionic -->
  <ion-card-header>
    <!-- titulo de la carta, muestra el autor de la cita -->
    <ion-card-title>{{quote?.author}}</ion-card-title>
    <ion-card-subtitle>Cita</ion-card-subtitle>
  </ion-card-header>
  <ion-card-content>
    <!-- contenido principal, el text0 de la cita -->
    <ion-text>"{{quote?.text}}"</ion-text>

    <!-- si esta activada la opcion de mostrar borrar -->
    <div class="ion-margin-top" *ngIf="showDelete">
      <!-- Boton que dispara el evento delete con el id de la cita -->
      <ion-button color="danger" size="small" (click)="delete.emit(quote!.id)">
        Eliminar
      </ion-button>
    </div>
  </ion-card-content>
</ion-card>
  `
})
export class QuoteCardComponent {
  //  recibe la cita a mostrar (puede ser null si no hay)
  @Input() quote: Quote | null = null;

  //  booleano que decide si mostrar o no el boton de eliminar
  @Input() showDelete = false;

  //  Evento que emite al padre el ID de la cita para borrarla
  @Output() delete = new EventEmitter<number>();
}

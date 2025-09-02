import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Quote } from '../models/quote';

// Servicio simple pa manejar citas en memoria (no usa SQLite, es mock local)
// Sirve pa pruebas rápidas o pa inicializar con datos de ejemplo.
@Injectable({ providedIn: 'root' })
export class QuotesService {
  // Data en memoria con 3 citas predefinidas pa q no quede pelao al principio.
  // Ojo: aqui mismo salen las q pediste q aparezcan de una en Guardados e Inicio.
  private _data: Quote[] = [
    { id: 1, text: 'La simplicidad es la máxima sofisticación.', author: 'Leonardo da Vinci' },
    { id: 2, text: 'Pienso, luego existo.', author: 'René Descartes' },
    { id: 3, text: 'El conocimiento es poder.', author: 'Francis Bacon' },
  ];

  // Store reactivo: usamos BehaviorSubject pa q la UI se actualice sola al cambiar algo.
  private store$ = new BehaviorSubject<Quote[]>([...this._data]);
  // Esto es lo que exponen los componentes pa suscribirse a la lista viva de citas.
  quotes$ = this.store$.asObservable();

  // Devuelve copia de todas las citas actuales (pa no mutar la data original sin querer).
  getAll(): Quote[] { return [...this._data]; }

  // Devuelve una cita random del arreglo.
  // Nota: evitamos usar .at() por compatibilidad con navegadores mas viejitos.
  getRandom(): Quote | null {
    if (this._data.length === 0) return null;
    const i = Math.floor(Math.random() * this._data.length);
    return this._data[i];
  }

  // Agrega una nueva cita.
  // Se calcula el id en base al último q haya, sumando 1 (nada sofisticado, pero sirve).
  add(q: Omit<Quote, 'id'>) {
    const lastId = this._data.length ? this._data[this._data.length - 1].id : 0;
    const id = lastId + 1;
    this._data.push({ id, ...q });
    // Emitimos copia pa q todos los subscriptores se actualicen.
    this.store$.next([...this._data]);
  }

  // Elimina una cita por id.
  remove(id: number) {
    this._data = this._data.filter(q => q.id !== id);
    this.store$.next([...this._data]);
  }
}

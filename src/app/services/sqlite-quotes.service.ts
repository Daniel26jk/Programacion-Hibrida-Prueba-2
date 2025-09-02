import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite } from '@capacitor-community/sqlite';
import type { SQLiteDBConnection } from '@capacitor-community/sqlite';
import { BehaviorSubject } from 'rxjs';

// Interfaz del dato base: una cita con id, texto y autor.
// Esto es lo que manejamos en toooda la app, cachai.
export interface Quote { id: number; text: string; author: string; }

@Injectable({ providedIn: 'root' })
export class SqliteQuotesService {
  // --- Estado principal de la BD ---
  private db?: SQLiteDBConnection;           // conexión SQLite (nativa o web via jeep)
  private readonly dbName = 'quotes.db';     // nombre fijo de la base
  private readonly isWeb = Capacitor.getPlatform() === 'web'; // si corre en navegador o no

  // Fallback: si en web falla jeep-sqlite, caemos a IndexedDB manual.
  // Esto evita q la app quede tirá y permite seguir probando altiro.
  private useFallback = false;
  private idb?: IDBDatabase;
  private readonly idbName = 'quotes-fallback';
  private readonly idbStore = 'quotes';

  // --- Stream (reactivo) de citas ---
  // Ocupamos BehaviorSubject pa’ emitir la lista actual a quien se suscriba.
  // Así Home y Manage se actualizan solitos sin refrescar, cachai.
  private quotesSubject = new BehaviorSubject<Quote[]>([]);
  public readonly quotes$ = this.quotesSubject.asObservable();

  // SQL pa crear la tabla si no existe. Nada del otro mundo.
  private readonly createTableSQL = `
    CREATE TABLE IF NOT EXISTS quotes(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      author TEXT NOT NULL
    );
  `;

  // ---------- INIT ----------
  // Inicializa la conexión segun plataforma: web (jeep-sqlite) o nativo.
  // También siembra 3 citas por defecto si está vacío pa que no se vea pelá.
  async init() {
    if (this.db || this.idb) {
      // Ya inicializado antes: solo refresca el stream por si cambio algo
      await this.refreshQuotes();
      return;
    }

    if (this.isWeb) {
      try {
        // En web: aseguramos que el custom element <jeep-sqlite> esté listoco
        await this.ensureJeepReady();
        await (CapacitorSQLite as any).initWebStore();             // prepara el “almacen” web
        await (CapacitorSQLite as any).checkConnectionsConsistency(); // evita conexiones raras

        // Reusar una conexión si existe, si no crear una nueva
        const isConn = await (CapacitorSQLite as any).isConnection({ database: this.dbName, readonly: false });
        let conn: SQLiteDBConnection;
        if (isConn.result) {
          conn = await (CapacitorSQLite as any).retrieveConnection({ database: this.dbName, readonly: false });
        } else {
          conn = await (CapacitorSQLite as any).createConnection({
            database: this.dbName, version: 1, encrypted: false, mode: 'no-encryption'
          });
        }
        await (conn as any).open();                // abrir la base (si no existía, la crea)
        this.db = conn;
        await (this.db as any).execute(this.createTableSQL); // crear tabla si falta
        await (CapacitorSQLite as any).saveToStore({ database: this.dbName }); // persistir en IndexedDB
        console.log('[SQLite] init OK (web)');
      } catch (e) {
        // Si algo sale mal con jeep, caemos al plan B: IndexedDB manual.
        console.warn('[SQLite] web init ERROR, usando fallback IndexedDB', e);
        this.useFallback = true;
        await this.initFallbackIDB();
      }
    } else {
      // Plataforma nativa (Android/iOS): usa el plugin normal.
      await (CapacitorSQLite as any).checkConnectionsConsistency();
      const isConn = await (CapacitorSQLite as any).isConnection({ database: this.dbName, readonly: false });
      let conn: SQLiteDBConnection;
      if (isConn.result) {
        conn = await (CapacitorSQLite as any).retrieveConnection({ database: this.dbName, readonly: false });
      } else {
        conn = await (CapacitorSQLite as any).createConnection({
          database: this.dbName, version: 1, encrypted: false, mode: 'no-encryption'
        });
      }
      await (conn as any).open();
      this.db = conn;
      await (this.db as any).execute(this.createTableSQL);
      console.log('[SQLite] init OK (nativo)');
    }

    // Si la tabla está vacía, metemos 3 citas pa que el inicio no quede en blanco, po.
    await this.seedIfEmpty();
    // Publicar altiro la lista inicial al stream
    await this.refreshQuotes();
  }

  // ---------- API ----------
  // Trae todas las citas ordenadas por id desc. En fallback usa IndexedDB.
  async getAll(): Promise<Quote[]> {
    if (this.useFallback) return this.idbGetAll();
    this.ensureDb();
    const res = await (this.db as any).query('SELECT id, text, author FROM quotes ORDER BY id DESC;');
    return (res.values as Quote[]) ?? [];
  }

  // Agregar una cita nueva y refrescar el stream pa que se vea altiro en la UI.
  async add(text: string, author: string) {
    if (this.useFallback) {
      await this.idbAdd(text, author);
      return this.refreshQuotes();
    }
    this.ensureDb();
    await (this.db as any).run('INSERT INTO quotes(text,author) VALUES(?,?)', [text, author]);
    if (this.isWeb) await (CapacitorSQLite as any).saveToStore({ database: this.dbName });
    await this.refreshQuotes();
  }

  // Eliminar por id y luego refrescar pa que desaparezca de la lista.
  async remove(id: number) {
    if (this.useFallback) {
      await this.idbRemove(id);
      return this.refreshQuotes();
    }
    this.ensureDb();
    await (this.db as any).run('DELETE FROM quotes WHERE id = ?', [id]);
    if (this.isWeb) await (CapacitorSQLite as any).saveToStore({ database: this.dbName });
    await this.refreshQuotes();
  }

  // Borrar todas las citas (se usa pa la preferensia “borrar al iniciar” y pa pruebas).
  async clearAll() {
    if (this.useFallback) {
      await this.idbClear();
      return this.refreshQuotes();
    }
    this.ensureDb();
    await (this.db as any).run('DELETE FROM quotes');
    if (this.isWeb) await (CapacitorSQLite as any).saveToStore({ database: this.dbName });
    await this.refreshQuotes();
  }

  // ---------- Internos ----------
  // Verifica que exista conexión real si no estamos en fallback.
  private ensureDb() {
    if (!this.db && !this.useFallback) throw new Error('DB not initialized');
  }

  // Refresca el BehaviorSubject con la lista actual pa notificar a los suscrptores.
  private async refreshQuotes() {
    const all = await this.getAll();
    this.quotesSubject.next(all);
  }

  // Siembra 3 registros por defecto si la tabla está vacía.
  // Así el Home no se ve “pelao” la primera vez, cachai.
  private async seedIfEmpty() {
    const current = await this.getAll();
    if (current.length) return;
    const defaults = [
      { text: 'Pienso, luego existo.', author: 'René Descartes' },
      { text: 'La vida es sueño.', author: 'Calderón de la Barca' },
      { text: 'El conocimiento es poder.', author: 'Francis Bacon' },
    ];
    for (const d of defaults) {
      await this.add(d.text, d.author);
    }
  }

  // Asegura que el custom element <jeep-sqlite> esté disponible y “ready”
  // antes de intentar abrir la base en el navegador.
  private async ensureJeepReady() {
    let el = document.querySelector('jeep-sqlite');
    if (!el) {
      el = document.createElement('jeep-sqlite');
      document.body.prepend(el);
    }
    await customElements.whenDefined('jeep-sqlite');
    const anyEl = el as any;
    if (typeof anyEl.componentOnReady === 'function') {
      await anyEl.componentOnReady();
    }
  }

  // ---------- Fallback IndexedDB ----------
  // Inicializa un almacén simple en IndexedDB pa’ guardar las citas si jeep falla.
  private async initFallbackIDB() {
    this.idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(this.idbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.idbStore)) {
          const store = db.createObjectStore(this.idbStore, { keyPath: 'id', autoIncrement: true });
          store.createIndex('by_id', 'id', { unique: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    console.warn('[Fallback] IndexedDB listo');
  }

  // Helper pa abrir transacciones al almacén del fallback.
  private idbStoreTx(mode: IDBTransactionMode) {
    if (!this.idb) throw new Error('IndexedDB no inicializado');
    return this.idb.transaction(this.idbStore, mode).objectStore(this.idbStore);
  }

  // Obtener todas las citas desde IndexedDB y ordenarlas desc por id.
  private async idbGetAll(): Promise<Quote[]> {
    const store = this.idbStoreTx('readonly');
    return await new Promise((res, rej) => {
      const req = store.getAll();
      req.onsuccess = () => res((req.result as Quote[]).sort((a,b)=>b.id-a.id));
      req.onerror = () => rej(req.error);
    });
  }

  // Agregar en IndexedDB (fallback).
  private async idbAdd(text: string, author: string) {
    const store = this.idbStoreTx('readwrite');
    await new Promise((res, rej) => {
      const req = store.add({ text, author });
      req.onsuccess = () => res(true);
      req.onerror = () => rej(req.error);
    });
  }

  // Eliminar por id en IndexedDB (fallback).
  private async idbRemove(id: number) {
    const store = this.idbStoreTx('readwrite');
    await new Promise((res, rej) => {
      const req = store.delete(id);
      req.onsuccess = () => res(true);
      req.onerror = () => rej(req.error);
    });
  }

  // Limpiar todo en IndexedDB (fallback).
  private async idbClear() {
    const store = this.idbStoreTx('readwrite');
    await new Promise((res, rej) => {
      const req = store.clear();
      req.onsuccess = () => res(true);
      req.onerror = () => rej(req.error);
    });
  }
  // Reseembra los 3 ejemplos y refresca el stream (útil si antes se borró todo)
public async reseedDefaults() {
  await this.clearAll();
  const defaults = [
    { text: 'Pienso, luego existo.', author: 'René Descartes' },
    { text: 'La vida es sueño.', author: 'Calderón de la Barca' },
    { text: 'El conocimiento es poder.', author: 'Francis Bacon' },
  ];
  for (const d of defaults) {
    await this.add(d.text, d.author);
  }
}

// Asegura que existan (si está vacío, siembra) y refresca
public async ensureDefaults() {
  await this.seedIfEmpty();      // reutiliza tu método interno
  await this.refreshQuotes();
}

}

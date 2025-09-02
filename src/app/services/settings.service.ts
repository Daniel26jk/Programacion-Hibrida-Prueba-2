import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

const KEY_CLEAR_ON_START = 'clear_on_start';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  async getClearOnStart(): Promise<boolean> {
    const { value } = await Preferences.get({ key: KEY_CLEAR_ON_START });
    return value === 'true';
  }
  async setClearOnStart(value: boolean): Promise<void> {
    await Preferences.set({ key: KEY_CLEAR_ON_START, value: String(value) });
  }

  // Alias (por si alguna página los usa)
  getDeleteOnHome() { return this.getClearOnStart(); }
  setDeleteOnHome(v: boolean) { return this.setClearOnStart(v); }
}

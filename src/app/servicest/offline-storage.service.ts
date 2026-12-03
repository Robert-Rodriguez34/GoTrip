
import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage-angular';

@Injectable({
  providedIn: 'root'
})
export class OfflineStorageService {

  private storageInstance: Storage | null = null;

  constructor(private storage: Storage) {
    this.initializeStorage();
  }

  // Inicializar el almacenamiento local
  async initializeStorage() {
    this.storageInstance = await this.storage.create();
  }

  // Guardar información localmente
  async saveData(key: string, data: any): Promise<void> {
    await this.ensureStorage();
    await this.storageInstance!.set(key, data);
  }

  // Obtener información almacenada
  async getData(key: string): Promise<any> {
    await this.ensureStorage();
    return await this.storageInstance!.get(key);
  }

  // Eliminar información almacenada
  async removeData(key: string): Promise<void> {
    await this.ensureStorage();
    await this.storageInstance!.remove(key);
  }

  // Asegurar que el almacenamiento esté inicializado
  private async ensureStorage() {
    if (!this.storageInstance) {
      await this.initializeStorage();
    }
  }
}

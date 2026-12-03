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

  async initializeStorage() {
    this.storageInstance = await this.storage.create();
  }
  
  async saveData(key: string, data: any): Promise<void> {
    await this.ensureStorage();
    await this.storageInstance!.set(key, data);
  }

  async getData(key: string): Promise<any> {
    await this.ensureStorage();
    return await this.storageInstance!.get(key);
  }

  async removeData(key: string): Promise<void> {
    await this.ensureStorage();
    await this.storageInstance!.remove(key);
  }

  private async ensureStorage() {
    if (!this.storageInstance) {
      await this.initializeStorage();
    }
  }
}

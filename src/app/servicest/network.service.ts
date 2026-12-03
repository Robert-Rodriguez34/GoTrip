
import { Injectable } from '@angular/core';
import { Network } from '@capacitor/network';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class NetworkService {

  private isConnectedSubject = new BehaviorSubject<boolean>(true);

  isConnected$ = this.isConnectedSubject.asObservable();

  constructor() {
    this.initializeNetworkListener();
  }

  async initializeNetworkListener() {

    // Consultar el estado actual de la conexión
    const status = await Network.getStatus();

    this.isConnectedSubject.next(
      status.connected
    );

    // Escuchar los cambios de conexión en tiempo real
    await Network.addListener(
      'networkStatusChange',
      (status) => {

        this.isConnectedSubject.next(
          status.connected
        );

        console.log(
          'Estado de conexión:',
          status.connected ? 'En línea' : 'Sin conexión'
        );

      }
    );
  }

  getConnectionStatus(): boolean {
    return this.isConnectedSubject.value;
  }
}

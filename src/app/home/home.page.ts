
import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { Observable, Subscription } from 'rxjs';

import { NetworkService } from '../servicest/network.service';
import { OfflineStorageService } from '../servicest/offline-storage.service';

import {
  ActionSheetController,
  ToastController,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonMenuButton,
  IonButton,
  IonIcon,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonCard,
  IonCardContent,
  IonList,
  IonItem,
  IonItemSliding,
  IonItemOptions,
  IonItemOption,
  IonLabel,
} from '@ionic/angular';

import { addIcons } from 'ionicons';

import {
  notificationsOutline,
  searchOutline,
  calendarOutline,
  addOutline,
  timeOutline,
  refreshOutline,
  trashOutline,
} from 'ionicons/icons';

interface Trip {
  id: number;
  title: string;
  address: string;
  date: string;
}

interface Category {
  name: string;
  img: string;
}

interface PendingOperation {
  id: number;
  type: string;
  tripId: number;
  date: string;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    AsyncPipe,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonButton,
    IonIcon,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonCard,
    IonCardContent,
    IonList,
    IonItem,
    IonItemSliding,
    IonItemOptions,
    IonItemOption,
    IonLabel,
  ],
})
export class HomePage implements OnInit, OnDestroy {

  // Estado de conexión a Internet
  isConnected$!: Observable<boolean>;

  // Suscripción para detectar cambios en la conexión
  private networkSubscription?: Subscription;

  // Evitar ejecuciones simultáneas de sincronización
  private isSyncing = false;

  // Categorías disponibles
  categories: Category[] = [
    { name: 'Viaje', img: 'assets/img/carro.png' },
    { name: 'Moto', img: 'assets/img/moto.png' },
    { name: 'Encargos', img: 'assets/img/encargo.png' },
  ];

  // Datos de ejemplo
  private readonly baseTrips: Trip[] = [
    {
      id: 1,
      title: 'Universidad Abierta para Adultos',
      address: 'Av. Hispanoamericana #3843',
      date: 'NOV 4',
    },
    {
      id: 2,
      title: 'Centro Médico Cibao (UTESA)',
      address: 'Av. Juan Pablo Duarte #3',
      date: 'OCT 9',
    },
    {
      id: 3,
      title: 'Plaza Internacional',
      address: 'Av. Estrella Sadhalá',
      date: 'SEP 21',
    },
  ];

  // Viajes mostrados en pantalla
  trips: Trip[] = [];

  // Claves utilizadas en el almacenamiento local
  private readonly TRIPS_KEY = 'gotrip_trips';
  private readonly PENDING_KEY = 'gotrip_pending_sync';

  private pressTimer?: ReturnType<typeof setTimeout>;
  private startX = 0;
  private startY = 0;

  private readonly LONG_PRESS_MS = 600;
  private readonly MOVE_TOLERANCE = 10;

  constructor(
    private router: Router,
    private actionSheetCtrl: ActionSheetController,
    private toastCtrl: ToastController,
    private networkService: NetworkService,
    private offlineStorage: OfflineStorageService
  ) {

    // Obtener el estado de conexión
    this.isConnected$ = this.networkService.isConnected$;

    addIcons({
      notificationsOutline,
      searchOutline,
      calendarOutline,
      addOutline,
      timeOutline,
      refreshOutline,
      trashOutline,
    });
  }

  // Inicializar y recuperar los viajes guardados
  async ngOnInit() {
    try {
      const savedTrips = await this.offlineStorage.getData(this.TRIPS_KEY);

      if (savedTrips !== null && savedTrips !== undefined) {
        this.trips = savedTrips;
      } else {
        this.trips = [...this.baseTrips];

        await this.offlineStorage.saveData(
          this.TRIPS_KEY,
          this.trips
        );
      }

    } catch (error) {
      console.error('Error al recuperar los viajes:', error);

      this.trips = [...this.baseTrips];

      await this.showToast(
        'No se pudieron recuperar los datos guardados.'
      );
    }

    // Detectar cuando vuelve la conexión a Internet
    this.networkSubscription = this.isConnected$.subscribe(
      async (connected) => {
        if (connected) {
          await this.syncPendingOperations();
        }
      }
    );
  }

  // Liberar la suscripción al salir de la pantalla
  ngOnDestroy() {
    this.networkSubscription?.unsubscribe();
    this.cancelPress();
  }

  // Guardar los viajes en el almacenamiento local
  private async saveTripsLocally() {
    await this.offlineStorage.saveData(
      this.TRIPS_KEY,
      this.trips
    );
  }

  // Registrar operaciones pendientes de sincronización
  private async addPendingOperation(
    type: string,
    trip: Trip
  ) {
    const pending: PendingOperation[] =
      (await this.offlineStorage.getData(this.PENDING_KEY)) || [];

    // Evitar registrar dos veces la misma eliminación
    const alreadyExists = pending.some(
      operation =>
        operation.type === type &&
        operation.tripId === trip.id
    );

    if (!alreadyExists) {
      pending.push({
        id: Date.now(),
        type,
        tripId: trip.id,
        date: new Date().toISOString(),
      });

      await this.offlineStorage.saveData(
        this.PENDING_KEY,
        pending
      );
    }
  }

  // Procesar operaciones pendientes al recuperar Internet
  private async syncPendingOperations() {
    if (this.isSyncing) {
      return;
    }

    const connected = this.networkService.getConnectionStatus();

    if (!connected) {
      return;
    }

    try {
      this.isSyncing = true;

      const pending: PendingOperation[] =
        (await this.offlineStorage.getData(this.PENDING_KEY)) || [];

      if (pending.length === 0) {
        return;
      }

      // Simular el procesamiento de las operaciones pendientes
      console.log('Operaciones sincronizadas:', pending);

      // Limpiar la cola después de procesarlas
      await this.offlineStorage.saveData(
        this.PENDING_KEY,
        []
      );

      await this.showToast(
        `Sincronización completada. ${pending.length} operación(es) procesada(s).`
      );

    } catch (error) {
      console.error('Error durante la sincronización:', error);

      await this.showToast(
        'No se pudieron sincronizar los cambios.'
      );

    } finally {
      this.isSyncing = false;
    }
  }

  // Pull-to-refresh: recuperar los datos guardados
  async handleRefresh(event: CustomEvent) {
    try {
      const savedTrips = await this.offlineStorage.getData(
        this.TRIPS_KEY
      );

      if (savedTrips !== null && savedTrips !== undefined) {
        this.trips = savedTrips;
      }

      await this.showToast('Viajes actualizados');

    } catch (error) {
      console.error('Error al actualizar los viajes:', error);

      await this.showToast(
        'No fue posible actualizar los viajes.'
      );

    } finally {
      (event.target as HTMLIonRefresherElement).complete();
    }
  }

  // Restaurar los viajes originales
  async restaurarViajes() {
    this.trips = [...this.baseTrips];

    await this.offlineStorage.saveData(
      this.TRIPS_KEY,
      this.trips
    );

    // Limpiar operaciones pendientes anteriores
    await this.offlineStorage.saveData(
      this.PENDING_KEY,
      []
    );

    await this.showToast('Viajes restaurados correctamente');
  }

  // Eliminar un viaje y guardar el cambio localmente
  async eliminar(trip: Trip, sliding: IonItemSliding) {
    await sliding.close();

    await this.removeTrip(trip);
  }

  // Método centralizado para eliminar viajes
  private async removeTrip(trip: Trip) {
    this.trips = this.trips.filter(
      t => t.id !== trip.id
    );

    try {
      // Guardar los viajes actualizados
      await this.saveTripsLocally();

      // Registrar la operación pendiente
      await this.addPendingOperation('ELIMINAR_VIAJE', trip);

      const connected = this.networkService.getConnectionStatus();

      if (!connected) {
        await this.showToast(
          'Sin conexión. El cambio se guardó localmente.'
        );
      } else {
        await this.showToast(
          'Viaje eliminado. Procesando sincronización...'
        );

        await this.syncPendingOperations();
      }

    } catch (error) {
      console.error('Error al guardar el cambio:', error);

      await this.showToast(
        'No se pudo guardar el cambio.'
      );
    }
  }

  // Long-press con menú contextual
  startPress(ev: PointerEvent, trip: Trip) {
    this.startX = ev.clientX;
    this.startY = ev.clientY;

    this.cancelPress();

    this.pressTimer = setTimeout(
      () => this.openContextMenu(trip),
      this.LONG_PRESS_MS
    );
  }

  // Detectar movimiento para cancelar el long-press
  movePress(ev: PointerEvent) {
    const moved =
      Math.abs(ev.clientX - this.startX) > this.MOVE_TOLERANCE ||
      Math.abs(ev.clientY - this.startY) > this.MOVE_TOLERANCE;

    if (moved) {
      this.cancelPress();
    }
  }

  // Cancelar el temporizador
  cancelPress() {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = undefined;
    }
  }

  // Mostrar menú contextual
  private async openContextMenu(trip: Trip) {
    this.pressTimer = undefined;

    const sheet = await this.actionSheetCtrl.create({
      header: trip.title,
      subHeader: trip.address,
      buttons: [
        {
          text: 'Reagendar',
          icon: 'refresh-outline',
          handler: () => {
            this.reagendar(trip);
          },
        },
        {
          text: 'Eliminar',
          icon: 'trash-outline',
          role: 'destructive',
          handler: () => {
            this.removeTrip(trip);
          },
        },
        {
          text: 'Cancelar',
          role: 'cancel',
        },
      ],
    });

    await sheet.present();
  }

  // Acción de reagendar
  async reagendar(trip: Trip) {
    const connected = this.networkService.getConnectionStatus();

    if (!connected) {
      await this.showToast(
        'Sin conexión. No se puede reagendar en este momento.'
      );
      return;
    }

    await this.showToast(`Reagendado: ${trip.title}`);
  }

  // Navegación a servicios
  reservar() {
    this.router.navigateByUrl('/services');
  }

  // Ver todos los viajes
  verTodas() {
    this.router.navigateByUrl('/services');
  }

  // Mostrar mensajes
  private async showToast(message: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      position: 'bottom',
      color: 'dark',
    });

    await toast.present();
  }

}

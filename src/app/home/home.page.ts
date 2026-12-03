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

  private networkSubscription?: Subscription;
  private isSyncing = false;

  categories: Category[] = [
    { name: 'Viaje', img: 'assets/img/carro.png' },
    { name: 'Moto', img: 'assets/img/moto.png' },
    { name: 'Encargos', img: 'assets/img/encargo.png' },
  ];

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

  trips: Trip[] = [];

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

  ngOnDestroy() {
    this.networkSubscription?.unsubscribe();
    this.cancelPress();
  }

  private async saveTripsLocally() {
    await this.offlineStorage.saveData(
      this.TRIPS_KEY,
      this.trips
    );
  }

  private async addPendingOperation(
    type: string,
    trip: Trip
  ) {
    const pending: PendingOperation[] =
      (await this.offlineStorage.getData(this.PENDING_KEY)) || [];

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
      console.log('Operaciones sincronizadas:', pending);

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

  async restaurarViajes() {
    this.trips = [...this.baseTrips];

    await this.offlineStorage.saveData(
      this.TRIPS_KEY,
      this.trips
    );

    await this.offlineStorage.saveData(
      this.PENDING_KEY,
      []
    );

    await this.showToast('Viajes restaurados correctamente');
  }

  async eliminar(trip: Trip, sliding: IonItemSliding) {
    await sliding.close();
    await this.removeTrip(trip);
  }

  private async removeTrip(trip: Trip) {
    this.trips = this.trips.filter(
      t => t.id !== trip.id
    );

    try {
      await this.saveTripsLocally();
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

  startPress(ev: PointerEvent, trip: Trip) {
    this.startX = ev.clientX;
    this.startY = ev.clientY;

    this.cancelPress();

    this.pressTimer = setTimeout(
      () => this.openContextMenu(trip),
      this.LONG_PRESS_MS
    );
  }

  movePress(ev: PointerEvent) {
    const moved =
      Math.abs(ev.clientX - this.startX) > this.MOVE_TOLERANCE ||
      Math.abs(ev.clientY - this.startY) > this.MOVE_TOLERANCE;

    if (moved) {
      this.cancelPress();
    }
  }

  cancelPress() {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = undefined;
    }
  }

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

  verTodas() {
    this.router.navigateByUrl('/services');
  }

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

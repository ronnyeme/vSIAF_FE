import { Router, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { EntidadItem, UnidadAdmin, UnidadesService } from '@core/services/unidades.service';
import { AboutDialog } from './about-dialog/about-dialog';
import { AdministrarUnidadDialog } from '../features/home/components/administrar-unidad-dialog/administrar-unidad-dialog';
import { InstalacionEntidadComponent } from '../features/home/components/instalacion-entidad.component/instalacion-entidad.component';
import { Component, computed, inject, OnInit, signal } from '@angular/core';

interface MenuItem {
  label: string;
  /** Índice de la letra subrayada (atajo). */
  mnemonic: number;
  action?: 'logout' | 'administrar-unidad';
}

@Component({
  selector: 'app-layout',
  imports: [
    RouterOutlet,
    AboutDialog,
    AdministrarUnidadDialog,
    InstalacionEntidadComponent,
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly unidadesService = inject(UnidadesService);

  protected readonly headerBackground = "url('assets/images/header-bg.jpg')";
  protected readonly background = "url('assets/images/bg.jpg')";
  protected readonly session = this.auth.session;
  protected readonly sidebarOpen = signal(false);
  protected readonly aboutOpen = signal(false);
  protected readonly unidadDialogOpen = signal(false);
  protected readonly instalacionEntidadOpen = signal(false);
  protected readonly active = signal<string | null>(null);

  protected readonly menu: MenuItem[] = [
    { label: 'Activos Fijos', mnemonic: 0 },
    { label: 'Grupos y Auxiliares', mnemonic: 0 },
    { label: 'Oficinas y Responsables', mnemonic: 0 },
    { label: 'Generar Reportes', mnemonic: 8 },
    { label: 'Administradores', mnemonic: 1 },
    { label: 'Iniciar sesión', mnemonic: 0, action: 'logout' },
    { label: 'Respaldos BD', mnemonic: 10 },
    { label: 'Administrar Unidad', mnemonic: 1, action: 'administrar-unidad' },
    { label: 'Localizacion BD', mnemonic: 0 },
  ];

ngOnInit(): void {
    if (window.location.search.includes('reset=1')) {
      this.unidadesService.reiniciarInstalacion();
    }

    this.unidadesService.cargarEstadoInicial();

    const tieneEntidad = Boolean(this.unidadesService.entidadActiva());
    this.instalacionEntidadOpen.set(!tieneEntidad);
  }

  protected onUnidadSeleccionada(unidad: UnidadAdmin): void {
    this.unidadesService.establecerUnidadActiva(unidad);
    this.unidadDialogOpen.set(false);
  }

  protected onEntidadInstalada(entidad: EntidadItem): void {
    this.unidadesService.establecerEntidadActiva(entidad);
    this.instalacionEntidadOpen.set(false);
    this.unidadesService.cargarEstadoInicial();
  }

  protected onSalirInstalacionEntidad(): void {
    const tieneEntidad = Boolean(
      this.unidadesService.entidadActiva() || this.session()?.entidad
    );
    if (tieneEntidad) {
      this.instalacionEntidadOpen.set(false);
    }
  }

  protected select(item: MenuItem): void {
    if (item.action === 'logout') {
      this.logout();
      return;
    }

    this.active.set(item.label);
    this.sidebarOpen.set(false);

    if (item.action === 'administrar-unidad') {
      this.unidadDialogOpen.set(true);
    }
  }

  protected toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

 protected logout(): void {
    this.unidadesService.reiniciarInstalacion();
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }

protected readonly entidadHeader = computed(() => {
    const activa = this.unidadesService.entidadActiva();
    if (activa) {
      return {
        codigo: activa.codigo ?? '0',
        nombre: activa.descEnt ?? activa.nombre ?? '',
      };
    }
    return { codigo: '0', nombre: '' };
  });

  protected readonly unidadHeader = computed(() => {
    const activa = this.unidadesService.unidadActiva();
    if (activa) {
      return {
        codigo: activa.unidad ?? '0',
        nombre: activa.descrip ?? '',
      };
    }
    return { codigo: '0', nombre: '' };
  });
  protected reiniciarDesdeCero(): void {
    this.unidadesService.reiniciarInstalacion();
    this.instalacionEntidadOpen.set(true);
  }
}

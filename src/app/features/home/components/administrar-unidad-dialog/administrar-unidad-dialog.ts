import { Component, DestroyRef, inject, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  UnidadAdmin,
  UnidadAdminPayload,
  UnidadesService,
} from '@core/services/unidades.service';

export interface VsiafAlertDialog {
  message: string;
  type: 'error' | 'info';
}

export interface ConfirmDeleteState {
  id: number;
  label: string;
}

@Component({
  selector: 'app-administrar-unidad-dialog',
  imports: [FormsModule],
  templateUrl: './administrar-unidad-dialog.html',
  styleUrl: './administrar-unidad-dialog.scss',
})
export class AdministrarUnidadDialog implements OnInit {
  private readonly unidadesService = inject(UnidadesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly closed = output<void>();
  readonly selected = output<UnidadAdmin>();

  protected readonly unidades = signal<UnidadAdmin[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMsg = signal<string | null>(null);
  protected readonly alertDialog = signal<VsiafAlertDialog | null>(null);
  protected readonly confirmDelete = signal<ConfirmDeleteState | null>(null);

  // 'create' o 'edit' abre la ventana de formulario; null muestra la grilla principal
  protected readonly formMode = signal<'create' | 'edit' | null>(null);

  private editingId: number | null = null;
  private currentEstadoUni = 1;
  private defaultEntidadId = 4;

  protected formData = {
    unidad: '',
    ciudad: '',
    descrip: '',
  };

  protected readonly minRows = 9;
  protected readonly emptyRows = Array.from({ length: this.minRows });

  ngOnInit(): void {
    this.resolverEntidadPorDefecto();
    this.cargarUnidades();
  }

  private limpiarUnidadActivaSiNoExiste(items: UnidadAdmin[], targetId?: number): void {
    const activa = this.unidadesService.unidadActiva();
    if (!activa) return;

    const coincideEliminada = targetId !== undefined && activa.id === targetId;
    const existeEnLista = items.some((u) => u.id === activa.id);

    if (coincideEliminada || !existeEnLista) {
      this.unidadesService.establecerUnidadActiva(null as unknown as UnidadAdmin);
      localStorage.removeItem('vsiaf_unidad_seleccionada');
    }
  }

  private resolverEntidadPorDefecto(): void {
    const entidadActiva = this.unidadesService.entidadActiva();
    if (entidadActiva?.id) {
      this.defaultEntidadId = entidadActiva.id;
      return;
    }

    this.unidadesService
      .listarEntidades()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          if (list?.length) {
            this.defaultEntidadId = list[0].id;
          }
        },
        error: () => {
          // Mantiene el ID por defecto si falla el listado
        },
      });
  }

  protected cargarUnidades(preselectId?: number, deletedId?: number): void {
    this.loading.set(true);
    this.errorMsg.set(null);

    this.unidadesService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          const items = lista ?? [];
          this.unidades.set(items);
          this.loading.set(false);
          this.limpiarUnidadActivaSiNoExiste(items, deletedId);

          if (!items.length) {
            this.selectedId.set(null);
            return;
          }

          if (preselectId && items.some((u) => u.id === preselectId)) {
            this.selectedId.set(preselectId);
            return;
          }

          this.unidadesService
            .obtenerSeleccionada()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (sel) => {
                const valida = sel && items.some((u) => u.id === sel.id) ? sel.id : items[0].id;
                this.selectedId.set(valida);
              },
              error: () => this.selectedId.set(items[0].id),
            });
        },
        error: (err) => {
          console.error('Error al listar unidades:', err);
          this.errorMsg.set('No se pudieron cargar las unidades desde el servidor.');
          this.loading.set(false);
        },
      });
  }

  protected selectRow(id: number): void {
    this.selectedId.set(id);
  }

  protected onNuevo(): void {
    this.errorMsg.set(null);
    this.editingId = null;
    this.currentEstadoUni = 1;
    this.resolverEntidadPorDefecto();
    this.formData = { unidad: '', ciudad: '', descrip: '' };
    this.formMode.set('create');
  }

  protected onEditar(): void {
    const id = this.selectedId();
    const current = this.unidades().find((u) => u.id === id);

    if (!id || !current) {
      this.alertDialog.set({
        message: 'Seleccione una Unidad Administrativa para editar.',
        type: 'info',
      });
      return;
    }

    this.errorMsg.set(null);
    this.editingId = current.id;
    this.currentEstadoUni = current.estadoUni ?? 1;
    this.defaultEntidadId = current.entidadId ?? this.defaultEntidadId;
    this.formData = {
      unidad: current.unidad ?? '',
      ciudad: current.ciudad ?? '',
      descrip: current.descrip ?? '',
    };
    this.formMode.set('edit');
  }

  protected cancelForm(): void {
    this.formMode.set(null);
    this.editingId = null;
  }

  private normalizarPayload(): UnidadAdminPayload {
    const entidadActiva = this.unidadesService.entidadActiva();
    const entidadId = entidadActiva?.id ?? this.defaultEntidadId;
    const estadoNumerico = Number(this.currentEstadoUni);

    return {
      unidad: (this.formData.unidad ?? '').trim().toUpperCase().slice(0, 5),
      descrip: (this.formData.descrip ?? '').trim().slice(0, 120),
      ciudad: (this.formData.ciudad ?? '').trim().slice(0, 20),
      estadoUni: Number.isFinite(estadoNumerico) ? Math.abs(estadoNumerico) % 10 : 1,
      entidadId,
    };
  }

  protected guardarForm(): void {
    const mode = this.formMode();
    if (!mode) return;

    const payload = this.normalizarPayload();
    if (!payload.unidad || !payload.ciudad || !payload.descrip) {
      this.errorMsg.set('Completa Unidad Administrativa, Ciudad y Descripción.');
      return;
    }

    this.saving.set(true);
    this.errorMsg.set(null);

    if (mode === 'create') {
      this.unidadesService
        .crear(payload)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (creada) => {
            this.saving.set(false);
            this.cargarUnidades(creada?.id);
            this.alertDialog.set({
              type: 'info',
              message: 'Los datos fueron ingresados correctamente',
            });
          },
          error: (err) => {
            console.error('Error al crear unidad:', err);
            const backendMsg =
              err?.error?.message ||
              err?.error?.error ||
              (typeof err?.error === 'string' ? err.error : null);
            const statusInfo = err?.status ? ` (HTTP ${err.status})` : '';
            this.errorMsg.set(
              backendMsg
                ? `No se pudo grabar${statusInfo}: ${backendMsg}`
                : `No se pudo grabar la nueva unidad${statusInfo}.`
            );
            this.saving.set(false);
          },
        });
    } else if (mode === 'edit' && this.editingId !== null) {
      const idEditado = this.editingId;
      const bodyEdit: UnidadAdmin = { id: idEditado, ...payload };

      this.unidadesService
        .modificar(idEditado, bodyEdit)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.saving.set(false);
            this.cargarUnidades(idEditado);
            this.alertDialog.set({
              type: 'info',
              message: 'Los datos fueron ingresados correctamente',
            });
          },
          error: (err) => {
            console.error('Error al modificar unidad:', err);
            this.errorMsg.set('No se pudieron grabar los cambios de la unidad.');
            this.saving.set(false);
          },
        });
    }
  }

  protected onSeleccionar(): void {
    const id = this.selectedId();
    const current = this.unidades().find((u) => u.id === id);

    if (!id || !current) {
      this.alertDialog.set({
        message: 'No se seleccionó ninguna Unidad Administrativa.',
        type: 'error',
      });
      return;
    }

    this.unidadesService
      .seleccionar(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.unidadesService.establecerUnidadActiva(current);
          this.selected.emit(current);
          this.closed.emit();
        },
        error: (err) => {
          console.error('Error al seleccionar unidad:', err);
          this.errorMsg.set('No se pudo establecer la unidad de trabajo.');
        },
      });
  }

  protected close(): void {
    const hayUnidadActiva = Boolean(this.unidadesService.unidadActiva());
    const hayFilaValida =
      this.unidades().length > 0 &&
      this.selectedId() !== null &&
      this.unidades().some((u) => u.id === this.selectedId());

    if (!hayUnidadActiva && !hayFilaValida) {
      this.alertDialog.set({
        message: 'No se seleccionó ninguna Unidad Administrativa.',
        type: 'error',
      });
      return;
    }

    this.closed.emit();
  }

  protected cerrarAlerta(): void {
    const actual = this.alertDialog();
    this.alertDialog.set(null);

    if (actual?.type === 'info' && this.formMode() !== null) {
      this.formMode.set(null);
      this.editingId = null;
    }
  }

  protected onEliminar(): void {
    const id = this.selectedId();
    const current = this.unidades().find((u) => u.id === id);
    if (!id || !current) {
      this.alertDialog.set({
        type: 'error',
        message: 'Seleccione una Unidad Administrativa para eliminar.',
      });
      return;
    }

    this.confirmDelete.set({
      id: current.id,
      label: `${current.unidad} - ${current.descrip}`,
    });
  }

  protected cancelarEliminacion(): void {
    this.confirmDelete.set(null);
  }

  protected confirmarEliminacion(): void {
    const target = this.confirmDelete();
    if (!target) return;

    this.confirmDelete.set(null);
    this.errorMsg.set(null);

    this.unidadesService
      .eliminar(target.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (this.selectedId() === target.id) {
            this.selectedId.set(null);
          }

          this.cargarUnidades(undefined, target.id);
          this.alertDialog.set({
            type: 'info',
            message: 'El registro fue eliminado correctamente.',
          });
        },
        error: (err) => {
          console.error('Error al eliminar unidad:', err);
          this.alertDialog.set({
            type: 'error',
            message: 'No se pudo eliminar la unidad seleccionada.',
          });
        },
      });
  }
}

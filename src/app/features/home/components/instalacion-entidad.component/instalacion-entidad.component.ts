import { Component, inject, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EntidadItem, UnidadesService } from '@core/services/unidades.service';

@Component({
  selector: 'app-instalacion-entidad',
  imports: [FormsModule],
  templateUrl: './instalacion-entidad.component.html',
  styleUrl: './instalacion-entidad.component.scss',
})
export class InstalacionEntidadComponent implements OnInit {
  private readonly unidadesService = inject(UnidadesService);

  readonly closed = output<void>();
  readonly confirmed = output<EntidadItem>();

  private readonly opcionesIniciales: EntidadItem[] = [
    {
      id: 1,
      codigo: '143',
      descEnt: 'UNIVERSIDAD AUTONOMA TOMAS FRIAS',
      siglaEnt: 'UATF',
      institucion: 'UNIVERSIDADES PUBLICAS',
    },
    {
      id: 2,
      codigo: '144',
      descEnt: 'UNIVERSIDAD MAYOR DE SAN ANDRES',
      siglaEnt: 'UMSA',
      institucion: 'UNIVERSIDADES PUBLICAS',
    },
  ];

  protected readonly entidades = signal<EntidadItem[]>(this.opcionesIniciales);
  protected readonly seleccionada = signal<EntidadItem | null>(null);
  protected readonly sigla = signal('');
  protected readonly institucion = signal('');
  protected readonly errorMsg = signal<string | null>(null);


 ngOnInit(): void {
    this.unidadesService.listarEntidades().subscribe({
      next: (lista) => {
        const desdeApi = lista ?? [];
        const disponibles = desdeApi.length ? desdeApi : this.opcionesIniciales;
        this.entidades.set(disponibles);

        const activa = this.unidadesService.entidadActiva();
        if (activa) {
          const encontrada =
            disponibles.find((e) => e.id === activa.id || e.codigo === activa.codigo) ?? null;
          if (encontrada) {
            this.aplicarSeleccion(encontrada);
          }
        }
      },
      error: () => {
        this.entidades.set(this.opcionesIniciales);
      },
    });
  }

  private unirOpciones(principales: EntidadItem[], respaldo: EntidadItem[]): EntidadItem[] {
    const mapa = new Map<string, EntidadItem>();
    for (const item of principales) {
      const clave = item.codigo ? `cod:${item.codigo}` : `id:${item.id}`;
      mapa.set(clave, item);
    }
    for (const item of respaldo) {
      const clave = item.codigo ? `cod:${item.codigo}` : `id:${item.id}`;
      if (!mapa.has(clave)) {
        mapa.set(clave, item);
      }
    }
    return Array.from(mapa.values());
  }

  protected onCambioEntidad(item: EntidadItem | null): void {
    this.errorMsg.set(null);
    this.aplicarSeleccion(item);
  }

  private aplicarSeleccion(item: EntidadItem | null): void {
    this.seleccionada.set(item);
    if (!item) {
      this.sigla.set('');
      this.institucion.set('');
      return;
    }
    this.sigla.set(item.siglaEnt ?? item.sigla ?? '');
    this.institucion.set(item.institucion ?? 'UNIVERSIDADES PUBLICAS');
  }

  protected onOk(): void {
    const actual = this.seleccionada();
    if (!actual) {
      this.errorMsg.set('Seleccione una entidad para continuar.');
      return;
    }

    const entidadConfirmada: EntidadItem = {
      ...actual,
      siglaEnt: this.sigla(),
      institucion: this.institucion(),
    };

    this.unidadesService.establecerEntidadActiva(entidadConfirmada);
    this.confirmed.emit(entidadConfirmada);
    this.closed.emit();
  }

  protected onSalir(): void {
    const tieneEntidad = Boolean(
      this.unidadesService.entidadActiva() || this.seleccionada()
    );
    if (!tieneEntidad) {
      this.errorMsg.set(
        'Debe seleccionar y confirmar una entidad con OK para poder continuar.'
      );
      return;
    }
    this.errorMsg.set(null);
    this.closed.emit();
  }
}

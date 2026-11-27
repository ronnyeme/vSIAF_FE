import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

export interface UnidadAdmin {
  id: number;
  unidad: string;
  descrip: string;
  ciudad: string;
  estadoUni: number;
  entidadId: number;
}

export interface UnidadAdminPayload {
  unidad: string;
  descrip: string;
  ciudad: string;
  estadoUni: number;
  entidadId: number;
}

export interface EntidadItem {
  id: number;
  gestion?: number;
  codigo?: string;
  descEnt?: string;
  siglaEnt?: string;
  sigla?: string;
  institucion?: string;
  nombre?: string;
  descrip?: string;
}

const STORAGE_KEY = 'vsiaf_unidad_seleccionada';
const ENTIDAD_STORAGE_KEY = 'vsiaf_entidad_seleccionada';

@Injectable({ providedIn: 'root' })
export class UnidadesService {
  private readonly http = inject(HttpClient);
  private readonly baseRoot = 'https://backend-vsiaf.onrender.com/api';
  private readonly apiUrl = `${this.baseRoot}/unidades-admin`;

  readonly unidadActiva = signal<UnidadAdmin | null>(this.leerStorage());
  readonly entidadActiva = signal<EntidadItem | null>(this.leerEntidadStorage());

  private leerStorage(): UnidadAdmin | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as UnidadAdmin) : null;
    } catch {
      return null;
    }
  }

  private leerEntidadStorage(): EntidadItem | null {
    try {
      const raw = localStorage.getItem(ENTIDAD_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as EntidadItem) : null;
    } catch {
      return null;
    }
  }

  establecerEntidadActiva(entidad: EntidadItem): void {
    this.entidadActiva.set(entidad);
    localStorage.setItem(ENTIDAD_STORAGE_KEY, JSON.stringify(entidad));
  }

  establecerUnidadActiva(unidad: UnidadAdmin | null): void {
    this.unidadActiva.set(unidad);
    if (unidad) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(unidad));
      this.cargarEntidadDeUnidad(unidad.entidadId);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  cargarEstadoInicial(): void {
    this.listar().subscribe({
      next: (unidades) => {
        const lista = unidades ?? [];
        const local = this.unidadActiva();

        // Verifica si la unidad guardada localmente sigue existiendo en BD
        const localValida = local
          ? lista.find((u) => u.id === local.id || u.unidad === local.unidad) ?? null
          : null;

        if (local && !localValida) {
          this.establecerUnidadActiva(null);
        } else if (localValida) {
          this.establecerUnidadActiva(localValida);
        }

        this.obtenerSeleccionada().subscribe({
          next: (sel) => {
            if (!sel) {
              if (!localValida) this.establecerUnidadActiva(null);
              return;
            }
            const existeEnBd = lista.find(
              (u) => u.id === sel.id || u.unidad === sel.unidad
            );
            if (existeEnBd) {
              this.establecerUnidadActiva(existeEnBd);
            } else {
              this.establecerUnidadActiva(null);
            }
          },
          error: () => {
            if (!localValida) {
              this.establecerUnidadActiva(null);
            }
          },
        });
      },
      error: () => {
        // Si falla el listado, no forzamos una unidad inexistente si no hay sesión
      },
    });
  }

  private cargarEntidadDeUnidad(entidadId: number): void {
    this.listarEntidades().subscribe({
      next: (entidades) => {
        const encontrada =
          entidades.find((e) => e.id === entidadId) ?? entidades[0] ?? null;
        if (encontrada) {
          this.establecerEntidadActiva(encontrada);
        }
      },
    });
  }

  listar(): Observable<UnidadAdmin[]> {
    return this.http.get<UnidadAdmin[]>(this.apiUrl);
  }

  obtenerPorId(id: number): Observable<UnidadAdmin> {
    return this.http.get<UnidadAdmin>(`${this.apiUrl}/${id}`);
  }

  obtenerSeleccionada(): Observable<UnidadAdmin | null> {
    return this.http.get<UnidadAdmin | null>(`${this.apiUrl}/seleccionada`);
  }

  crear(data: UnidadAdminPayload): Observable<UnidadAdmin> {
    return this.http.post<UnidadAdmin>(this.apiUrl, data);
  }

  modificar(id: number, data: UnidadAdmin): Observable<UnidadAdmin> {
    return this.http.put<UnidadAdmin>(`${this.apiUrl}/${id}`, data);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  seleccionar(id: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${id}/seleccionar`, {}).pipe(
      tap(() => {
        this.obtenerPorId(id).subscribe({
          next: (u) => this.establecerUnidadActiva(u),
        });
      })
    );
  }

  listarEntidades(): Observable<EntidadItem[]> {
    return this.http.get<EntidadItem[]>(`${this.baseRoot}/entidades`);
  }
  limpiarEntidadActiva(): void {
    this.entidadActiva.set(null);
    localStorage.removeItem(ENTIDAD_STORAGE_KEY);
  }

  validarEntidadEnServidor(): void {
    this.listarEntidades().subscribe({
      next: (entidades) => {
        const lista = entidades ?? [];
        const actual = this.entidadActiva();
        if (!actual) return;

        const existe = lista.some(
          (e) => e.id === actual.id || (actual.codigo && e.codigo === actual.codigo)
        );

        if (!existe) {
          this.limpiarEntidadActiva();
        }
      },
      error: () => {
        // Si no responde el endpoint, no ocultamos el error pero evitamos dar por válida una entidad borrada
      },
    });
  }
  reiniciarInstalacion(): void {
    this.entidadActiva.set(null);
    this.unidadActiva.set(null);
    localStorage.removeItem(ENTIDAD_STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
  }

}

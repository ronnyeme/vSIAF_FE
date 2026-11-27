import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

export interface EntidadInstalacion {
  id: number;
  codigo: string;
  nombre: string;
  sigla: string;
  institucion: string;
}

export interface UnidadActivaInfo {
  id: number | string;
  nombre?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SesionContextoService {
  private readonly apiUrl = 'https://backend-vsiaf.onrender.com/api';

  // Catálogo inicial con 143 Universidad Autónoma Tomás Frías por si /api/entidades está vacío o sin datos aún
  private readonly catalogoInicial: EntidadInstalacion[] = [
    {
      id: 1,
      codigo: '143',
      nombre: 'Universidad Autónoma Tomás Frías',
      sigla: 'UATF',
      institucion: 'UNIVERSIDADES PUBLICAS'
    }
  ];

  private entidadSubject = new BehaviorSubject<EntidadInstalacion | null>(null);
  entidad$ = this.entidadSubject.asObservable();

  private unidadSubject = new BehaviorSubject<UnidadActivaInfo>({ id: 0 });
  unidad$ = this.unidadSubject.asObservable();

  constructor(private http: HttpClient) {}

  obtenerEntidades(): Observable<EntidadInstalacion[]> {
    return this.http.get<EntidadInstalacion[]>(`${this.apiUrl}/entidades`).pipe(
      catchError(() => of(this.catalogoInicial))
    );
  }

  instalarEntidad(entidad: EntidadInstalacion): void {
    this.entidadSubject.next(entidad);
    // Al instalar/cambiar entidad, reiniciamos la unidad activa a 0 hasta elegir una en Administrar Unidad
    this.unidadSubject.next({ id: 0 });
  }

  getEntidadActual(): EntidadInstalacion | null {
    return this.entidadSubject.value;
  }

  setUnidadActiva(unidad: UnidadActivaInfo): void {
    this.unidadSubject.next(unidad);
  }

  getUnidadActual(): UnidadActivaInfo {
    return this.unidadSubject.value;
  }
}

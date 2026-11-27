import { TestBed } from '@angular/core/testing';
import { SesionContextoService } from './sesion-contexto.service';

describe('SesionContextoService', () => {
  let service: SesionContextoService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SesionContextoService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});

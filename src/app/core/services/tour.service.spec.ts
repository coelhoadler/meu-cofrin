import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { driver } from 'driver.js';
import { TourService } from './tour.service';

vi.mock('driver.js', () => ({
  driver: vi.fn(() => ({
    drive: vi.fn(),
    destroy: vi.fn()
  }))
}));

describe('TourService', () => {
  let service: TourService;
  let menuEl: HTMLElement;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    menuEl = document.createElement('nav');
    menuEl.id = 'tour-menu';
    menuEl.getBoundingClientRect = () => ({ width: 256 } as DOMRect);
    document.body.appendChild(menuEl);

    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });

    TestBed.configureTestingModule({
      providers: [TourService]
    });
    service = TestBed.inject(TourService);
  });

  afterEach(() => {
    service.stopTour();
    menuEl.remove();
  });

  it('deve incluir o item "Jogos de fé" logo após "Meus desejos" no passo do menu de navegação', () => {
    service.startDashboardTour(true);

    expect(driver).toHaveBeenCalledTimes(1);
    const config = vi.mocked(driver).mock.calls[0][0];
    const menuStep = config?.steps?.find(s => s.element === '#tour-menu');
    const description = menuStep?.popover?.description ?? '';

    expect(description).toContain('<b>Jogos de fé</b>');
    expect(description.indexOf('<b>Jogos de fé</b>')).toBeGreaterThan(
      description.indexOf('<b>Meus desejos</b>')
    );
    expect(description.indexOf('<b>Jogos de fé</b>')).toBeLessThan(
      description.indexOf('<b>Apoiar projeto</b>')
    );
  });
});

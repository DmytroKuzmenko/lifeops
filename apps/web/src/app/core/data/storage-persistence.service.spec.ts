import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { StoragePersistenceService } from './storage-persistence.service';

function serviceWith(storage: Partial<StorageManager> | undefined) {
  const document = { defaultView: { navigator: { storage } } } as unknown as Document;
  TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: document }] });
  return TestBed.inject(StoragePersistenceService);
}

describe('StoragePersistenceService', () => {
  it('reports persisted storage without asking again', async () => {
    const persist = vi.fn();
    const service = serviceWith({ persisted: async () => true, persist });
    expect(await service.request()).toBe('persisted');
    expect(persist).not.toHaveBeenCalled();
    expect(service.state()).toBe('persisted');
  });

  it('asks for persistence and reports the answer', async () => {
    expect(
      await serviceWith({ persisted: async () => false, persist: async () => true }).request(),
    ).toBe('persisted');
  });

  it('falls back to best effort when refused or failing', async () => {
    TestBed.resetTestingModule();
    expect(
      await serviceWith({ persisted: async () => false, persist: async () => false }).request(),
    ).toBe('best-effort');
    TestBed.resetTestingModule();
    expect(
      await serviceWith({
        persisted: async () => {
          throw new Error('blocked');
        },
        persist: async () => true,
      }).request(),
    ).toBe('best-effort');
  });

  it('reports unsupported browsers', async () => {
    expect(await serviceWith(undefined).request()).toBe('unsupported');
  });
});

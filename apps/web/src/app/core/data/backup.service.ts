import { DOCUMENT, Injectable, inject } from '@angular/core';

import {
  DomainError,
  type Snapshot,
  createExport,
  emptySnapshot,
  mergeSnapshots,
  parseExport,
} from '@lifeops/domain';

import { DOMAIN_CONTEXT } from './domain-context';
import { SNAPSHOT_STORE } from './tokens';

export type ImportMode = 'replace' | 'merge';

/** Full JSON export/import of the on-device data (D-016, V0-SCOPE F8). */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly store = inject(SNAPSHOT_STORE);
  private readonly ctx = inject(DOMAIN_CONTEXT);
  private readonly document = inject(DOCUMENT);

  readAll(): Promise<Snapshot> {
    return this.store.read();
  }

  async isEmpty(): Promise<boolean> {
    const { areas, projects, tasks, executions } = await this.store.read();
    return areas.length + projects.length + tasks.length + executions.length === 0;
  }

  async exportJson(): Promise<{ fileName: string; json: string }> {
    const exportedAt = this.ctx.now();
    const file = createExport(await this.store.read(), exportedAt);
    return {
      fileName: `lifeops-export-${exportedAt.slice(0, 10)}.json`,
      json: JSON.stringify(file, null, 2),
    };
  }

  /** Shares the export file where the platform supports it (Android), otherwise downloads it. */
  async exportToDevice(): Promise<'shared' | 'downloaded'> {
    const { fileName, json } = await this.exportJson();
    const file = new File([json], fileName, { type: 'application/json' });
    const navigator = this.document.defaultView?.navigator;
    if (navigator?.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: fileName });
      return 'shared';
    }
    const url = URL.createObjectURL(file);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    // Revoking right away can cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
  }

  /** Reads and validates an export file. Throws `DomainError` with an `import.*` code. */
  async parseFile(file: Blob): Promise<Snapshot> {
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw new DomainError('import.invalidFile', 'The file is not valid JSON.');
    }
    return parseExport(raw);
  }

  /** Deletes all records but keeps the device settings (language, onboarding). */
  async eraseAll(): Promise<void> {
    const { settings } = await this.store.read();
    await this.store.replace({ ...emptySnapshot(), settings });
  }

  async importSnapshot(snapshot: Snapshot, mode: ImportMode): Promise<void> {
    const next = mode === 'replace' ? snapshot : mergeSnapshots(await this.store.read(), snapshot);
    await this.store.replace(next);
  }
}

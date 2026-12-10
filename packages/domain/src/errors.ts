/**
 * Stable error codes. The UI maps them to translated messages, so codes never change meaning.
 */
export type DomainErrorCode =
  | 'task.titleRequired'
  | 'task.projectAndArea'
  | 'task.invalidDuration'
  | 'task.hasHistory'
  | 'task.archived'
  | 'execution.alreadyOpen'
  | 'execution.invalidTransition'
  | 'segment.notFound'
  | 'segment.open'
  | 'segment.endBeforeStart'
  | 'segment.inFuture'
  | 'segment.overlap'
  | 'import.invalidFile'
  | 'import.unsupportedVersion'
  | 'import.invalidRecord';

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

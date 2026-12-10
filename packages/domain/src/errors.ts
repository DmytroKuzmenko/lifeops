/**
 * Stable error codes. The UI maps them to translated messages, so codes never change meaning.
 */
export const DOMAIN_ERROR_CODES = [
  'task.titleRequired',
  'task.projectAndArea',
  'task.invalidDuration',
  'task.hasHistory',
  'task.archived',
  'execution.alreadyOpen',
  'execution.invalidTransition',
  'segment.notFound',
  'segment.open',
  'segment.endBeforeStart',
  'segment.inFuture',
  'segment.overlap',
  'import.invalidFile',
  'import.unsupportedVersion',
  'import.invalidRecord',
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

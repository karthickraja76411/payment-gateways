import { ValidationError } from '../errors.js';

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function assertNonEmptyString(value: unknown, name: string): asserts value is string {
  if (!isNonEmptyString(value)) {
    throw new ValidationError(`${name} must be a non-empty string`);
  }
}

export function assertPositiveNumber(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${name} must be a positive finite number`);
  }
}

export function assertPositiveInteger(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new ValidationError(`${name} must be a positive integer`);
  }
}

export function assertConfig(value: unknown): asserts value is object {
  if (typeof value !== 'object' || value === null) {
    throw new ValidationError('config is required');
  }
}

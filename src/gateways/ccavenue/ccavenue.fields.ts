import { ValidationError } from '../../errors.js';
import type { CCAvenueOrderFields } from './ccavenue.types.js';

interface Rule {
  max: number;
  pattern?: RegExp;
  expects?: string;
}

const text = (max: number): Rule => ({ max });
const zip: Rule = { max: 15, pattern: /^[A-Za-z0-9 -]+$/, expects: 'letters, digits, spaces or hyphens' };
const tel: Rule = { max: 20, pattern: /^[0-9 -]+$/, expects: 'digits, spaces or hyphens' };

const RULES: Record<keyof CCAvenueOrderFields, Rule> = {
  tid: { max: 30, pattern: /^\d+$/, expects: 'digits' },
  language: { max: 2, pattern: /^[A-Za-z]{2}$/, expects: 'two letters' },
  promo_code: text(20),
  customer_identifier: text(30),
  billing_name: text(60),
  billing_address: text(150),
  billing_city: text(30),
  billing_state: text(30),
  billing_zip: zip,
  billing_country: text(50),
  billing_tel: tel,
  billing_email: { max: 70, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, expects: 'an email address' },
  delivery_name: text(60),
  delivery_address: text(150),
  delivery_city: text(30),
  delivery_state: text(30),
  delivery_zip: zip,
  delivery_country: text(50),
  delivery_tel: tel,
};

/** Validates the optional order fields and returns those that were given, ready to send. */
export function buildOptionalFields(params: CCAvenueOrderFields): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, rule] of Object.entries(RULES) as [keyof CCAvenueOrderFields, Rule][]) {
    const value = params[name];
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.trim() === '') {
      throw new ValidationError(`${name} must be a non-empty string`);
    }
    if (value.length > rule.max) throw new ValidationError(`${name} must be at most ${rule.max} characters`);
    if (rule.pattern && !rule.pattern.test(value)) throw new ValidationError(`${name} must be ${rule.expects}`);
    out[name] = value;
  }
  return out;
}

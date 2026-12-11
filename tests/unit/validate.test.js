import { describe, it, expect } from 'vitest';
import { checkEmail, formatPhone, checkPhone, checkLinkedin, checkUrl, displayUrl, checkGpa, validateInfo } from '../../src/lib/validate.js';
import { emptyResume } from '../../src/state/defaults.js';

describe('field validators', () => {
  it('email', () => {
    expect(checkEmail('a@umich.edu')).toBe('');
    expect(checkEmail('a@umich')).not.toBe('');
    expect(checkEmail('not an email')).not.toBe('');
  });
  it('phone accepts any punctuation and normalizes', () => {
    expect(formatPhone('555.201.7788')).toBe('(555) 201-7788');
    expect(formatPhone('+1 555.201.7788')).toBe('(555) 201-7788');
    expect(checkPhone('12345')).not.toBe('');
    expect(checkPhone('')).toBe(''); // optional
  });
  it('urls and LinkedIn', () => {
    expect(checkUrl('mysite.com')).toBe('');
    expect(checkUrl('not a url')).not.toBe('');
    expect(checkLinkedin('linkedin.com/in/jane-doe')).toBe('');
    expect(checkLinkedin('https://www.linkedin.com/in/jane-doe/')).toBe('');
    expect(checkLinkedin('linkedin.com/company/x')).not.toBe('');
    expect(checkLinkedin('facebook.com/in/x')).not.toBe('');
    expect(displayUrl('https://www.linkedin.com/in/jane-doe/')).toBe('linkedin.com/in/jane-doe');
  });
  it('GPA', () => {
    expect(checkGpa('3.85')).toBe('');
    expect(checkGpa('4.5')).not.toBe('');
    expect(checkGpa('abc')).not.toBe('');
  });
});

describe('validateInfo', () => {
  it('flags every required field on an empty form', () => {
    const r = emptyResume();
    const errs = validateInfo(r.contact, r.education[0]);
    expect(Object.keys(errs).sort()).toEqual([
      'contact.cityState', 'contact.email', 'contact.fullName',
      'education.degree', 'education.gradYear', 'education.major', 'education.school',
    ]);
  });
  it('passes a complete form', () => {
    const r = emptyResume();
    Object.assign(r.contact, { fullName: 'Sam Lee', email: 'sam@umich.edu', cityState: 'Ann Arbor, MI' });
    Object.assign(r.education[0], { school: 'U of M', degree: 'B.S.', major: 'Kinesiology', gradMonth: 5, gradYear: 2028 });
    expect(validateInfo(r.contact, r.education[0])).toEqual({});
  });
  it('requires a minor only when the toggle is on', () => {
    const r = emptyResume();
    expect(validateInfo(r.contact, r.education[0])['education.minor']).toBeUndefined();
    r.education[0].hasMinor = true;
    expect(validateInfo(r.contact, r.education[0])['education.minor']).toBeTruthy();
  });
  it('rejects a start date after graduation', () => {
    const r = emptyResume();
    Object.assign(r.education[0], { startMonth: 9, startYear: 2030, gradMonth: 5, gradYear: 2028 });
    expect(validateInfo(r.contact, r.education[0])['education.startYear']).toBeTruthy();
  });
});

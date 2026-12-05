import * as contact from './contact';

describe('contact constants', () => {
  it('exposes only the contact email', () => {
    expect(contact.CONTACT_EMAIL).toBe('inquiries@kingdavidconsulting.com');
    expect(Object.keys(contact)).toEqual(['CONTACT_EMAIL']);
  });
});

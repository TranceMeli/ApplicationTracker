import { describe, expect, it } from 'vitest'
import { buildDocuments, matches } from '../src/directory'

const items = [
  { id: 1, company: 'Müller GmbH', status: 'applied', date: '2026-10-01', contact_person: 'Erika Muster', email: 'erika@mueller.de', phone: '' },
  { id: 2, company: 'Müller GmbH', status: 'rejected', date: '2026-11-05', response_date: '2026-11-20', contact_person: 'erika muster', phone: '0721 1' },
  { id: 3, company: 'Alpha AG', status: 'planned', date: '', contact_person: '', email: 'jobs@alpha.de' },
  { id: 4, company: 'Beta', status: 'applied', date: '2026-09-01', contact_person: 'Erika Muster', attachments: [{ id: 9, name: 'cv.pdf', kind: 'cv', file: '/media/cv.pdf', uploaded_at: '2026-09-02T10:00:00Z' }] },
  { id: 5, company: 'Zeta', status: 'planned', date: '', contact_person: '', email: '', phone: '', attachments: [{ id: 10, name: 'brief.pdf', kind: 'cover_letter', file: '/media/brief.pdf', uploaded_at: '2026-12-01T10:00:00Z' }] },
]

describe('documents', () => {
  it('lists the files of all applications, the newest first, with the company and the application to open', () => {
    expect(buildDocuments(items).map((d) => [d.name, d.company, d.application])).toEqual([['brief.pdf', 'Zeta', 5], ['cv.pdf', 'Beta', 4]])
  })
})

describe('search', () => {
  it('needs every word, in any of the values, regardless of case', () => {
    expect(matches('müller erika', ['Müller GmbH', 'Erika Muster'])).toBe(true)
    expect(matches('müller hans', ['Müller GmbH', 'Erika Muster'])).toBe(false)
    expect(matches('', ['x'])).toBe(true)
  })
})

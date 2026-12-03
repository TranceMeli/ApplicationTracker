// The page "Documents" is a view on the applications, it has no data of its own.
const clean = (text) => String(text ?? '').trim()

// Every uploaded file, the newest first, with the company it belongs to. application: the id to open it.
export function buildDocuments(items = []) {
  const files = []
  for (const item of items) {
    for (const a of item.attachments ?? []) {
      files.push({ id: a.id, name: a.name, kind: a.kind, file: a.file, uploaded: a.uploaded_at ?? '', company: item.company, application: item.id })
    }
  }
  return files.sort((a, b) => b.uploaded.localeCompare(a.uploaded) || a.name.localeCompare(b.name))
}

// The text search of the three pages: every word has to be found in one of the given values.
export function matches(query, values) {
  const words = clean(query).toLowerCase().split(/\s+/).filter(Boolean)
  const text = values.map((v) => String(v ?? '').toLowerCase()).join(' ')
  return words.every((w) => text.includes(w))
}

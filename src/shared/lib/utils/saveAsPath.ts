// The Save as file field: the name as typed, without a `public/` prefix, with the notation's extension added when missing.
export function normalizeSaveAsPath(typed: string, extension: string): string {
  const path = typed.trim().replace(/^public\//, '')
  if (!path || path.endsWith(`.${extension}`)) return path
  return `${path.replace(/\.[^./]*$/, '')}.${extension}`
}

// A path that stays inside public/: no `..` segment, no leading `/` or `\`, no drive letter. The dev server checks again.
export function staysInPublic(path: string): boolean {
  return path !== '' && !/^[/\\]/.test(path) && !/^[a-z]:/i.test(path) && !path.split(/[/\\]/).includes('..')
}

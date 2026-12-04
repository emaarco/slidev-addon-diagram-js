// "20 seconds ago" for a file that changed on disk.
export function changedAgo(changedAt: number, now = Date.now()): string {
  const seconds = Math.max(1, Math.round((now - changedAt) / 1000))
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'} ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.round(minutes / 60)
  return `${hours} hour${hours === 1 ? '' : 's'} ago`
}

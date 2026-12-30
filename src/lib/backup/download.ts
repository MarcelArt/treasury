const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/** `treasury-backup-2026-12-12.json` or `treasury-entries-2026-12-12.csv`, by the local date of `at`. */
export function backupFileName(format: 'json' | 'csv', at: Date): string {
  const date = `${pad(at.getFullYear(), 4)}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
  return format === 'json' ? `treasury-backup-${date}.json` : `treasury-entries-${date}.csv`
}

/** `saveFile` for text. */
export async function saveTextFile(name: string, text: string, mime: string): Promise<void> {
  await saveFile(name, new Blob([text], { type: mime }))
}

/**
 * Hands a file to the person. An app installed to the iPhone home
 * screen can't download, so there it opens the share sheet (Save to Files);
 * everywhere else the browser downloads it.
 */
export async function saveFile(name: string, blob: Blob): Promise<void> {
  const nav = navigator as Navigator & { standalone?: boolean }
  if (nav.standalone === true && typeof nav.share === 'function') {
    const file = new File([blob], name, { type: blob.type })
    if (nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file] })
        return
      } catch (e) {
        // The person closed the share sheet; anything else falls back to a download.
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers read the URL after click() returns; revoking at once can cancel the download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

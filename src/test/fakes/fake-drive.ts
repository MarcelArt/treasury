import {
  DriveNotFoundError,
  FOLDER_MIME_TYPE,
  FOLDER_NAME,
  LEDGER_FILE_NAME,
  compareDriveFiles,
} from '#/lib/google/drive-client'
import type { DriveClient, DriveFileInfo, DriveRole, DriveUser } from '#/lib/google/drive-client'
import type { LedgerDocument } from '#/lib/ledger/types'

export type DriveMethod = keyof DriveClient

export interface FakeDriveFile {
  id: string
  name: string
  mimeType: string
  parents: string[]
  appProperties: Record<string, string>
  content: string
  version: number
  trashed: boolean
  createdTime: string
  modifiedTime: string
}

interface Failure {
  error: Error
  method: DriveMethod | null
  times: number
}

/** The calls that start writing: the upload hook runs before the first of them. */
const UPLOAD_PHASE = new Set<DriveMethod>(['getFileInfo', 'createFolder', 'createLedgerFile', 'updateLedgerFile'])

/**
 * An in-memory Drive. `user` is what `getAbout` returns; set `aboutError` to
 * make it fail. Files keep a numeric version that every write bumps, and can
 * be trashed or renamed like in the Drive UI. Every call is logged in `calls`.
 */
export class FakeDrive implements DriveClient {
  user: DriveUser = { permissionId: 'p1', displayName: 'Ani', emailAddress: 'ani@example.com' }
  aboutError: Error | null = null
  readonly files = new Map<string, FakeDriveFile>()
  /** Method names, in call order. */
  readonly calls: DriveMethod[] = []
  /**
   * Runs once, just before the first upload-phase call of a sync
   * (`getFileInfo`, `createFolder`, `createLedgerFile` or `updateLedgerFile`),
   * then clears itself. Tests edit the local copy or `bumpVersion` here.
   */
  onBeforeUpload?: () => Promise<void>

  private failures: Failure[] = []
  private seq = 0
  private tick = 0

  /** Makes the next call (of `method`, when given) fail with `error`, `times` times (default once). */
  fail(error: Error, opts: { method?: DriveMethod; times?: number } = {}): void {
    this.failures.push({ error, method: opts.method ?? null, times: opts.times ?? 1 })
  }

  /** Stops every pending `fail`. */
  heal(): void {
    this.failures = []
  }

  /** Another device wrote the file: bumps its version and, when given, replaces its content. */
  bumpVersion(id: string, content?: string): void {
    const file = this.mustGet(id)
    if (content !== undefined) file.content = content
    file.version += 1
    file.modifiedTime = this.nextTime()
  }

  trash(id: string): void {
    this.mustGet(id).trashed = true
  }

  rename(id: string, name: string): void {
    this.mustGet(id).name = name
  }

  /** Untrashed files tagged with `role`. */
  filesWithRole(role: DriveRole): FakeDriveFile[] {
    return [...this.files.values()].filter((f) => f.appProperties.treasuryRole === role && !f.trashed)
  }

  /** The one untrashed ledger file, parsed; throws unless there is exactly one. */
  ledger(): LedgerDocument {
    const files = this.filesWithRole('ledger')
    if (files.length !== 1) throw new Error(`Expected one ledger file, found ${files.length}`)
    return JSON.parse(files[0].content) as LedgerDocument
  }

  /** Adds a file directly, as if another device or person made it. */
  addFile(file: Partial<FakeDriveFile> & Pick<FakeDriveFile, 'name'>): FakeDriveFile {
    const now = this.nextTime()
    const full: FakeDriveFile = {
      id: `file-${++this.seq}`,
      mimeType: 'application/json',
      parents: [],
      appProperties: {},
      content: '',
      version: 1,
      trashed: false,
      createdTime: now,
      modifiedTime: now,
      ...file,
    }
    this.files.set(full.id, full)
    return full
  }

  // ── DriveClient ───────────────────────────────────────────────────────────

  async getAbout(): Promise<DriveUser> {
    await this.enter('getAbout')
    if (this.aboutError) throw this.aboutError
    return { ...this.user }
  }

  async findByRole(role: DriveRole): Promise<DriveFileInfo[]> {
    await this.enter('findByRole')
    return this.filesWithRole(role).map(info).sort(compareDriveFiles)
  }

  async createFolder(): Promise<DriveFileInfo> {
    await this.enter('createFolder')
    return info(this.addFile({ name: FOLDER_NAME, mimeType: FOLDER_MIME_TYPE, appProperties: { treasuryRole: 'folder' } }))
  }

  async createLedgerFile(folderId: string, body: string): Promise<DriveFileInfo> {
    await this.enter('createLedgerFile')
    if (!this.files.has(folderId)) throw new DriveNotFoundError(`File not found: ${folderId}`, 404)
    return info(
      this.addFile({ name: LEDGER_FILE_NAME, parents: [folderId], appProperties: { treasuryRole: 'ledger' }, content: body }),
    )
  }

  async updateLedgerFile(fileId: string, body: string): Promise<DriveFileInfo> {
    await this.enter('updateLedgerFile')
    const file = this.found(fileId)
    file.content = body
    file.version += 1
    file.modifiedTime = this.nextTime()
    return info(file)
  }

  async downloadFile(fileId: string): Promise<string> {
    await this.enter('downloadFile')
    return this.found(fileId).content
  }

  async getFileInfo(fileId: string): Promise<DriveFileInfo & { trashed: boolean }> {
    await this.enter('getFileInfo')
    const file = this.found(fileId)
    return { ...info(file), trashed: file.trashed }
  }

  // ── internals ─────────────────────────────────────────────────────────────

  private async enter(method: DriveMethod): Promise<void> {
    this.calls.push(method)
    if (UPLOAD_PHASE.has(method) && this.onBeforeUpload) {
      const hook = this.onBeforeUpload
      this.onBeforeUpload = undefined
      await hook()
    }
    const index = this.failures.findIndex((f) => f.method === null || f.method === method)
    if (index === -1) return
    const failure = this.failures[index]
    failure.times -= 1
    if (failure.times <= 0) this.failures.splice(index, 1)
    throw failure.error
  }

  private found(id: string): FakeDriveFile {
    const file = this.files.get(id)
    if (!file) throw new DriveNotFoundError(`File not found: ${id}`, 404)
    return file
  }

  private mustGet(id: string): FakeDriveFile {
    const file = this.files.get(id)
    if (!file) throw new Error(`FakeDrive has no file ${id}`)
    return file
  }

  /** One second apart, so files sort by creation in the order they were made. */
  private nextTime(): string {
    return new Date(Date.UTC(2026, 0, 1) + ++this.tick * 1000).toISOString()
  }
}

function info(file: FakeDriveFile): DriveFileInfo {
  return { id: file.id, version: String(file.version), createdTime: file.createdTime, modifiedTime: file.modifiedTime }
}

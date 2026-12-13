import type { DriveClient, DriveUser } from '#/lib/google/drive-client'

/** An in-memory Drive. `user` is what `getAbout` returns; set `aboutError` to make it fail. Step 13 adds files. */
export class FakeDrive implements DriveClient {
  user: DriveUser = { permissionId: 'p1', displayName: 'Ani', emailAddress: 'ani@example.com' }
  aboutError: Error | null = null

  async getAbout(): Promise<DriveUser> {
    if (this.aboutError) throw this.aboutError
    return { ...this.user }
  }
}

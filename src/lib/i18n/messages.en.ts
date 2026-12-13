// Every user-visible string lives here and in messages.id.ts. Values that need
// a number are functions. Later steps add their own sections: wallets, entries,
// transfers, history, summary, tags, sync, backup, privacy.
export const en = {
  appName: 'Treasury',
  nav: {
    label: 'Main',
    home: 'Home',
    wallets: 'Wallets',
    history: 'History',
    summary: 'Summary',
    settings: 'Settings',
    add: 'Add entry',
  },
  settings: {
    language: 'Language',
    theme: 'Theme',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    deviceOnly: 'Language and theme apply to this device only.',
  },
  common: {
    cancel: 'Cancel',
  },
  auth: {
    tagline: 'A cash-flow ledger for your wallets: what came in, what went out.',
    promiseLocal: 'Kept on this device first, so it works offline.',
    promiseDrive: 'Synced to a file in your own Google Drive.',
    promiseServer: 'Our server never sees your ledger or your Google sign-in.',
    continueWithGoogle: 'Continue with Google',
    privacy: 'Privacy',
    offline: 'Connect to the internet to sign in the first time.',
    notConfigured: 'Google client ID is not configured. See docs/setup/google-cloud.md',
    cancelled: 'Sign-in was cancelled.',
    popupBlocked: 'Allow pop-ups for this site and try again.',
    scopeDenied: 'Treasury needs access to its own Drive files to store your ledger.',
    failed: "Couldn't sign in. Check your connection and try again.",
    account: 'Google account',
    signOut: 'Sign out',
    signOutTitle: 'Sign out of Treasury?',
    removeLocal: "Remove this account's data from this device",
    removeLocalHint: 'Your Drive copy stays. Sign in again to get everything back.',
    pendingTitle: (n: number) =>
      n === 1 ? "1 change isn't in Drive yet. Sign out anyway?" : `${n} changes aren't in Drive yet. Sign out anyway?`,
    pendingBody: 'They are saved only on this device. If you remove local data now, they are lost.',
    signOutAnyway: 'Sign out anyway',
    signOutFailed: "Couldn't sign out. Try again.",
  },
}

export type Messages = typeof en

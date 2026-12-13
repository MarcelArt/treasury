// Every user-visible string lives here and in messages.id.ts. Values that need
// a number are functions. Later steps add their own sections: wallets, entries,
// transfers, history, summary, tags, sync, backup, auth, privacy.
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
}

export type Messages = typeof en

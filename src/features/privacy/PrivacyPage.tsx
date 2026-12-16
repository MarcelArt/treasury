import { useId } from 'react'
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { LANGUAGE_NAMES, useI18n } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import { deviceSettings } from '#/lib/settings/device-settings'
import type { Language } from '#/lib/settings/device-settings'
import { AppMark, Icon } from '#/features/ui/Icon'
import { SlideSwitch } from '#/features/ui/SlideSwitch'

/** Where privacy questions go. The page's only copy of the address, in both languages. */
export const PRIVACY_CONTACT_EMAIL = 'marcel.aritonang@gmail.com'

const CONNECTIONS_URL = 'https://myaccount.google.com/connections'

const LANGUAGES: readonly Language[] = ['en', 'id']

interface PrivacyText {
  title: string
  updated: string
  summary: string[]
  sections: { heading: string; body: ReactNode }[]
  back: string
}

/**
 * The page's text in each language. Labels of the app's own controls come from
 * the messages, so the deletion steps name exactly what Settings shows.
 */
const TEXT: Record<Language, (m: Messages) => PrivacyText> = {
  en: (m) => ({
    title: 'Privacy',
    updated: 'Last updated 17 December 2026',
    summary: [
      'Your ledger is stored only on your device and in your own Google Drive.',
      "Treasury's server never receives your ledger data or your Google credentials.",
      "No analytics, and no cookies beyond Google's own sign-in.",
    ],
    sections: [
      {
        heading: 'Where your data lives',
        body: (
          <p>
            Treasury keeps your ledger (wallets and entries) on this device first, in the browser's storage. When you are
            online, it syncs a copy to one file in your own Google Drive: <Code>.treasury/treasury-data.json</Code>. The
            file is yours: you can open, move or delete it at any time.
          </p>
        ),
      },
      {
        heading: 'What Treasury asks Google for',
        body: (
          <p>
            Treasury asks only for the <Code>drive.file</Code> permission. With it, Treasury can see only the files it
            created itself; nothing else in your Drive is visible to it. It also reads your Google account's name, email
            address and photo, and keeps them on this device to show them in Settings.
          </p>
        ),
      },
      {
        heading: 'What Treasury does not do',
        body: (
          <>
            <ul className="mt-2.5 list-disc pl-[22px] [&>li+li]:mt-1.5">
              <li>
                The server that runs Treasury only sends the app's files. It never receives your ledger, your Google
                tokens or your password: your browser talks to Google directly.
              </li>
              <li>No analytics, trackers or ads.</li>
              <li>No cookies other than the ones Google uses for signing in.</li>
            </ul>
            <p>
              Like any website, the server and Cloudflare, which carries its traffic, see your IP address and browser
              type in ordinary request logs. Treasury doesn't use them to identify or track you.
            </p>
          </>
        ),
      },
      {
        heading: 'How to delete everything',
        body: (
          <ol className="mt-2.5 list-decimal pl-[22px] [&>li+li]:mt-1.5">
            <li>
              In {m.nav.settings}, choose {m.auth.signOut} and leave “{m.auth.removeLocal}” ticked. Do this on every
              device you use.
            </li>
            <li>
              In Google Drive, move the <Code>.treasury</Code> folder to the trash and empty the trash.
            </li>
            <li>
              Open <TextLink href={CONNECTIONS_URL}>myaccount.google.com/connections</TextLink> (your Google Account's
              third-party connections), choose Treasury and remove its access.
            </li>
          </ol>
        ),
      },
      {
        heading: 'Contact',
        body: (
          <p>
            Questions about privacy: <TextLink href={`mailto:${PRIVACY_CONTACT_EMAIL}`}>{PRIVACY_CONTACT_EMAIL}</TextLink>.
          </p>
        ),
      },
    ],
    back: 'Back to Treasury',
  }),
  id: (m) => ({
    title: 'Privasi',
    updated: 'Terakhir diperbarui 17 Desember 2026',
    summary: [
      'Buku kas Anda hanya disimpan di perangkat Anda dan di Google Drive Anda sendiri.',
      'Server Treasury tidak pernah menerima data buku kas atau kredensial Google Anda.',
      'Tidak ada analitik dan tidak ada cookie selain milik login Google.',
    ],
    sections: [
      {
        heading: 'Di mana data Anda disimpan',
        body: (
          <p>
            Treasury menyimpan buku kas (dompet dan entri) di perangkat ini terlebih dahulu, di penyimpanan browser. Saat
            Anda online, Treasury menyinkronkan salinannya ke satu berkas di Google Drive Anda sendiri:{' '}
            <Code>.treasury/treasury-data.json</Code>. Berkas itu milik Anda: Anda bisa membuka, memindahkan, atau
            menghapusnya kapan saja.
          </p>
        ),
      },
      {
        heading: 'Akses yang diminta dari Google',
        body: (
          <p>
            Treasury hanya meminta izin <Code>drive.file</Code>. Dengan izin ini Treasury hanya bisa melihat berkas yang
            dibuatnya sendiri; berkas lain di Drive Anda tidak terlihat olehnya. Treasury juga membaca nama, alamat email,
            dan foto akun Google Anda, lalu menyimpannya di perangkat ini untuk ditampilkan di Pengaturan.
          </p>
        ),
      },
      {
        heading: 'Apa yang tidak dilakukan Treasury',
        body: (
          <>
            <ul className="mt-2.5 list-disc pl-[22px] [&>li+li]:mt-1.5">
              <li>
                Server yang menjalankan Treasury hanya mengirim berkas aplikasi. Server itu tidak pernah menerima buku
                kas, token Google, atau kata sandi Anda: browser Anda berhubungan langsung dengan Google.
              </li>
              <li>Tidak ada analitik, pelacak, atau iklan.</li>
              <li>Tidak ada cookie selain yang dipakai Google untuk proses masuk.</li>
            </ul>
            <p>
              Seperti situs web lain, server dan Cloudflare, yang menyalurkan lalu lintasnya, melihat alamat IP dan jenis
              browser Anda di log permintaan biasa. Treasury tidak memakainya untuk mengenali atau melacak Anda.
            </p>
          </>
        ),
      },
      {
        heading: 'Cara menghapus semuanya',
        body: (
          <ol className="mt-2.5 list-decimal pl-[22px] [&>li+li]:mt-1.5">
            <li>
              Di {m.nav.settings}, pilih {m.auth.signOut} dan biarkan “{m.auth.removeLocal}” tercentang. Lakukan di setiap
              perangkat yang Anda pakai.
            </li>
            <li>
              Di Google Drive, pindahkan folder <Code>.treasury</Code> ke sampah lalu kosongkan sampah.
            </li>
            <li>
              Buka <TextLink href={CONNECTIONS_URL}>myaccount.google.com/connections</TextLink> (koneksi pihak ketiga di
              Akun Google Anda), pilih Treasury, lalu hapus aksesnya.
            </li>
          </ol>
        ),
      },
      {
        heading: 'Kontak',
        body: (
          <p>
            Pertanyaan tentang privasi:{' '}
            <TextLink href={`mailto:${PRIVACY_CONTACT_EMAIL}`}>{PRIVACY_CONTACT_EMAIL}</TextLink>.
          </p>
        ),
      },
    ],
    back: 'Kembali ke Treasury',
  }),
}

/**
 * The public privacy page (DESIGN.md: long-form 16px / 1.65, measure 66ch).
 * Outside `_app`, so it needs no sign-in; Google's consent screen links here.
 * The language switch is for visitors who haven't chosen a language yet.
 */
export function PrivacyPage() {
  const { m, language } = useI18n()
  const languageId = useId()
  const text = TEXT[language](m)

  return (
    <div className="fixed inset-0 overflow-auto px-[22px] pt-[calc(8px+var(--sa-top))] pb-[calc(40px+var(--sa-bottom))]">
      {/* The switch needs its full sign-in width for "Bahasa Indonesia"; on a
          phone it takes its own row under the brand. */}
      <header className="mx-auto flex max-w-[66ch] flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1">
        <Link to="/" className="flex min-h-11 items-center gap-2.5 text-[17px] font-bold no-underline">
          <AppMark size={28} />
          {m.appName}
        </Link>
        <span id={languageId} className="sr-only">
          {m.settings.language}
        </span>
        <SlideSwitch
          labelledBy={languageId}
          value={language}
          onChange={(next) => deviceSettings.update({ language: next })}
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], lang: l }))}
          className="w-full min-[430px]:w-[264px]"
        />
      </header>

      <main className="mx-auto mt-[18px] max-w-[66ch] text-base leading-[1.65] [&_p]:mt-2.5">
        <h1 className="text-[32px] leading-[1.15] font-bold tracking-[-0.015em] text-balance">{text.title}</h1>
        <p className="mt-2! text-sm text-fg-muted">{text.updated}</p>
        <ul className="readout mt-5 mb-1.5 rounded-plate px-[18px] py-4 [&>li+li]:mt-2">
          {text.summary.map((line) => (
            <li key={line} className="flex gap-2.5">
              <Icon name="check" size={18} strokeWidth={2} className="mt-[3px] text-readout-muted" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        {text.sections.map(({ heading, body }) => (
          <section key={heading}>
            <h2 className="mt-[30px] text-xl leading-[1.3] font-bold">{heading}</h2>
            {body}
          </section>
        ))}
        <Link
          to="/"
          className="key mt-7 inline-flex min-h-12 items-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold no-underline"
        >
          <Icon name="chevLeft" size={18} strokeWidth={2} />
          {text.back}
        </Link>
      </main>
    </div>
  )
}

function Code({ children }: { children: string }) {
  return <code className="rounded-md bg-slot px-[5px] py-px font-mono text-[0.9em]">{children}</code>
}

function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      className="font-semibold underline decoration-1 underline-offset-[3px] [overflow-wrap:anywhere]"
      {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      {children}
    </a>
  )
}

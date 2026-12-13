import type { ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { WalletList } from './WalletList'

/**
 * /wallets and /wallets/$walletId. Tablets (768px and up) show the list in
 * the main column and `children` (the selected wallet, or a hint) in a 384px
 * detail pane beside it. Phones show only `children`: the index route then
 * renders the list itself.
 */
export function WalletsLayout({ children }: { children: ReactNode }) {
  const { m } = useI18n()
  return (
    // The negative margin cancels the shell's tablet bottom padding, so the pane reaches the bottom edge.
    <div className="md:-mb-8 md:grid md:min-h-dvh md:grid-cols-[minmax(0,1fr)_384px]">
      <div className="hidden min-w-0 md:block md:max-w-[760px] md:pb-8">
        <ScreenHeader title={m.nav.wallets} />
        <WalletList />
      </div>
      <div className="min-w-0 md:border-l md:border-border md:bg-panel md:shadow-[inset_1px_0_0_var(--key-shine)]">
        {children}
      </div>
    </div>
  )
}

/** /wallets: the list on phones; on tablets, a hint in the empty detail pane. */
export function WalletsIndex() {
  const { m } = useI18n()
  return (
    <>
      <div className="md:hidden">
        <ScreenHeader title={m.nav.wallets} />
        <WalletList />
      </div>
      <div className="hidden px-[22px] pt-[calc(14px+var(--sa-top)+48px)] md:block">
        <div className="readout rounded-plate px-[18px] py-[22px] text-center">
          <p className="text-[15px]">{m.wallets.selectWallet}</p>
        </div>
      </div>
    </>
  )
}

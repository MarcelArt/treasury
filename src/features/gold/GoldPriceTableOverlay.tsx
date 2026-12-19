import { useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '#/components/ui/drawer'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table'
import { AmountText } from '#/features/money/AmountText'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import type { GoldBrand, GoldPriceSnapshot } from '#/lib/gold/types'
import { buildBrandPriceTable } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { formatGoldDateTime, formatSpreadPercent, formatWeightGrams, goldBrandLabel } from './format'

export interface GoldPriceTableOverlayProps {
  brand: GoldBrand | null
  snapshot: GoldPriceSnapshot | null
  isOfflineFallback?: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Full denomination price table overlay for a selected gold brand:
 * centered `Dialog` on Tablet/Desktop (`>= 768px`) and bottom `Drawer` on Phone (`< 768px`).
 * Public market rates remain visible in Privacy mode (`allowPrivacy={false}`).
 */
export function GoldPriceTableOverlay({
  brand,
  snapshot,
  isOfflineFallback = false,
  open,
  onOpenChange,
}: GoldPriceTableOverlayProps) {
  const { m, intlLocale } = useI18n()
  const isTablet = useIsTablet()

  const rows = useMemo(() => (brand ? buildBrandPriceTable(brand, snapshot) : []), [brand, snapshot])

  if (!open || !brand) return null

  const title = m.gold.brandPriceList(goldBrandLabel(brand, m))
  const description = snapshot
    ? isOfflineFallback
      ? m.gold.offlineUpdatedAt(formatGoldDateTime(snapshot.retrievedAt, intlLocale))
      : m.gold.updatedAt(formatGoldDateTime(snapshot.retrievedAt, intlLocale))
    : m.gold.pricesUnavailable

  const content = (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.gold.weight}</TableHead>
          <TableHead className="text-right">{m.gold.buy}</TableHead>
          <TableHead className="text-right">{m.gold.buyback}</TableHead>
          <TableHead className="text-right">{m.gold.spread}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.weightKey}>
            <TableCell className="font-medium text-foreground tabular-nums">
              {formatWeightGrams(row.weightGrams, intlLocale)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {row.buyPriceHundredths > 0 ? (
                <AmountText amount={row.buyPriceHundredths} currency="IDR" allowPrivacy={false} />
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {row.buybackPriceHundredths > 0 ? (
                <AmountText amount={row.buybackPriceHundredths} currency="IDR" allowPrivacy={false} />
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
            <TableCell className="text-right text-muted-foreground tabular-nums">
              {formatSpreadPercent(row.spreadPercent, intlLocale)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )

  if (isTablet) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto p-4 sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
        </DrawerHeader>
        <div className="max-h-[70dvh] overflow-y-auto px-4 pt-1 pb-[calc(16px+var(--sa-bottom))]">{content}</div>
      </DrawerContent>
    </Drawer>
  )
}

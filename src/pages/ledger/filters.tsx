/**
 * The page's scope, behind one button: which currency the ledger is in, and whose entries
 * to show.
 *
 * // blend-gap: Blend 0.0.37 has no filter component. There is no `Filter` directory among
 * the 81 it ships, and the only filtering it owns is `DataTable`'s own — a control inside
 * each column's header dropdown, configured by `filterOptions`/`filterType` on the column
 * definition. Two things rule that out here:
 *
 *   1. It is switched off for the columns this page has. `ColumnFilter` gates on
 *      `columnConfig.supportsFiltering` (TableHeader/FilterComponents.tsx:1234), and
 *      `columnTypes.ts:303` sets that to false for `ColumnType.REACT_ELEMENT`. Every column
 *      on all three ledgers is REACT_ELEMENT, because every cell is a tag, a two-line stack
 *      or coloured money rather than a bare value. Turning on `enableFiltering` would render
 *      nothing at all.
 *   2. Currency is not a column and should not become one. It scopes the stat cards and the
 *      opening balance, not just which rows show, and as a column it would be the same value
 *      repeated down every row — the thing the Merchant cell's own comment argues against.
 *
 * So this is composed, under rule 13: PopoverV2, ButtonV2, SingleSelectV2 and TagV2, each
 * doing its own job, with Blend's `label` slot doing the labelling. Nothing here is drawn by
 * hand. If Blend ever ships a filter, this file is the one place to replace.
 */

import {
  ButtonV2,
  ButtonV2Size,
  ButtonV2Type,
  PopoverV2,
  PopoverV2Align,
  PopoverV2Size,
  SingleSelectV2,
  SingleSelectV2Size,
  SingleSelectV2Variant,
  TagV2,
  TagV2Color,
  TagV2Size,
  TagV2SubType,
  TagV2Type,
} from '@juspay/blend-design-system'
import { ListFilter } from 'lucide-react'
import { useState } from 'react'

import { CURRENCIES, CURRENCY_LABEL, DEFAULT_CURRENCY, type Currency } from './data'
import { ALL } from './ledger'

/** Every currency the ledger is kept in. No "All" — see data.ts's Currency. */
const CURRENCY_ITEMS = [
  { items: CURRENCIES.map((code) => ({ value: code, label: CURRENCY_LABEL[code] })) },
]

export function LedgerFilters({
  currency,
  onCurrency,
  merchant,
  onMerchant,
  merchantItems,
}: {
  currency: Currency
  onCurrency: (next: Currency) => void
  merchant: string
  onMerchant: (next: string) => void
  merchantItems: { items: { value: string; label: string }[] }[]
}) {
  const [open, setOpen] = useState(false)

  /**
   * What is narrowed, not what is set. The currency is always one thing, so counting it
   * would put a permanent `1` on the button and the badge would stop meaning anything —
   * only a currency that is not the one the page opens on has actually been chosen.
   */
  const active = (currency === DEFAULT_CURRENCY ? 0 : 1) + (merchant === ALL ? 0 : 1)

  return (
    <PopoverV2
      open={open}
      onOpenChange={setOpen}
      heading="Filter"
      align={PopoverV2Align.END}
      size={PopoverV2Size.MD}
      minWidth={280}
      // Below lg the header's controls are already stacked; a drawer is more room than this
      // panel needs and takes over the screen to offer two selects.
      useDrawerOnMobile={false}
      trigger={
        <ButtonV2
          buttonType={ButtonV2Type.SECONDARY}
          size={ButtonV2Size.SMALL}
          text="Filter"
          aria-label={active === 0 ? 'Filter' : `Filter, ${active} applied`}
          leftSlot={{ slot: <ListFilter size={14} /> }}
          rightSlot={
            active === 0
              ? undefined
              : {
                  slot: (
                    <TagV2
                      text={String(active)}
                      color={TagV2Color.PRIMARY}
                      type={TagV2Type.SUBTLE}
                      subType={TagV2SubType.SQUARICAL}
                      size={TagV2Size.XS}
                    />
                  ),
                }
          }
        />
      }
    >
      <div className="flex min-w-[248px] flex-col gap-4 pt-1">
        <SingleSelectV2
          label="Currency"
          placeholder="Currency"
          size={SingleSelectV2Size.SM}
          variant={SingleSelectV2Variant.CONTAINER}
          triggerDimensions={{ width: '100%' }}
          items={CURRENCY_ITEMS}
          selected={currency}
          onSelect={(next) => onCurrency(next as Currency)}
        />

        <SingleSelectV2
          label="Merchant"
          placeholder="All Merchants"
          size={SingleSelectV2Size.SM}
          variant={SingleSelectV2Variant.CONTAINER}
          triggerDimensions={{ width: '100%' }}
          items={merchantItems}
          selected={merchant}
          onSelect={onMerchant}
        />

        {/* Only once there is something to clear. A permanently disabled button in a panel
            this small is a third of its height spent saying "nothing to do". */}
        {active > 0 && (
          <ButtonV2
            buttonType={ButtonV2Type.SECONDARY}
            size={ButtonV2Size.SMALL}
            text="Clear filters"
            onClick={() => {
              onCurrency(DEFAULT_CURRENCY)
              onMerchant(ALL)
            }}
          />
        )}
      </div>
    </PopoverV2>
  )
}

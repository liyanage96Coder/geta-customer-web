/**
 * THE ONE EXCEPTION to "no money arithmetic in the browser" (brief §9): the item sheet's running
 * price is a *preview* built from the item's own prices, labelled as such, and replaced by the
 * server's figure as soon as the line is in the basket. Nothing else may import this.
 */
export function itemPreviewMinor(variantPriceMinor: bigint, addonPricesMinor: bigint[], qty: number): bigint {
  const unit = addonPricesMinor.reduce((s, a) => s + a, variantPriceMinor);
  return unit * BigInt(Math.max(1, Math.trunc(qty)));
}

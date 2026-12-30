/** What screen readers hear on a cart link: the count itself is drawn inside the trolley icon. */
export function cartLinkLabel(count: number): string {
  return count === 0 ? 'Cart, empty' : `Cart, ${count} ${count === 1 ? 'item' : 'items'}`;
}

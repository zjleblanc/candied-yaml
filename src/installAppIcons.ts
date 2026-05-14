import appIconUrl from './assets/candied_yaml.png'

function upsertLink(
  rel: string,
  attrs: Record<string, string>,
): HTMLLinkElement {
  const selector = `link[rel="${rel}"]`
  let el = document.querySelector<HTMLLinkElement>(selector)
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    document.head.appendChild(el)
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v)
  }
  return el
}

/** Point tab / home-screen icons at the bundled PNG (single source in src/assets). */
export function installAppIcons(): void {
  upsertLink('icon', { type: 'image/png', href: appIconUrl })
  upsertLink('apple-touch-icon', { href: appIconUrl })
}

export { appIconUrl }

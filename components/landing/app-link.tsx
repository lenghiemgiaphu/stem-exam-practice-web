'use client'

import { useEffect, useState } from 'react'
import { appHref } from '@/lib/app-href'

type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { route?: string }

/** Thẻ <a> trỏ vào SPA: /index.html#/<route>, giữ nguyên location.search. */
export function AppLink({ route = '', children, ...rest }: Props) {
  const [href, setHref] = useState(() => appHref(route, ''))
  useEffect(() => {
    setHref(appHref(route))
  }, [route])
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}

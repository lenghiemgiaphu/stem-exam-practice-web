// Liên kết vào SPA học tập (public/index.html). Luôn giữ nguyên query string (?ref=, ?utm_source=...)
// vì analytics.js đọc chúng. Trên server không biết query nên trả về không có query;
// component <AppLink> sẽ bổ sung location.search sau khi hydrate.
export function appHref(route = '', search?: string): string {
  const q = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const r = route.replace(/^#?\/?/, '')
  return `/index.html${q}#/${r}`
}

import type { MetadataRoute } from 'next'

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://labluyen.vercel.app'

// Chỉ liệt kê địa chỉ thật sự là một tài liệu riêng. Các trang trong SPA dùng hash (#/bank…) nên công cụ tìm kiếm
// coi là cùng một URL với /index.html; không đưa vào sơ đồ trang.
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    { url: `${SITE}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE}/index.html`, lastModified, changeFrequency: 'weekly', priority: 0.8 },
  ]
}

import { MetadataRoute } from 'next'
import { gateEnabled, homepagePublic } from '@/lib/access/config'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  // Job access gate on: lock crawlers out of everything, or everything but "/".
  if (gateEnabled()) {
    if (homepagePublic()) {
      return {
        rules: [{ userAgent: '*', allow: '/$', disallow: '/' }],
        sitemap: 'https://www.charleswclark.com/sitemap.xml',
      }
    }
    return { rules: [{ userAgent: '*', disallow: '/' }] }
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
      },
    ],
    sitemap: 'https://www.charleswclark.com/sitemap.xml',
  }
}

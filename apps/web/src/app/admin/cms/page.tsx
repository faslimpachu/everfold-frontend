import Link from 'next/link';
import { Card } from '@/components/ui/misc';
import { PageHeader } from '@/features/admin/shell';

const LINKS: [string, string, string][] = [
  ['/admin/sections', 'Homepage sections', 'Hero, collections, templates, how it works, final call to action, order and visibility'],
  ['/admin/navigation', 'Navigation', 'Header menu, header button and footer link columns'],
  ['/admin/banners', 'Banners & announcements', 'Announcement bar and promotional banners'],
  ['/admin/pages', 'Pages & policies', 'About, contact, privacy, terms, shipping, refunds'],
  ['/admin/faqs', 'FAQs', 'Questions shown on the FAQ page and homepage'],
  ['/admin/testimonials', 'Testimonials', 'Customer reviews on the homepage'],
  ['/admin/reviews', 'Product reviews', 'Approve reviews for product pages'],
  ['/admin/categories', 'Collections', 'Collection names, images, featured on homepage, visibility and SEO'],
  ['/admin/addons', 'Add-ons', 'Gift wrap, envelopes and extras'],
  ['/admin/contact-messages', 'Contact messages', 'Messages from the contact form'],
  ['/admin/newsletter', 'Newsletter subscribers', 'People who opted in to emails'],
  ['/admin/settings', 'Brand & site settings', 'Brand name, logo, colours, contact details, social links'],
];

export default function CmsHub() {
  return (
    <div>
      <PageHeader title="Content" description="Everything customers read on the storefront is managed here." />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {LINKS.map(([href, title, body]) => (
          <li key={href}>
            <Link href={href}>
              <Card className="h-full p-5 transition-shadow hover:shadow-lift">
                <p className="font-medium">{title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

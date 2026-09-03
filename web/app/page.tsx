import type { Metadata } from 'next';
import { fetchProjects, fetchPhotography, fetchPlayground, fetchSettings, fetchAbout } from '@/lib/sanity';
import { withSize, type RawCanvasItem } from '@/lib/canvasLayout';
import HomeClient from '@/components/HomeClient';

// Tell Next.js to always fetch fresh data (no caching)
export const dynamic = 'force-dynamic';

// Sample data as fallback when Sanity has no content yet
const SAMPLE_WORK: RawCanvasItem[] = [
  { id: 'terminus', slug: 'terminus', title: 'Terminus Software, Inc.', year: 2024, private: false, category: 'work' },
  { id: 'gungeon', slug: 'gungeon', title: 'Enter the Gungeon — House of the Gundead', year: 2021, private: false, category: 'work' },
  { id: 'asian-art', slug: 'asian-art', title: 'Asian Art Museum San Francisco', year: 2013, private: false, category: 'work' },
  { id: 'delivra', slug: 'delivra', title: 'Delivra', year: 2022, private: false, category: 'work' },
  { id: 'ronin', slug: 'ronin', title: 'Rónin Tactics', year: 2020, private: false, category: 'work' },
  { id: 'jlo', slug: 'jlo', title: 'JLO', year: 2018, private: false, category: 'work' },
  { id: 'blend', slug: 'blend', title: 'Blend Creative Team', year: 2017, private: false, category: 'work' },
  { id: 'pokedex', slug: 'pokedex', title: 'Pokédex 3D Pro', year: 2013, private: false, category: 'work' },
  { id: 'pokemon-bw2', slug: 'pokemon-bw2', title: 'Pokémon Black & White v2', year: 2012, private: false, category: 'work' },
  { id: 'pokemon-rumble', slug: 'pokemon-rumble', title: 'Pokémon Rumble Blast', year: 2011, private: false, category: 'work' },
  { id: 'wargaming', slug: 'wargaming', title: 'Wargaming', year: 2015, private: false, category: 'work' },
  { id: 'fieldcraft', slug: 'fieldcraft', title: 'FieldCraft Survival', year: 2023, private: false, category: 'work' },
  { id: 'skyfeeder', slug: 'skyfeeder', title: 'Skyfeeder', year: 2016, private: false, category: 'work' },
  { id: 'skycurser', slug: 'skycurser', title: 'SKYCURSER', year: 2014, private: false, category: 'work' },
];

const SAMPLE_PHOTO: RawCanvasItem[] = [
  { id: 'pixies', slug: 'pixies', title: 'Pixies — Live', year: 2023, private: false, category: 'photo' },
  { id: 'warpaint', slug: 'warpaint', title: 'Warpaint — Live', year: 2022, private: false, category: 'photo' },
  { id: 'yolatengo', slug: 'yolatengo', title: 'Yo La Tengo — Live', year: 2021, private: false, category: 'photo' },
  { id: 'huey', slug: 'huey', title: 'American Huey Museum', year: 2019, private: false, category: 'photo' },
  { id: 'jamie-rose', slug: 'jamie-rose', title: 'Jamie Rose', year: 2020, private: false, category: 'photo' },
  { id: 'sarah-green', slug: 'sarah-green', title: 'Sarah Green', year: 2019, private: false, category: 'photo' },
  { id: 'botwin', slug: 'botwin', title: 'Botwin', year: 2018, private: false, category: 'photo' },
  { id: 'ritz-theatre', slug: 'ritz-theatre', title: 'Ritz Theatre', year: 2021, private: false, category: 'photo' },
  { id: 'lugar-plaza', slug: 'lugar-plaza', title: 'Lugar Plaza', year: 2019, private: false, category: 'photo' },
  { id: 'wright-patterson', slug: 'wright-patterson', title: 'Wright-Patterson Airbase', year: 2019, private: false, category: 'photo' },
  { id: 'okinawa', slug: 'okinawa', title: 'Okinawa Americana', year: 2017, private: false, category: 'photo' },
  { id: 'tu-lam', slug: 'tu-lam', title: 'TU LAM', year: 2016, private: false, category: 'photo' },
  { id: 'reid-medical', slug: 'reid-medical', title: 'Reid Medical Center', year: 2015, private: false, category: 'photo' },
];

// Sanity descriptions can be plain strings OR Portable Text (array of blocks).
// This normalizes both to a plain string.
function normalizeDesc(desc: unknown): string | undefined {
  if (!desc) return undefined;
  if (typeof desc === 'string') return desc;
  if (Array.isArray(desc)) {
    return desc
      .filter((block: Record<string, unknown>) => block._type === 'block')
      .map((block: Record<string, unknown>) =>
        (block.children as Array<{ text?: string }>)
          ?.map((child) => child.text || '')
          .join('') || ''
      )
      .filter(Boolean)
      .join('\n\n');
  }
  return undefined;
}


const SITE_TITLE = 'Charlie Clark | Designer & Comic Book Artist';
const SITE_DESCRIPTION =
  'Charlie Clark is a senior creative designer and comic book artist. Brand, print, packaging, HTML5 ads, and motion. Currently at DemandScience.';

export async function generateMetadata(): Promise<Metadata> {
  let ogImage: string | undefined;
  try {
    const projects = await fetchProjects();
    const withCover = (projects || []).find(
      (item: { coverImageUrl?: string }) => item.coverImageUrl
    );
    ogImage = withCover?.coverImageUrl;
  } catch {
    ogImage = undefined;
  }

  return {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    alternates: {
      canonical: 'https://www.charleswclark.com',
    },
    openGraph: {
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      url: 'https://www.charleswclark.com',
      siteName: 'Charles W. Clark',
      type: 'website',
      ...(ogImage
        ? { images: [{ url: ogImage, alt: SITE_TITLE }] }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default async function Home() {
  let rawWork: RawCanvasItem[];
  let rawPhoto: RawCanvasItem[];
  let rawPlayground: RawCanvasItem[] = [];
  let settings: { sitePassword?: string; passwordEnabled?: boolean; commandModule?: Record<string, unknown> } = {};
  let aboutData: { headline?: string; bio?: string; currentRole?: string; location?: string; contactEmail?: string; coverImageUrl?: string; currentCity?: string; currentCountry?: string; timezone?: string; latitude?: string; longitude?: string; heroInitials?: string; heroName?: string; heroRoles?: string[]; heroBio?: string; heroTagline?: string; heroAvailability?: string } | null = null;

  try {
    const [projects, photography, playgroundItems, siteSettings, about] = await Promise.all([
      fetchProjects(),
      fetchPhotography(),
      fetchPlayground(),
      fetchSettings(),
      fetchAbout(),
    ]);
    aboutData = about;

    rawWork = projects.length > 0
      ? projects.map((p: Record<string, unknown>) => ({ ...p, desc: normalizeDesc(p.desc), category: 'work' as const }))
      : SAMPLE_WORK;

    rawPhoto = photography.length > 0
      ? photography.map((p: Record<string, unknown>) => ({ ...p, desc: normalizeDesc(p.desc), category: 'photo' as const }))
      : SAMPLE_PHOTO;

    rawPlayground = (playgroundItems || []).map((p: Record<string, unknown>) => ({
      ...p,
      desc: normalizeDesc(p.desc),
      category: 'playground' as const,
    }));

    settings = siteSettings || {};
  } catch {
    // Sanity not connected yet — use sample data
    rawWork = SAMPLE_WORK;
    rawPhoto = SAMPLE_PHOTO;
  }

  const work = withSize(rawWork);
  const photo = withSize(rawPhoto);
  const playground = withSize(rawPlayground);

  const allItems = [...rawWork, ...rawPhoto, ...rawPlayground];

  return (
    <>
      <HomeClient
        work={work}
        photo={photo}
        playground={playground}
        sitePassword={settings.sitePassword}
        passwordEnabled={settings.passwordEnabled}
        commandModule={settings.commandModule}
        aboutData={aboutData}
      />

      {/* Hidden but crawlable content for SEO — visible to search engines and AI crawlers */}
      <div
        className="sr-only"
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          padding: 0,
          margin: '-1px',
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          borderWidth: 0,
        }}
      >
        <h1>Charlie Clark — designer and comic book artist</h1>
        <p>
          Charlie Clark is a senior creative designer and comic book artist
          at DemandScience. Brand, print, packaging, HTML5 ads, and motion.
          Based in Indianapolis. Not the UK motion director at charlie-clark.com.
        </p>

        <section aria-label="Work">
          <h2>Selected Work</h2>
          <ul>
            {allItems
              .filter((item) => item.category === 'work')
              .map((item) => (
                <li key={item.id}>
                  <a href={`/work/${item.slug}`}>
                    <strong>{item.title}</strong> ({item.year})
                    {item.client && <> — {item.client}</>}
                    {item.desc && <> — {item.desc}</>}
                  </a>
                </li>
              ))}
          </ul>
        </section>

        <section aria-label="Photography">
          <h2>Photography</h2>
          <ul>
            {allItems
              .filter((item) => item.category === 'photo')
              .map((item) => (
                <li key={item.id}>
                  <a href={`/photo/${item.slug}`}>
                    <strong>{item.title}</strong> ({item.year})
                    {item.desc && <> — {item.desc}</>}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </>
  );
}

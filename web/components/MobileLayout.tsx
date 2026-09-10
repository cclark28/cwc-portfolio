'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { SizedCanvasItem } from '@/lib/canvasLayout';
import ProjectDetailModal from '@/components/ProjectDetailModal';
import InfoModal from '@/components/InfoModal';
import PasswordGateModal, { isUnlocked, setUnlocked } from '@/components/PasswordGateModal';
import type { AboutData } from '@/components/HomeClient';

interface MobileLayoutProps {
  work: SizedCanvasItem[];
  photo: SizedCanvasItem[];
  playground?: SizedCanvasItem[];
  sitePassword?: string;
  passwordEnabled?: boolean;
  aboutData?: AboutData | null;
}

function itemHref(item: SizedCanvasItem) {
  return item.category === 'photo' ? `/photo/${item.slug}` : `/work/${item.slug}`;
}

function byYearDesc(items: SizedCanvasItem[]) {
  return [...items].sort((a, b) => (b.year || 0) - (a.year || 0));
}

export default function MobileLayout({
  work,
  photo,
  playground = [],
  sitePassword,
  passwordEnabled,
  aboutData,
}: MobileLayoutProps) {
  void playground; // keep prop + Sanity data; hidden on mobile
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SizedCanvasItem | null>(null);
  const [passwordItem, setPasswordItem] = useState<SizedCanvasItem | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const headline = aboutData?.headline || 'Aloha';
  const bio = aboutData?.bio || "Hi I'm Charlie.";
  const currentRole = aboutData?.currentRole || 'Senior Creative Designer, currently at DemandScience';
  const location = aboutData?.location || 'Based in the United States';
  const availability = aboutData?.heroAvailability?.trim() || '';
  const email = aboutData?.contactEmail || 'charlieclark@gmail.com';

  const workItems = byYearDesc(work);
  const photoItems = byYearDesc(photo);

  const needsGate = (item: SizedCanvasItem) =>
    Boolean(item.private && passwordEnabled && sitePassword && !isUnlocked());

  const handlePrivateClick = (item: SizedCanvasItem) => {
    if (needsGate(item)) {
      setPasswordItem(item);
    } else {
      setSelectedItem(item);
    }
  };

  return (
    <div style={{ minHeight: 'var(--app-height)', background: '#FAFAFB', paddingTop: 'env(safe-area-inset-top)', paddingRight: 'env(safe-area-inset-right)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)' }}>
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          height: 56,
          background: '#FAFAFB',
          borderBottom: '1px solid #E5E4E6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
        }}
      >
        <span style={{ font: '700 0.9375rem var(--font-grotesk)', letterSpacing: '0.02em' }}>CLARK</span>
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#18181B" strokeWidth={1.8}>
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </button>
      </div>

      <div style={{ padding: '40px 20px 96px' }}>
        <section id="section-info" aria-label="Info">
          <h1
            style={{
              font: '700 2.25rem/1.1 var(--font-grotesk)',
              color: '#18181B',
              letterSpacing: '-0.03em',
              margin: '0 0 20px',
            }}
          >
            {headline}
          </h1>
          {bio && (
            <p
              style={{
                font: '400 1.0625rem/1.6 var(--font-grotesk)',
                color: '#18181B',
                margin: '0 0 28px',
                maxWidth: 520,
              }}
            >
              {bio}
            </p>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
            {currentRole && (
              <p style={{ font: '500 0.9375rem/1.4 var(--font-grotesk)', color: '#18181B', margin: 0 }}>
                {currentRole}
              </p>
            )}
            {location && (
              <p style={{ font: '400 0.875rem/1.4 var(--font-grotesk)', color: '#58565D', margin: 0 }}>
                {location}
              </p>
            )}
            {availability && (
              <p style={{ font: '400 0.875rem/1.4 var(--font-grotesk)', color: '#58565D', margin: 0 }}>
                {availability}
              </p>
            )}
          </div>
          {email && (
            <a
              href={`mailto:${email}`}
              style={{
                display: 'inline-block',
                marginTop: 20,
                font: '500 0.9375rem var(--font-grotesk)',
                color: '#4D80E6',
                textDecoration: 'none',
              }}
            >
              {email}
            </a>
          )}
        </section>

        <div style={{ height: 56 }} />

        <section id="section-work">
          <h2
            style={{
              font: '700 0.6875rem var(--font-mono)',
              color: '#86858C',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              margin: '0 0 20px',
            }}
          >
            Work
          </h2>
          <CardColumn
            items={workItems}
            needsGate={needsGate}
            onPrivateClick={handlePrivateClick}
          />
        </section>

        {photoItems.length > 0 && (
          <>
            <div style={{ height: 56 }} />
            <section id="section-photo">
              <h2
                style={{
                  font: '700 0.6875rem var(--font-mono)',
                  color: '#86858C',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  margin: '0 0 20px',
                }}
              >
                Photography
              </h2>
              <CardColumn
                items={photoItems}
                needsGate={needsGate}
                onPrivateClick={handlePrivateClick}
              />
            </section>
          </>
        )}
      </div>

      {menuOpen && (
        <>
          <div
            onClick={() => setMenuOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(24,24,27,0.3)', zIndex: 100 }}
          />
          <div
            style={{
              position: 'fixed',
              top: 0,
              right: 0,
              bottom: 0,
              width: 'min(300px, 80vw)',
              background: '#FFFFFF',
              zIndex: 101,
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              boxShadow: '-10px 0 30px rgba(24,24,27,0.08)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
              <button
                className="close-btn"
                onClick={() => setMenuOpen(false)}
                aria-label="Close"
                style={{
                  height: 28,
                  background: '#ECEBEE',
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  padding: '0 10px 0 8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  color: '#58565D',
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
                <span style={{ font: '500 0.5625rem var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Close
                </span>
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <CategoryPill
                label="Work"
                onClick={() => {
                  setMenuOpen(false);
                  setTimeout(() => document.getElementById('section-work')?.scrollIntoView({ behavior: 'smooth' }), 150);
                }}
              />
              {photoItems.length > 0 && (
                <CategoryPill
                  label="Photography"
                  onClick={() => {
                    setMenuOpen(false);
                    setTimeout(() => document.getElementById('section-photo')?.scrollIntoView({ behavior: 'smooth' }), 150);
                  }}
                />
              )}
            </div>
            <DrawerLink
              label="Info"
              onClick={() => {
                setMenuOpen(false);
                setTimeout(() => document.getElementById('section-info')?.scrollIntoView({ behavior: 'smooth' }), 150);
              }}
            />
            <DrawerLink
              label="Contact"
              onClick={() => {
                setMenuOpen(false);
                setShowInfo(true);
              }}
            />
            <div style={{ marginTop: 'auto' }}>
              <a
                href={`mailto:${email}`}
                style={{ font: '500 0.875rem var(--font-grotesk)', color: '#4D80E6', textDecoration: 'none' }}
              >
                Say hello &rarr;
              </a>
            </div>
          </div>
        </>
      )}

      {showInfo && <InfoModal onClose={() => setShowInfo(false)} aboutData={aboutData} />}
      {selectedItem && <ProjectDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />}
      {passwordItem && (
        <PasswordGateModal
          item={passwordItem}
          sitePassword={sitePassword}
          onClose={() => setPasswordItem(null)}
          onUnlocked={() => {
            setUnlocked();
            const item = passwordItem;
            setPasswordItem(null);
            window.location.href = itemHref(item);
          }}
        />
      )}
      {/* Playground remains in Sanity + desktop canvas; omitted on mobile so a greyed list does not clutter. */}
    </div>
  );
}

function CardColumn({
  items,
  needsGate,
  onPrivateClick,
}: {
  items: SizedCanvasItem[];
  needsGate: (item: SizedCanvasItem) => boolean;
  onPrivateClick: (item: SizedCanvasItem) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      {items.map((item) => {
        const gated = needsGate(item);
        const inner = (
          <>
            <div
              style={{
                width: '100%',
                aspectRatio: '16 / 10',
                background: '#ECEBEE',
                overflow: 'hidden',
                borderRadius: 4,
              }}
            >
              {item.coverImageUrl ? (
                <Image
                  src={item.coverImageUrl}
                  alt={item.title}
                  width={800}
                  height={500}
                  sizes="100vw"
                  loading="lazy"
                  placeholder="empty"
                  unoptimized={/\.(gif|svg)(?:$|\?)/i.test(item.coverImageUrl || "")}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : null}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 12,
              }}
            >
              <span
                style={{
                  font: '500 1rem/1.3 var(--font-grotesk)',
                  color: '#18181B',
                }}
              >
                {item.title}
              </span>
              {item.year ? (
                <span
                  style={{
                    font: '400 0.75rem var(--font-mono)',
                    color: '#9B9AA0',
                    flexShrink: 0,
                  }}
                >
                  {item.year}
                </span>
              ) : null}
            </div>
          </>
        );

        if (gated || item.private) {
          return (
            <button
              key={item.id}
              onClick={() => onPrivateClick(item)}
              style={{
                display: 'block',
                width: '100%',
                background: 'none',
                border: 'none',
                padding: 0,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {inner}
            </button>
          );
        }

        return (
          <Link
            key={item.id}
            href={itemHref(item)}
            style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
          >
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

function CategoryPill({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: '#ECEBEE',
        border: 'none',
        cursor: 'pointer',
        font: '500 0.6875rem var(--font-mono)',
        color: '#18181B',
        padding: '6px 14px',
        borderRadius: 9999,
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
      }}
    >
      {label}
    </button>
  );
}

function DrawerLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        font: '500 1rem var(--font-grotesk)',
        color: '#18181B',
        padding: '10px 0',
        textAlign: 'left',
        borderBottom: '1px solid #F0EFF1',
      }}
    >
      {label}
    </button>
  );
}

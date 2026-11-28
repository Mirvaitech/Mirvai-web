import React, { useId, useRef, useState } from 'react';
import {
  categoryLabel,
  formatCardLocation,
  formatListingPrice,
  HomeListing,
  parseVideoEmbed,
  resolveListingGallery,
  truncateDescription,
} from '../lib/courtyardReview';
import { listingPricePair, shortPropertyTitle } from '../lib/listingPresentation';
import type { UsdRateState } from '../lib/listingPresentation';

interface PropertyCardProps {
  item: HomeListing;
  isExpanded: boolean;
  onToggleExpand: (id: string) => void;
  onOpenProperty: (id: string, startWithVideo?: boolean) => void;
  compact?: boolean;
  websiteRate?: UsdRateState;
}

function ListingPhotoGallery({ photos, title, badge, onWatchVideo }: {
  photos: ReturnType<typeof resolveListingGallery>;
  title: string;
  badge: string;
  onWatchVideo?: () => void;
}) {
  const trackId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const mediaCount = photos.length + (onWatchVideo ? 1 : 0);
  const lastIndex = mediaCount - 1;
  const current = Math.min(photoIndex, lastIndex);

  const goToPhoto = (index: number) => {
    const track = trackRef.current;
    if (!track || index < 0 || index > lastIndex) return;
    track.scrollTo({ left: track.clientWidth * index });
  };

  return (
    <div className="listing-gallery" role="group" aria-label={`Property gallery for ${title}`}>
      <div
        className="listing-gallery-track"
        id={trackId}
        ref={trackRef}
        tabIndex={0}
        aria-label="Property media. Use the left and right arrow keys to browse."
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth) {
            setPhotoIndex(Math.min(lastIndex, Math.max(0, Math.round(scrollLeft / clientWidth))));
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          goToPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
        }}
      >
        {photos.map((photo) => (
          <img key={photo.src} src={photo.src} alt={photo.alt} width={1050} height={700}
            loading="lazy" decoding="async" draggable={false} />
        ))}
        {onWatchVideo && (
          <button type="button" className="listing-gallery-video" onClick={onWatchVideo}>
            <span aria-hidden="true">▶</span> Watch video walkthrough
          </button>
        )}
      </div>
      <span className="luxury-card-status">{badge}</span>
      <button type="button" className="listing-gallery-arrow listing-gallery-prev"
        aria-label={`Previous photo of ${title}`} aria-controls={trackId}
        aria-disabled={current === 0} onClick={() => goToPhoto(current - 1)}>
        <span aria-hidden="true">‹</span>
      </button>
      <button type="button" className="listing-gallery-arrow listing-gallery-next"
        aria-label={`Next photo of ${title}`} aria-controls={trackId}
        aria-disabled={current === lastIndex} onClick={() => goToPhoto(current + 1)}>
        <span aria-hidden="true">›</span>
      </button>
      <span className="listing-gallery-counter" aria-live="polite" aria-atomic="true">
        {current + 1} / {mediaCount}
      </span>
    </div>
  );
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  item,
  isExpanded,
  onToggleExpand,
  onOpenProperty,
  compact = false,
  websiteRate,
}) => {
  const descriptionId = useId();
  const photos = resolveListingGallery(item);
  const art = photos[0];
  const hasVideo = Boolean(websiteRate && parseVideoEmbed(item.videoUrl));
  const isOffPlan = /\boff[\s_\-‑–]*plan\b/i.test(
    `${item.type} ${item.status ?? ''} ${item.name}`
  );
  const badgeText = websiteRate && isOffPlan
    ? 'OFF-PLAN'
    : !item.status || item.status === 'Available'
      ? 'FOR SALE'
      : item.status.toUpperCase();
  const { preview, truncated } = truncateDescription(
    item.description,
    compact ? 46 : 66
  );
  const features = (item.features || []).slice(0, 4);
  const allFeatures = item.features || [];
  const title = websiteRate ? shortPropertyTitle(item) : item.name;
  const prices = websiteRate ? listingPricePair(item.price, item.currency, websiteRate) : null;
  const hasOmoleStory = Boolean(websiteRate) &&
    /\bomole[\s-]*(?:phase[\s-]*)?(?:2|ii)\b/i.test(`${item.locale} ${item.name}`) &&
    /\b4[\s-]*bedroom semi-detached(?: triplex)?\b/i.test(title) &&
    (/\btriplex\b/i.test(item.name) || (item.price === 550000000 && item.currency !== 'USD'));


  return (
    <article className={`luxury-card ${compact ? 'is-compact' : ''}`}>
      <div className="luxury-card-media-wrap">
        {websiteRate && (photos.length > 1 || hasVideo) ? (
          <ListingPhotoGallery photos={photos} title={title} badge={badgeText}
            onWatchVideo={hasVideo ? () => onOpenProperty(item.id, true) : undefined} />
        ) : (
          <button
            type="button"
            className="luxury-card-media"
            aria-label={`View ${item.name}`}
            onClick={() => onOpenProperty(item.id)}
          >
            {art ? (
              <img
                loading="lazy"
                src={art.src}
                alt={art.alt}
                width={1050}
                height={700}
              />
            ) : (
              <span className="image-placeholder">
                <svg aria-hidden="true">
                  <use href="#i-home" />
                </svg>{' '}
                Property preview
              </span>
            )}
            <span className="luxury-card-status">{badgeText}</span>
          </button>
        )}
      </div>

      <div className="luxury-card-body">
        {!websiteRate && <p className="luxury-card-kicker">{categoryLabel(item.type).toUpperCase()}</p>}

        <h3 className="luxury-card-title">
          <button type="button" onClick={() => onOpenProperty(item.id)}>
            {title}
          </button>
        </h3>

        <p className="luxury-card-location">{item.publicLocation ?? formatCardLocation(item.locale)}</p>

        {prices ? (
          <div className="luxury-card-price">
            <span>{prices.naira}</span>
            {prices.dollars && <span className="luxury-card-price-secondary">{prices.dollars}</span>}
          </div>
        ) : (
          <p className="luxury-card-price">{formatListingPrice(item.price, item.currency)}</p>
        )}

        {websiteRate ? (
          <div className="luxury-card-desc">
            <button
              type="button"
              className="luxury-card-desc-link"
              aria-expanded={isExpanded}
              aria-controls={descriptionId}
              onClick={() => onToggleExpand(item.id)}
            >
              {isExpanded ? 'Hide description' : 'View description'}
            </button>
            <div className="luxury-card-expanded" id={descriptionId} hidden={!isExpanded}>
              {title !== item.name && <p>{item.name}</p>}
              {item.description && <p>{item.description}</p>}
              {allFeatures.length > 0 && (
                <ul className="luxury-card-features" aria-label="Property highlights">
                  {allFeatures.map((feat, idx) => (
                    <li key={`${item.id}-feat-${idx}`}>{feat}</li>
                  ))}
                </ul>
              )}
              {!item.description && allFeatures.length === 0 && title === item.name && (
                <p>No description has been added yet.</p>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="luxury-card-desc">
              <p>
                {isExpanded || !truncated ? item.description : preview}{' '}
                <button
                  type="button"
                  className="luxury-card-desc-link"
                  aria-expanded={isExpanded}
                  onClick={() => onToggleExpand(item.id)}
                >
                  {isExpanded ? 'Show less' : 'View full description'}
                </button>
              </p>
            </div>
            {features.length > 0 && (
              <ul className="luxury-card-features" aria-label="Property highlights">
                {features.map((feat, idx) => (
                  <li key={`${item.id}-feat-${idx}`}>{feat}</li>
                ))}
              </ul>
            )}
          </>
        )}

        {hasOmoleStory && (
          <div className="luxury-card-desc">
            <a className="luxury-card-desc-link" href="/omole-preview.html">
              Explore the Omole triplex
            </a>
          </div>
        )}

        <button
          type="button"
          className="luxury-card-cta"
          onClick={() => onOpenProperty(item.id)}
        >
          View Details
        </button>
      </div>
    </article>
  );
};

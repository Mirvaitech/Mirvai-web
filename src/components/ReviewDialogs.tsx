import React, { useEffect, useRef, useState } from 'react';
import {
  BASED_IN_OPTIONS,
  BUDGET_OPTIONS,
  buildWhatsAppUrl,
  categories,
  categoryLabel,
  EnquiryPayload,
  formatListingPrice,
  homeById,
  HomeListing,
  LAGOS_LOCATION_SUGGESTIONS,
  parseVideoEmbed,
  resolveListingGallery,
  SurfaceView,
  TIMELINE_OPTIONS,
  WHATSAPP_DISPLAY,
} from '../lib/courtyardReview';
import { listingPricePair } from '../lib/listingPresentation';
import type { UsdRateState } from '../lib/listingPresentation';

export type ActiveModal =
  | { type: 'property'; id: string; startWithVideo?: boolean }
  | { type: 'form'; kind: 'viewing' | 'enquire'; id?: string }
  | { type: 'submitted'; kind?: 'viewing' | 'enquire' }
  | { type: 'about' }
  | null;

interface ReviewDialogsProps {
  menuOpen: boolean;
  activeModal: ActiveModal;
  showWebsitePrices: boolean;
  showAppLinks: boolean;
  usdRate: UsdRateState;
  listings: HomeListing[];
  savedIds: string[];
  toastMessage: string | null;
  onCloseMenu: () => void;
  onBrowseProperties: () => void;
  onMenuFilterSelect: (categoryId: string) => void;
  onOpenAboutFromMenu: () => void;
  onCloseModal: () => void;
  onToggleSave: (propertyId: string) => void;
  onOpenForm: (kind: 'viewing' | 'enquire', propertyId?: string) => void;
  onSubmitForm: (
    kind: 'viewing' | 'enquire',
    summary: string,
    propertyId?: string,
    extra?: EnquiryPayload
  ) => void;
  onGoEnquiries: () => void;
  onNavigateView: (view: SurfaceView) => void;
}

export const ReviewDialogs: React.FC<ReviewDialogsProps> = ({
  menuOpen,
  activeModal,
  showWebsitePrices,
  showAppLinks,
  usdRate,
  listings,
  savedIds,
  toastMessage,
  onCloseMenu,
  onBrowseProperties,
  onMenuFilterSelect,
  onOpenAboutFromMenu,
  onCloseModal,
  onToggleSave,
  onOpenForm,
  onSubmitForm,
  onGoEnquiries,
  onNavigateView,
}) => {
  const drawerRef = useRef<HTMLDialogElement>(null);
  const modalRef = useRef<HTMLDialogElement>(null);
  const photoTouch = useRef<{ x: number; y: number } | null>(null);

  const [enqLocation, setEnqLocation] = useState('');
  const [enqTimeline, setEnqTimeline] = useState<string>(TIMELINE_OPTIONS[1]);
  const [enqType, setEnqType] = useState<string>('Not sure yet');
  const [enqBudget, setEnqBudget] = useState<string>(BUDGET_OPTIONS[0]);
  const [enqName, setEnqName] = useState('');
  const [enqContact, setEnqContact] = useState('');
  const [enqBasedIn, setEnqBasedIn] = useState<string>(BASED_IN_OPTIONS[0]);
  const [enqNotes, setEnqNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    if (menuOpen && !drawer.open) {
      drawer.showModal();
    } else if (!menuOpen && drawer.open) {
      drawer.close();
    }
  }, [menuOpen]);

  useEffect(() => {
    const modal = modalRef.current;
    if (!modal) return;
    if (activeModal) {
      if (activeModal.type === 'property') {
        const property = homeById(activeModal.id, listings);
        setActiveMediaIdx(activeModal.startWithVideo && property ? resolveListingGallery(property).length : 0);
      }
      if (activeModal.type === 'form') {
        const item = homeById(activeModal.id, listings);
        setEnqLocation(item ? `${item.locale}, Lagos ${item.area}` : '');
        setEnqTimeline(TIMELINE_OPTIONS[1]);
        setEnqType(item ? categoryLabel(item.type) : 'Not sure yet');
        setEnqBudget(BUDGET_OPTIONS[0]);
        setEnqName('');
        setEnqContact('');
        setEnqBasedIn(BASED_IN_OPTIONS[0]);
        setEnqNotes('');
        setFormError(null);
      }
      modal.scrollTop = 0;
      if (!modal.open) {
        modal.showModal();
      }
    } else if (modal.open) {
      modal.close();
    }
  }, [activeModal, listings]);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (activeModal?.type !== 'form') return;

    if (activeModal.kind === 'viewing') {
      const formData = new FormData(e.currentTarget);
      const timeline = String(formData.get('when') ?? '');
      const channel = String(formData.get('channel') ?? '');
      const clientName = String(formData.get('clientName') ?? '').trim();
      const clientContact = String(formData.get('clientContact') ?? '').trim();
      const location = String(formData.get('location') ?? enqLocation).trim();
      if (showWebsitePrices && (!clientName || !clientContact || !location)) {
        setFormError('Please enter the property or area, your name, and a WhatsApp number or email.');
        return;
      }
      onSubmitForm('viewing', [channel, timeline].join(' · '), activeModal.id, {
        location: location || undefined,
        timeline,
        clientName: clientName || undefined,
        clientContact: clientContact || undefined,
      });
      return;
    }

    const cleanLocation = enqLocation.trim();
    const cleanName = enqName.trim();
    const cleanContact = enqContact.trim();
    if (!cleanLocation || !cleanName || !cleanContact) {
      setFormError('Please enter your preferred location, name, and phone or email.');
      return;
    }

    const summaryParts = [
      cleanLocation,
      enqType,
      enqTimeline,
      enqBudget,
    ];
    if (enqNotes.trim()) summaryParts.push(enqNotes.trim());

    onSubmitForm('enquire', summaryParts.join(' · '), activeModal.id, {
      location: cleanLocation,
      timeline: enqTimeline,
      propertyType: enqType,
      budget: enqBudget,
      clientName: cleanName,
      clientContact: cleanContact,
      basedIn: enqBasedIn,
      notes: enqNotes.trim() || undefined,
    });
  };

  const renderModalContent = () => {
    if (!activeModal) return null;

    if (activeModal.type === 'property') {
      const item = homeById(activeModal.id, listings);
      if (!item) return null;
      const prices = showWebsitePrices ? listingPricePair(item.price, item.currency, usdRate) : null;
      const isSaved = savedIds.includes(item.id);
      const isOffPlan = /\boff[\s_\-‑–]*plan\b/i.test(
        `${item.type} ${item.status ?? ''} ${item.name}`
      );
      const gallery = resolveListingGallery(item);
      const video = parseVideoEmbed(item.videoUrl);
      const slides: Array<
        | { kind: 'image'; src: string; alt: string }
        | { kind: 'video'; src: string; mode: 'video' | 'embed'; poster?: string }
      > = gallery.map((img) => ({ kind: 'image', src: img.src, alt: img.alt }));

      if (video) {
        slides.push({
          kind: 'video',
          src: video.src,
          mode: video.kind,
          poster: gallery[0]?.src,
        });
      }

      const safeIdx = slides.length > 0 ? Math.min(activeMediaIdx, slides.length - 1) : 0;
      const currentSlide = slides[safeIdx];
      const photoFirst = showWebsitePrices && slides.length > 0;
      const moveMedia = (step: number) => {
        setActiveMediaIdx((safeIdx + step + slides.length) % slides.length);
      };
      const heading = (
        <>
            <h2 id="modal-title">{item.name}</h2>
            <p className="eyebrow">
              {categoryLabel(item.type)} / {item.publicLocation ?? `${item.locale} · Lagos ${item.area}`}
            </p>
        </>
      );

      return (
        <div className={photoFirst ? 'property-editorial' : undefined}>
          {!photoFirst && heading}
          {slides.length > 0 && currentSlide && (
            <div className="property-media">
              <div className="media-stage">
                {currentSlide.kind === 'image' ? (
                  <img
                    className="property-photo"
                    src={currentSlide.src}
                    alt={currentSlide.alt}
                    width={1050}
                    height={700}
                    draggable={false}
                    onTouchStart={photoFirst && slides.length > 1 ? (event) => {
                      const touch = event.touches[0];
                      photoTouch.current = event.touches.length === 1 && touch
                        ? { x: touch.clientX, y: touch.clientY } : null;
                    } : undefined}
                    onTouchCancel={() => { photoTouch.current = null; }}
                    onTouchEnd={photoFirst && slides.length > 1 ? (event) => {
                      const start = photoTouch.current;
                      photoTouch.current = null;
                      const touch = event.changedTouches[0];
                      if (!start || !touch) return;
                      const x = touch.clientX - start.x;
                      const y = touch.clientY - start.y;
                      if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y) * 1.4) {
                        moveMedia(x < 0 ? 1 : -1);
                      }
                    } : undefined}
                  />
                ) : currentSlide.mode === 'embed' ? (
                  <iframe
                    className="property-video-frame"
                    src={currentSlide.src}
                    title={`${item.name} video walkthrough`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video
                    key={currentSlide.src}
                    className="property-video"
                    src={currentSlide.src}
                    poster={currentSlide.poster}
                    controls
                    playsInline
                    preload="metadata"
                  />
                )}

                {slides.length > 1 && (
                  <div className="media-bar">
                    <span className="media-counter">
                      {currentSlide.kind === 'video'
                        ? 'Video walkthrough'
                        : `Photo ${safeIdx + 1} of ${gallery.length}`}
                    </span>
                    <div className="media-nav-buttons">
                      <button
                        type="button"
                        className="media-nav-btn"
                        aria-label="Previous media"
                        onClick={() => moveMedia(-1)}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="media-nav-btn"
                        aria-label="Next media"
                        onClick={() => moveMedia(1)}
                      >
                        →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {slides.length > 1 && (
                <div className="media-thumbs" role="tablist" aria-label="Property gallery">
                  {slides.map((slide, idx) => (
                    <button
                      key={`${slide.kind}-${slide.src}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={safeIdx === idx}
                      className={`media-thumb ${safeIdx === idx ? 'is-active' : ''}`}
                      onClick={() => setActiveMediaIdx(idx)}
                      aria-label={
                        slide.kind === 'video'
                          ? 'Play property video'
                          : `Show photo ${idx + 1}`
                      }
                    >
                      {slide.kind === 'image' ? (
                        <img src={slide.src} alt="" loading="lazy" />
                      ) : (
                        <span className="media-thumb-video">
                          <span aria-hidden="true">▶</span>
                          <small>Video</small>
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className={photoFirst ? 'property-editorial-copy' : undefined}>
            {photoFirst && heading}
            {showWebsitePrices && isOffPlan && gallery.length > 0 && (
              <p>Off-plan images may include architectural renders.</p>
            )}

            {prices ? (
              <div className="modal-dual-price">
                <strong>{prices.naira}</strong>
                {prices.dollars && <span className="secondary-price">{prices.dollars}</span>}
                <span>{item.status || 'Available'}{item.beds ? ` · ${item.beds} bedrooms` : ''}</span>
              </div>
            ) : (
              <p>
                <strong>{formatListingPrice(item.price, item.currency)}</strong> ·{' '}
                {item.status || 'Available'}
                {item.beds ? ` · ${item.beds} bedrooms` : ''}
              </p>
            )}
            <p>{item.description}</p>
            {item.features && item.features.length > 0 && (
              <ul className="modal-features-list" aria-label="Property features">
                {item.features.map((feat, idx) => (
                  <li key={`${item.id}-mfeat-${idx}`}>{feat}</li>
                ))}
              </ul>
            )}
            <div className="actions">
              <button
                type="button"
                className="button primary"
                onClick={() => onOpenForm('viewing', item.id)}
              >
                Request a viewing
              </button>
              <button
                type="button"
                className="button outline"
                onClick={() => onOpenForm('enquire', item.id)}
              >
                Enquire
              </button>
              <button
                type="button"
                className="button outline"
                aria-pressed={isSaved}
                onClick={() => onToggleSave(item.id)}
              >
                <svg aria-hidden="true">
                  <use href="#i-saved" />
                </svg>
                {isSaved ? 'Saved · remove' : 'Save home'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (activeModal.type === 'form') {
      const item = homeById(activeModal.id, listings);
      const heading = activeModal.kind === 'viewing'
        ? showWebsitePrices ? 'Book an Inspection' : 'Request a viewing'
        : 'Make an enquiry';
      const whatsappHref = buildWhatsAppUrl({
        propertyName: item?.name,
        location: enqLocation,
        propertyType: enqType,
        timeline: enqTimeline,
      });

      return (
        <>
          <h2 id="modal-title">{heading}</h2>
          {item && (
            <p>
              {item.name} · {item.locale}
            </p>
          )}

          {activeModal.kind === 'viewing' ? (
            <>
              <p>
                Choose an in-person inspection or a video walkthrough. MIRVAI will contact you to
                confirm availability and timing.
              </p>
              <form
                id="request-form"
                key={`viewing-${activeModal.id || 'general'}`}
                onSubmit={handleFormSubmit}
              >
                <div className="form-grid">
                  {showWebsitePrices && (
                    <>
                      {!item && (
                        <label>
                          Property or preferred area
                          <input name="location" required placeholder="e.g. Omole Phase 2" />
                        </label>
                      )}
                      <label>
                        Your name
                        <input name="clientName" autoComplete="name" required />
                      </label>
                      <label>
                        WhatsApp number or email
                        <input name="clientContact" required />
                      </label>
                    </>
                  )}
                  <label>
                    Viewing type
                    <select name="channel" defaultValue="Video walkthrough">
                      <option>Video walkthrough</option>
                      <option>In-person viewing</option>
                    </select>
                  </label>
                  <label>
                    Preferred time
                    <select name="when" defaultValue="Weekday morning">
                      <option>Weekday morning</option>
                      <option>Weekday afternoon</option>
                      <option>Saturday morning</option>
                    </select>
                  </label>
                </div>
                {showWebsitePrices && formError && <p role="alert">{formError}</p>}
                <div className="form-actions">
                  <button type="submit" className="button primary">
                    {showWebsitePrices ? 'Request inspection' : 'Request viewing'}{' '}
                    <svg aria-hidden="true">
                      <use href="#i-arrow" />
                    </svg>
                  </button>
                  <a
                    className="button whatsapp-button"
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp {WHATSAPP_DISPLAY} ↗
                  </a>
                </div>
              </form>
            </>
          ) : (
            <>
              <p>
                Share your preferred location, timeline, and requirements, or message our advisory
                desk directly on WhatsApp.
              </p>
              <form
                id="request-form"
                key={`enquire-${activeModal.id || 'general'}`}
                onSubmit={handleFormSubmit}
                noValidate
              >
                <div className="form-grid">
                  <label>
                    Preferred location / area *
                    <input
                      name="location"
                      type="text"
                      list="lagos-locations"
                      required
                      value={enqLocation}
                      onChange={(e) => setEnqLocation(e.target.value)}
                      placeholder="e.g. Lekki Phase 1, Ikoyi, Ikeja…"
                    />
                    <datalist id="lagos-locations">
                      {LAGOS_LOCATION_SUGGESTIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </label>

                  <label>
                    How soon are you buying?
                    <select
                      name="timeline"
                      value={enqTimeline}
                      onChange={(e) => setEnqTimeline(e.target.value)}
                    >
                      {TIMELINE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Property type
                    <select
                      name="propertyType"
                      value={enqType}
                      onChange={(e) => setEnqType(e.target.value)}
                    >
                      <option value="Not sure yet">Not sure yet</option>
                      {categories.map(([, label]) => (
                        <option key={label} value={label}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Budget range
                    <select
                      name="budget"
                      value={enqBudget}
                      onChange={(e) => setEnqBudget(e.target.value)}
                    >
                      {BUDGET_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Your name *
                    <input
                      name="name"
                      type="text"
                      required
                      value={enqName}
                      onChange={(e) => setEnqName(e.target.value)}
                      placeholder="Full name"
                    />
                  </label>

                  <label>
                    Phone or email *
                    <input
                      name="contact"
                      type="text"
                      required
                      value={enqContact}
                      onChange={(e) => setEnqContact(e.target.value)}
                      placeholder="WhatsApp number or email"
                    />
                  </label>

                  <label className="span">
                    Where are you based?
                    <select
                      name="basedIn"
                      value={enqBasedIn}
                      onChange={(e) => setEnqBasedIn(e.target.value)}
                    >
                      {BASED_IN_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="span">
                    Requirements / notes (optional)
                    <textarea
                      name="notes"
                      rows={2}
                      value={enqNotes}
                      onChange={(e) => setEnqNotes(e.target.value)}
                      placeholder="Bedrooms, purpose (home or investment), or specific questions"
                    />
                  </label>
                </div>

                {formError && <p className="form-error">{formError}</p>}

                <div className="form-actions">
                  <button type="submit" className="button primary">
                    Send enquiry{' '}
                    <svg aria-hidden="true">
                      <use href="#i-arrow" />
                    </svg>
                  </button>

                  <a
                    className="button whatsapp-button"
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp {WHATSAPP_DISPLAY} ↗
                  </a>
                </div>
              </form>
            </>
          )}
        </>
      );
    }

    if (activeModal.type === 'about') {
      return (
        <>
          <h2 id="modal-title">About MIRVAI</h2>
          <p>
            We work with a network of property developers across Lagos State, helping buyers in
            Lagos, elsewhere in Nigeria, and abroad find homes and land on the Mainland and Island.
          </p>
          <p>
            Tell us where you’d like to buy and what you’d like to spend. We’ll help you narrow
            the search and arrange an in-person inspection or a video walkthrough when you’re
            ready to take a closer look.
          </p>
          <p><strong>Find. Grow. Invest.</strong></p>
          <button type="button" className="button primary" onClick={() => onOpenForm('viewing')}>
            Book an Inspection
          </button>
        </>
      );
    }

    if (activeModal.type === 'submitted') {
      const isInspection = showWebsitePrices && activeModal.kind === 'viewing';
      return (
        <>
          <h2 id="modal-title">{isInspection ? 'Inspection requested.' : 'Enquiry submitted.'}</h2>
          <p>
            {showAppLinks
              ? 'Your request has been logged for the MIRVAI team and is available inside Enquiries.'
              : 'Your request has been logged for the MIRVAI team.'}
          </p>
          <div className="form-actions">
            {showAppLinks && (
              <button type="button" className="button primary" onClick={onGoEnquiries}>
                Open App Enquiries{' '}
                <svg aria-hidden="true">
                  <use href="#i-arrow" />
                </svg>
              </button>
            )}
            <a
              className="button whatsapp-button"
              href={buildWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp {WHATSAPP_DISPLAY} ↗
            </a>
          </div>
        </>
      );
    }

    return null;
  };

  return (
    <>
      <dialog
        id="menu-panel"
        ref={drawerRef}
        className="drawer"
        aria-labelledby="menu-title"
        onClose={onCloseMenu}
      >
        <div className="dialog-top">
          <span className="eyebrow" id="menu-title">
            MIRVAI / MENU
          </span>
          <button
            type="button"
            className="icon-button"
            onClick={onCloseMenu}
            aria-label="Close menu"
          >
            <svg aria-hidden="true">
              <use href="#i-close" />
            </svg>
          </button>
        </div>

        <nav aria-label="MIRVAI navigation">
          <button type="button" className="menu-main" onClick={onBrowseProperties}>
            The Lagos Collection{' '}
            <svg aria-hidden="true">
              <use href="#i-arrow" />
            </svg>
          </button>

          <details className="menu-categories">
            <summary>Browse property types</summary>
            <div id="menu-types">
              {categories.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="menu-link"
                  onClick={() => onMenuFilterSelect(id)}
                >
                  {label}
                  <svg aria-hidden="true">
                    <use href="#i-arrow" />
                  </svg>
                </button>
              ))}
            </div>
          </details>

          {showWebsitePrices && (
            <>
              <button type="button" className="menu-link" onClick={onOpenAboutFromMenu}>
                About MIRVAI
                <svg aria-hidden="true"><use href="#i-arrow" /></svg>
              </button>
              <button type="button" className="menu-link" onClick={() => onOpenForm('viewing')}>
                Book an Inspection
                <svg aria-hidden="true"><use href="#i-arrow" /></svg>
              </button>
            </>
          )}

          {showAppLinks && (
            <button
              type="button"
              className="menu-link"
              onClick={() => {
                onCloseMenu();
                onNavigateView('app');
              }}
            >
              Client App
              <svg aria-hidden="true">
                <use href="#i-arrow" />
              </svg>
            </button>
          )}
          <div className="menu-legal" role="group" aria-label="Legal and account information">
            <button
              type="button"
              className="menu-link"
              onClick={() => {
                onCloseMenu();
                onNavigateView('terms');
              }}
            >
              Terms of Service
              <svg aria-hidden="true">
                <use href="#i-arrow" />
              </svg>
            </button>

            <button
              type="button"
              className="menu-link"
              onClick={() => {
                onCloseMenu();
                onNavigateView('privacy');
              }}
            >
              Privacy Policy
              <svg aria-hidden="true">
                <use href="#i-arrow" />
              </svg>
            </button>

            <button
              type="button"
              className="menu-link"
              onClick={() => {
                onCloseMenu();
                onNavigateView('delete');
              }}
            >
              Delete Account &amp; Data
              <svg aria-hidden="true">
                <use href="#i-arrow" />
              </svg>
            </button>
          </div>
        </nav>
      </dialog>

      <dialog
        id="modal"
        ref={modalRef}
        className={showWebsitePrices && activeModal?.type === 'property' ? 'modal modal-property' : 'modal'}
        aria-labelledby="modal-title"
        onClose={onCloseModal}
      >
        <div className="dialog-top">
          <span className="eyebrow">{activeModal?.type === 'about' ? 'MIRVAI' : 'MIRVAI / ENQUIRY'}</span>
          <button
            type="button"
            className="icon-button"
            onClick={onCloseModal}
            aria-label="Close dialog"
          >
            <svg aria-hidden="true">
              <use href="#i-close" />
            </svg>
          </button>
        </div>
        <div id="modal-body">{renderModalContent()}</div>
      </dialog>

      <div className="toast" id="toast" role="status" aria-live="polite" hidden={!toastMessage}>
        {toastMessage}
      </div>
    </>
  );
};

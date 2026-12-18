import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DoorOpen,
  Download,
  ExternalLink,
  Flower2,
  ImagePlus,
  Lock,
  MailOpen,
  Music2,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Smartphone,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  CeremonyEvent,
  CustomerOrder,
  EventTypeId,
  InvitationData,
  PaymentRequest,
  RevealStyle,
  ThemeId,
  UpiCheckoutDraft,
  VideoMusicTrackId,
} from '../types';
import {
  EVENT_PRESETS,
  LUXURY_THEMES,
  SAMPLE_PHOTOS,
  STOREFRONT_TEMPLATES,
  createInviteFromPreset,
  createInviteFromTemplate,
} from '../data/presets';
import { buildInviteShareUrl } from '../config';
import {
  buildHostWhatsAppMessage,
  buildWhatsAppShareUrl,
  compressCouplePhotoToBase64,
  compressImageToBase64,
  downloadWhatsAppQrPoster,
  loadRecoverySession,
  resolveRevealStyle,
  sanitizeSlug,
  saveRecoverySession,
} from '../utils/inviteTools';
import {
  fetchInvitationBySlug,
  saveInvitation,
  subscribeInvitation,
  subscribePaymentRequest,
} from '../services/db';
import { InvitationRenderer } from './InvitationRenderer';
import { UnlockPaymentModal } from './UnlockPaymentModal';
import { UpiCheckoutModal } from './UpiCheckoutModal';
import { MyInviteModal } from './MyInviteModal';
import { StorefrontGallery } from './StorefrontGallery';
import { HeaderLanguagePill } from './LanguageWelcomeModal';
import { useLanguage } from '../i18n/LanguageContext';
import { SoundtrackSelector } from './SoundtrackSelector';
import { SOUNDTRACKS, getVideoMusicTrack } from '../data/videoInvites';
import { sharedSoundtrackPreview } from '../utils/soundtrackPreviewPlayer';

function resolveWebsiteSoundtrackId(invite: InvitationData): VideoMusicTrackId {
  if (
    invite.backgroundMusicId &&
    SOUNDTRACKS.some((tr) => tr.id === invite.backgroundMusicId)
  ) {
    return invite.backgroundMusicId;
  }
  const label = (invite.backgroundMusic || '').toLowerCase();
  const exact = SOUNDTRACKS.find((tr) => tr.name.toLowerCase() === label);
  if (exact) return exact.id;
  if (label.includes('shehnai') || label.includes('sitar')) return 'track-1';
  if (label.includes('flute') || label.includes('raga')) return 'track-3';
  if (label.includes('sangeet') || label.includes('celebration')) return 'track-4';
  if (label.includes('vadyam') || label.includes('thavil')) return 'track-5';
  if (label.includes('veena') || label.includes('tanpura')) return 'track-6';
  if (label.includes('shankha') || label.includes('chime')) return 'track-7';
  return 'track-2';
}

type StudioView = 'gallery' | 'builder';
type StudioStep = 'presets' | 'details' | 'timeline' | 'gallery' | 'publish';

interface CreatorStudioProps {
  onOpenGuestView: (slug: string) => void;
  onOpenAdmin: () => void;
}

const STEP_TABS: { id: StudioStep; number: string; label: string }[] = [
  { id: 'presets', number: '01', label: 'Presets & Theme' },
  { id: 'details', number: '02', label: 'Couple & Details' },
  { id: 'timeline', number: '03', label: 'Ceremony Timeline' },
  { id: 'gallery', number: '04', label: 'Photo Gallery' },
  { id: 'publish', number: '05', label: 'Publish & Share' },
];

export const CreatorStudio: React.FC<CreatorStudioProps> = ({
  onOpenGuestView,
  onOpenAdmin,
}) => {
  const { t } = useLanguage();
  const [studioView, setStudioView] = useState<StudioView>('gallery');
  const [invite, setInvite] = useState<InvitationData>(() =>
    createInviteFromTemplate('gilded-night')
  );
  const [activeStep, setActiveStep] = useState<StudioStep>('presets');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [revealKey, setRevealKey] = useState(0);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingCouplePhoto, setUploadingCouplePhoto] = useState(false);
  const [couplePhotoKb, setCouplePhotoKb] = useState<number | null>(null);
  const [couplePhotoError, setCouplePhotoError] = useState<string | null>(null);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [showMyInviteModal, setShowMyInviteModal] = useState(false);
  const [activeCheckoutDraft, setActiveCheckoutDraft] = useState<UpiCheckoutDraft | null>(null);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [trackedUtr, setTrackedUtr] = useState<string | null>(() => loadRecoverySession()?.utr ?? null);
  const [trackedRequest, setTrackedRequest] = useState<PaymentRequest | null>(null);
  const [restoredFromStorage, setRestoredFromStorage] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedInviteMsg, setCopiedInviteMsg] = useState(false);

  // 5-tap stealth Admin Portal trigger on header brand logo
  const logoTapsRef = useRef<number[]>([]);
  const handleLogoTap = () => {
    const now = Date.now();
    const recent = logoTapsRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    logoTapsRef.current = recent;
    if (recent.length >= 5) {
      logoTapsRef.current = [];
      onOpenAdmin();
    }
  };

  // Auto-restore user's previously saved invite & UTR from localStorage on mount
  useEffect(() => {
    const saved = loadRecoverySession();
    if (!saved?.slug) return;
    let cancelled = false;

    fetchInvitationBySlug(saved.slug)
      .then((remote) => {
        if (cancelled || !remote) return;
        setInvite(remote);
        setRestoredFromStorage(true);
        if (saved.utr) {
          setTrackedUtr(saved.utr);
        }
      })
      .catch(() => {
        // Keep default preset if offline
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to live payment request approval status if a UTR was submitted
  useEffect(() => {
    if (!trackedUtr) {
      setTrackedRequest(null);
      return;
    }
    const unsub = subscribePaymentRequest(trackedUtr, (req) => {
      setTrackedRequest(req);
    });
    return () => unsub();
  }, [trackedUtr]);

  // Subscribe to live unlock status & RSVPs for the active slug
  useEffect(() => {
    if (!invite.slug) return;
    const unsub = subscribeInvitation(invite.slug, (remote) => {
      if (!remote) return;
      setInvite((prev) => {
        if (prev.slug !== remote.slug) return prev;
        return {
          ...prev,
          isUnlocked: remote.isUnlocked,
          tier: remote.tier,
          rsvps: remote.rsvps,
          blessings: remote.blessings,
        };
      });
    });
    return () => unsub();
  }, [invite.slug]);

  // Stop any sample soundtrack preview when leaving Step 1 or opening checkout/my-invite modals
  useEffect(() => {
    if (
      studioView !== 'builder' ||
      activeStep !== 'presets' ||
      showUnlockModal ||
      showMyInviteModal ||
      activeCheckoutDraft !== null
    ) {
      sharedSoundtrackPreview.stop();
    }
  }, [studioView, activeStep, showUnlockModal, showMyInviteModal, activeCheckoutDraft]);

  const handleReplayReveal = () => {
    if (previewScrollRef.current) {
      previewScrollRef.current.scrollTop = 0;
    }
    setRevealKey((k) => k + 1);
  };

  const handleCustomizeTemplate = (templateId: string, swatchId?: string) => {
    const next = createInviteFromTemplate(templateId, swatchId);
    setInvite(next);
    setCouplePhotoKb(null);
    setCouplePhotoError(null);
    setStudioView('builder');
    setActiveStep('details');
    setMobilePane('editor');
    setSavedNotice(null);
    handleReplayReveal();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBlankBuilder = () => {
    setStudioView('builder');
    setActiveStep('presets');
    setMobilePane('editor');
    handleReplayReveal();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPreset = (presetId: EventTypeId) => {
    const next = createInviteFromPreset(presetId);
    setInvite(next);
    setCouplePhotoKb(null);
    handleReplayReveal();
    setSavedNotice(null);
  };

  const handleSelectTheme = (theme: ThemeId) => {
    const matchedTemplate = STOREFRONT_TEMPLATES.find((t) => t.theme === theme);
    setInvite((prev) => ({
      ...prev,
      theme,
      eventType: matchedTemplate?.eventType ?? prev.eventType,
      templateId: matchedTemplate?.id,
      tier: matchedTemplate?.recommendedTier ?? prev.tier,
      revealStyle: matchedTemplate?.revealStyle ?? prev.revealStyle,
      enableEnvelopeReveal: matchedTemplate ? true : prev.enableEnvelopeReveal,
      colorSwatchId: undefined,
      customPalette: undefined,
    }));
    handleReplayReveal();
  };

  const handleSelectRevealStyle = (style: RevealStyle) => {
    setInvite((prev) => ({
      ...prev,
      revealStyle: style,
      enableEnvelopeReveal: style !== 'none',
    }));
    handleReplayReveal();
  };

  const handleCouplePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCouplePhotoError(null);
    setUploadingCouplePhoto(true);
    try {
      const { dataUrl, sizeKb } = await compressCouplePhotoToBase64(file, 600, 0.72, 120 * 1024);
      setInvite((prev) => ({ ...prev, couplePhoto: dataUrl }));
      setCouplePhotoKb(sizeKb);
    } catch (err) {
      setCouplePhotoError(err instanceof Error ? err.message : 'Could not optimize couple photo.');
    } finally {
      setUploadingCouplePhoto(false);
      e.target.value = '';
    }
  };

  const handleRemoveCouplePhoto = () => {
    setInvite((prev) => ({ ...prev, couplePhoto: undefined }));
    setCouplePhotoKb(null);
    setCouplePhotoError(null);
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    const clean = sanitizeSlug(invite.slug) || `event-${Date.now().toString(36)}`;
    const updated: InvitationData = { ...invite, slug: clean, updatedAt: Date.now() };
    setInvite(updated);
    setSaving(true);
    try {
      await saveInvitation(updated);
      saveRecoverySession({
        slug: clean,
        coupleNames: updated.coupleNames,
      });
      setSavedNotice(`Saved to invites/${clean}`);
      setTimeout(() => setSavedNotice(null), 3200);
      return true;
    } catch {
      setSavedNotice('Could not save draft. Please try again.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPublishModal = async () => {
    await handleSaveDraft();
    setShowUnlockModal(true);
  };

  const handleOpenLiveGuest = async () => {
    const ok = await handleSaveDraft();
    if (ok) {
      const clean = sanitizeSlug(invite.slug) || invite.slug;
      onOpenGuestView(clean);
    }
  };

  const handleAddCeremony = () => {
    const newCeremony: CeremonyEvent = {
      id: `c-${Date.now()}`,
      title: 'Celebration Dinner',
      date: invite.mainDateTime.split('T')[0] || '',
      time: '07:00 PM',
      venueName: 'Grand Courtyard Pavilion',
      venueAddress: invite.mainCity,
      mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(invite.mainCity || 'India')}`,
    };
    setInvite((prev) => ({ ...prev, ceremonies: [...prev.ceremonies, newCeremony] }));
  };

  const handleUpdateCeremony = (index: number, patch: Partial<CeremonyEvent>) => {
    setInvite((prev) => {
      const next = [...prev.ceremonies];
      next[index] = { ...next[index], ...patch };
      return { ...prev, ceremonies: next };
    });
  };

  const handleRemoveCeremony = (index: number) => {
    setInvite((prev) => ({
      ...prev,
      ceremonies: prev.ceremonies.filter((_, i) => i !== index),
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoError(null);

    const remaining = 4 - invite.photos.length;
    if (remaining <= 0) {
      setPhotoError('You can include up to 4 photos in the gallery.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const selected = Array.from(files).slice(0, remaining);
      const compressedList: string[] = [];
      for (const file of selected) {
        const b64 = await compressImageToBase64(file, 840, 0.72);
        compressedList.push(b64);
      }
      setInvite((prev) => ({
        ...prev,
        photos: [...prev.photos, ...compressedList].slice(0, 4),
      }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Photo compression failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (index: number) => {
    setInvite((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleAddSamplePhoto = (url: string) => {
    if (invite.photos.includes(url) || invite.photos.length >= 4) return;
    setInvite((prev) => ({ ...prev, photos: [...prev.photos, url].slice(0, 4) }));
  };

  const handleCopyShareLink = async () => {
    const url = buildInviteShareUrl(invite.slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyInviteMessage = async () => {
    try {
      await navigator.clipboard.writeText(buildHostWhatsAppMessage(invite));
      setCopiedInviteMsg(true);
      setTimeout(() => setCopiedInviteMsg(false), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  const shareUrl = buildInviteShareUrl(invite.slug);

  const builderLabels = (() => {
    if (invite.eventType === 'housewarming') {
      return {
        step2Heading: '02. Host Family, Puja Details & New Home Link',
        headerLineLabel: 'Ceremony Title',
        headerLinePlaceholder: 'Shubh Griha Pravesh · Housewarming',
        namesLabel: 'Host / Family Name',
        namesPlaceholder: 'e.g. The Sharma Family',
        parentsLabel: 'Family Members / Warmly Invited By',
        parentsPlaceholder: 'e.g. Smt. Kavita & Shri Rajesh Sharma with Aarav & Diya',
        taglineLabel: 'New Home Blessing / Invitation Quote',
        taglinePlaceholder: 'With gratitude in our hearts, we invite you to bless our new home...',
        dateTimeLabel: 'Puja Muhurat Date & Time (Countdown)',
        cityLabel: 'New Home City',
        cityPlaceholder: 'e.g. Bengaluru, Karnataka',
        dressCodeLabel: 'Dress Code / Note (Optional)',
        dressCodePlaceholder: 'e.g. Traditional Festive Attire',
        slugPlaceholder: 'sharma-griha-pravesh',
        portraitLabel: 'Framed Home / Family Photo (Optional)',
        rsvpOffCopy: 'Displays cleanly as a Blessings for Our New Home Wall.',
        step3Heading: '03. Puja Muhurat, Bhoj Time & New Home Map',
        step3Subtitle: 'Set your Vastu Puja Muhurat, Bhoj / Lunch timing, and New Home Google Maps Pin.',
        eventNameLabel: 'Puja Muhurat / Bhoj Title',
        eventTimePlaceholder: '09:15 AM (Muhurat) / 12:30 PM (Bhoj)',
        venueNameLabel: 'New Home / Residence Name',
        addressLabel: 'New Home Address & Locality',
        mapsLabel: 'New Home Google Maps Pin Link',
        invocations: [
          { label: '॥ श्री गणेशाय नमः ॥', val: '॥ श्री गणेशाय नमः ॥' },
          { label: '॥ शुभ गृह प्रवेश ॥', val: '॥ शुभ गृह प्रवेश ॥' },
          { label: 'ॐ श्री गणेशाय नमः', val: 'ॐ श्री गणेशाय नमः' },
          { label: 'Clear', val: '' },
        ],
      };
    }
    if (invite.eventType === 'baby-shower') {
      return {
        step2Heading: '02. Parents-to-Be, Ceremony Title & Custom URL',
        headerLineLabel: 'Ceremony Title',
        headerLinePlaceholder: 'Godh Bharai · Seemant Sanskar',
        namesLabel: 'Parents-to-Be Names',
        namesPlaceholder: 'e.g. Priya & Rohan',
        parentsLabel: 'Hosted By / Family Names',
        parentsPlaceholder: 'e.g. Hosted with love by the Verma & Nair Families',
        taglineLabel: 'Blessings Note for Mom-to-Be',
        taglinePlaceholder: 'Two tiny feet are on their way — join us to shower blessings...',
        dateTimeLabel: 'Godh Bharai Date & Time (Countdown)',
        cityLabel: 'City / Location',
        cityPlaceholder: 'e.g. Pune, Maharashtra',
        dressCodeLabel: 'Theme / Dress Code (Optional)',
        dressCodePlaceholder: 'e.g. Soft Pastels, Blush & Ivory',
        slugPlaceholder: 'priya-rohan-godh-bharai',
        portraitLabel: 'Framed Parents-to-Be Photo (Optional)',
        rsvpOffCopy: 'Displays cleanly as a Blessings for Mom-to-Be Wall (Name + Blessing).',
        step3Heading: '03. Godh Bharai Schedule & Venue Map',
        step3Subtitle: 'Add Seemant Sanskar, Blessings Ceremony, High Tea, or Lunch timings.',
        eventNameLabel: 'Ceremony Name',
        eventTimePlaceholder: '11:00 AM',
        venueNameLabel: 'Venue Name',
        addressLabel: 'Locality / Address',
        mapsLabel: 'Google Maps Link',
        invocations: [
          { label: '॥ श्री गणेशाय नमः ॥', val: '॥ श्री गणेशाय नमः ॥' },
          { label: '॥ शुभ गोद भराई ॥', val: '॥ शुभ गोद भराई ॥' },
          { label: 'Clear', val: '' },
        ],
      };
    }
    if (invite.eventType === 'birthday') {
      return {
        step2Heading: '02. Celebrant Milestone, Dress Code & Custom URL',
        headerLineLabel: 'Milestone / Celebration Subtitle',
        headerLinePlaceholder: 'Turning One · First Birthday / Celebrating 30 Years',
        namesLabel: 'Celebrant Name & Milestone',
        namesPlaceholder: "e.g. Aarav's 1st Birthday",
        parentsLabel: 'Hosted By / Parents Names',
        parentsPlaceholder: 'e.g. Hosted with joy by Meera & Siddharth',
        taglineLabel: 'Birthday Invitation Note',
        taglinePlaceholder: 'Twelve months of giggles and golden memories — come celebrate...',
        dateTimeLabel: 'Party & Cake Cutting Date & Time',
        cityLabel: 'City / Location',
        cityPlaceholder: 'e.g. Mumbai, Maharashtra',
        dressCodeLabel: 'Theme / Dress Code',
        dressCodePlaceholder: 'e.g. Pastel Sky, Buttercream & Gold',
        slugPlaceholder: 'aarav-turns-one',
        portraitLabel: 'Framed Celebrant Portrait (Optional)',
        rsvpOffCopy: 'Displays cleanly as a Birthday Wishes Wall (Name + Wish).',
        step3Heading: '03. Party & Cake Cutting Schedule',
        step3Subtitle: 'Add Playtime, Cake Cutting, Dinner, or Soirée timings and venue maps.',
        eventNameLabel: 'Party / Cake Cutting Activity',
        eventTimePlaceholder: '06:30 PM',
        venueNameLabel: 'Party Venue Name',
        addressLabel: 'Locality / Address',
        mapsLabel: 'Google Maps Link',
        invocations: [
          { label: '✨ Make a Wish ✨', val: '✨ Make a Wish ✨' },
          { label: '॥ शुभ जन्मदिन ॥', val: '॥ शुभ जन्मदिन ॥' },
          { label: 'Clear', val: '' },
        ],
      };
    }
    return {
      step2Heading: '02. Host Names, Quote & Custom URL',
      headerLineLabel: 'Header Invitation Line',
      headerLinePlaceholder: 'With the Blessings of Our Families',
      namesLabel: 'Host / Couple Names',
      namesPlaceholder: 'e.g. Rahul & Ananya',
      parentsLabel: 'Parents / Family Names',
      parentsPlaceholder: 'Smt. & Shri ... · Smt. & Shri ...',
      taglineLabel: 'Main Tagline / Invitation Quote',
      taglinePlaceholder: 'Two souls, one sacred promise...',
      dateTimeLabel: 'Main Ceremony Date & Time (Countdown)',
      cityLabel: 'City / Destination',
      cityPlaceholder: 'e.g. Jaipur, Rajasthan',
      dressCodeLabel: 'Dress Code (Optional)',
      dressCodePlaceholder: 'e.g. Traditional Silk & Heritage',
      slugPlaceholder: 'rahul-weds-ananya',
      portraitLabel: 'Framed Couple Photo (Optional)',
      rsvpOffCopy: 'Displays cleanly as a Blessings & Wishes Wall (Name + Blessing only).',
      step3Heading: '03. Sub-Events & Venue Maps',
      step3Subtitle: 'Add Mehendi, Haldi, Muhurtham, Reception, or any milestone schedule.',
      eventNameLabel: 'Ceremony Name',
      eventTimePlaceholder: '10:30 AM',
      venueNameLabel: 'Venue Name',
      addressLabel: 'Locality / Address',
      mapsLabel: 'Google Maps Link',
      invocations: [
        { label: '॥ श्री गणेशाय नमः ॥', val: '॥ श्री गणेशाय नमः ॥' },
        { label: '॥ शुभ विवाह ॥', val: '॥ शुभ विवाह ॥' },
        { label: 'ॐ श्री गणेशाय नमः', val: 'ॐ श्री गणेशाय नमः' },
        { label: 'Clear', val: '' },
      ],
    };
  })();

  return (
    <div className="min-h-screen atelier-canvas text-[#2C1810] flex flex-col">
      {/* Slim Single-Line Editorial Top Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/94 backdrop-blur-md border-b border-[#E8DFD3]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-12 sm:h-14 flex items-center justify-between gap-3">
          {/* Left: Serif Wordmark (5 rapid taps opens Admin Portal) */}
          <button
            type="button"
            onClick={handleLogoTap}
            className="font-serif text-[19px] sm:text-[25px] font-medium tracking-tight text-[#2C1810] whitespace-nowrap shrink-0 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A0E17] rounded"
          >
            InviteCraft Pro
          </button>

          {/* Right: Slim Single-Line Inline Navigation + Compact 6-Language Switcher Pill */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2.5 sm:gap-6 text-[11.5px] sm:text-sm font-medium text-[#6B5C52] shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                setStudioView('gallery');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[#2C1810] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                studioView === 'gallery'
                  ? 'text-[#4A0E17] underline underline-offset-4 sm:underline-offset-8 decoration-[#4A0E17]/70'
                  : ''
              }`}
            >
              {t.nav.collection}
            </button>

            <button
              type="button"
              onClick={() => setStudioView('builder')}
              className={`hover:text-[#2C1810] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                studioView === 'builder'
                  ? 'text-[#4A0E17] underline underline-offset-4 sm:underline-offset-8 decoration-[#4A0E17]/70'
                  : ''
              }`}
            >
              {t.nav.builder}
            </button>

            <button
              type="button"
              onClick={() => setShowMyInviteModal(true)}
              className="hover:text-[#2C1810] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.myInvite}
            </button>

            <HeaderLanguagePill />

            {studioView === 'builder' && (
              <button
                type="button"
                onClick={handleOpenPublishModal}
                className="hidden sm:inline-flex min-h-[34px] px-4 py-1 rounded-full bg-[#4A0E17] hover:bg-[#5E1420] text-[#FAF7F2] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {invite.isUnlocked ? t.nav.shareQr : t.nav.publish}
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main
        className={`flex-1 w-full mx-auto max-w-7xl ${
          studioView === 'gallery'
            ? 'px-3 sm:px-6 lg:px-8 py-3 sm:py-7 space-y-5'
            : 'px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8'
        }`}
      >
        {/* Unlocked Host Confirmation & Live Approval Status Banner */}
        {(trackedUtr || invite.isUnlocked || (restoredFromStorage && invite.isUnlocked)) && (
          <section className="rounded-2xl border border-[#DFD2C0] bg-[#F4ECE1] px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              {invite.isUnlocked ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <Clock className="w-5 h-5 text-[#9A7228] shrink-0 mt-0.5 sm:mt-0" />
              )}
              <div className="text-xs leading-relaxed min-w-0">
                <p className="font-semibold text-[#2C1810] truncate">
                  {invite.isUnlocked
                    ? `${invite.coupleNames} — Approved & Unlocked`
                    : trackedRequest?.status === 'rejected'
                      ? `Order ${invite.slug} — UTR Verification Rejected`
                      : `${invite.coupleNames} — Payment Pending Live Approval`}
                </p>
                <p className="text-[#6E5F54] truncate">
                  Slug: <span className="font-mono text-[#4A0E17]">{invite.slug}</span>
                  {trackedUtr && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">UTR {trackedUtr}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {invite.isUnlocked ? (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={buildWhatsAppShareUrl(invite)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-4 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#5E1420] transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleCopyInviteMessage}
                  className="min-h-[38px] px-3.5 rounded-full border border-[#D4C5B2] bg-white/80 hover:bg-white text-xs font-medium text-[#2C1810] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedInviteMsg ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      Message Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#8A6522]" />
                      Copy Message
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMyInviteModal(true)}
                  className="min-h-[38px] px-3.5 rounded-full border border-[#4A0E17]/30 text-xs font-medium text-[#4A0E17] hover:bg-[#4A0E17]/6 transition-colors whitespace-nowrap cursor-pointer"
                >
                  QR &amp; Link
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowMyInviteModal(true)}
                className="min-h-[38px] px-4 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-xs font-medium hover:bg-[#5E1420] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check Live Status
              </button>
            )}
          </section>
        )}

        {studioView === 'gallery' ? (
          <StorefrontGallery
            onCustomizeTemplate={handleCustomizeTemplate}
            onOpenBlankBuilder={handleOpenBlankBuilder}
            onProceedToPayment={(draft) => setActiveCheckoutDraft(draft)}
          />
        ) : (
          <>
            {/* Editorial Builder Intro + Mobile Pane Switcher */}
            <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#E8DFD3]">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setStudioView('gallery');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="font-medium text-[#4A0E17] hover:underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Collection
                  </button>
                  <span className="text-[#C8BCB0]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#6E5F54]">
                    Free Live Customizer — Pay via UPI only when publishing
                  </span>
                </div>
                <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#2C1810] leading-[1.08]">
                  Personalize your invitation live.
                </h1>
                <p className="text-sm text-[#6E5F54] leading-relaxed">
                  Edit couple names, functions, venues, sound chime, and an optional portrait. Test
                  the interactive reveal freely before publishing your final link.
                </p>
              </div>

              {/* Mobile Editor / Live Preview Segmented Toggle */}
              <div className="flex lg:hidden items-center gap-1 p-1 rounded-full bg-[#F1EAE0] border border-[#E2D8CA] w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setMobilePane('editor')}
                  className={`flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                    mobilePane === 'editor'
                      ? 'bg-[#4A0E17] text-[#FAF7F2]'
                      : 'text-[#66584E] hover:text-[#2C1810]'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Customize
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('preview')}
                  className={`flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                    mobilePane === 'preview'
                      ? 'bg-[#4A0E17] text-[#FAF7F2]'
                      : 'text-[#66584E] hover:text-[#2C1810]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  Live Preview
                </button>
              </div>
            </section>

            {/* Two-Column Split: Step-by-Step Customizer + Interactive Phone Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* LEFT PANE: Step-by-Step Customizer */}
              <div
                className={`lg:col-span-7 space-y-6 ${
                  mobilePane === 'preview' ? 'hidden lg:block' : 'block'
                }`}
              >
                {/* Interactive Stepper Bar */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 thin-scrollbar">
                  {STEP_TABS.map((tab) => {
                    const active = activeStep === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveStep(tab.id)}
                        className={`min-h-[40px] px-3.5 py-2 rounded-full border text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#4A0E17] border-[#4A0E17] text-[#FAF7F2]'
                            : 'bg-white/80 border-[#E3D9CB] text-[#6B5C52] hover:border-[#B38632] hover:text-[#2C1810]'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] ${
                            active ? 'text-[#E5C88B]' : 'text-[#9A7A42]'
                          }`}
                        >
                          {tab.number}
                        </span>
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Step Card Surface */}
                <div className="atelier-card rounded-2xl p-5 sm:p-7 space-y-7">
                  {/* STEP 1: PRESETS, THEMES & OPENING REVEALS */}
                  {activeStep === 'presets' && (
                    <div className="space-y-8">
                      <div className="space-y-3">
                        <div>
                          <h2 className="font-serif text-2xl font-medium text-[#2C1810]">
                            01. Choose Event Type Preset
                          </h2>
                          <p className="text-xs text-[#75675C] mt-0.5">
                            Starts your invite with curated ceremony timelines and authentic
                            wording.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {EVENT_PRESETS.map((preset) => {
                            const selected = invite.eventType === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleSelectPreset(preset.id)}
                                className={`min-h-[56px] px-4 py-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                  selected
                                    ? 'bg-[#FAF4EA] border-[#4A0E17] text-[#2C1810]'
                                    : 'bg-[#FAF7F2]/60 border-[#E5DBD0] text-[#4E4138] hover:border-[#B38632]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium truncate">{preset.label}</p>
                                  <p className="text-[11px] text-[#847569]">{preset.category}</p>
                                </div>
                                {selected && <Check className="w-4 h-4 text-[#4A0E17] shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-3 pt-6 border-t border-[#ECE4D8]">
                        <div>
                          <h2 className="font-serif text-2xl font-medium text-[#2C1810]">
                            Select Luxury Visual Theme
                          </h2>
                          <p className="text-xs text-[#75675C] mt-0.5">
                            Switch color palettes, bespoke SVG motifs, and editorial typography
                            live.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {LUXURY_THEMES.map((theme) => {
                            const selected = invite.theme === theme.id;
                            return (
                              <button
                                key={theme.id}
                                type="button"
                                onClick={() => handleSelectTheme(theme.id)}
                                className={`p-4 rounded-xl border text-left space-y-2.5 transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-[#FAF4EA] border-[#4A0E17]'
                                    : 'bg-[#FAF7F2]/60 border-[#E5DBD0] hover:border-[#B38632]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-serif text-xl font-medium text-[#2C1810]">
                                    {theme.name}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {theme.swatches.map((hex) => (
                                      <span
                                        key={hex}
                                        className="w-4 h-4 rounded-full border border-black/15"
                                        style={{ backgroundColor: hex }}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <p className="text-xs text-[#75675C] leading-snug">
                                  {theme.subtitle}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Opening Reveal Style Selector */}
                      <div className="space-y-3 pt-6 border-t border-[#ECE4D8]">
                        <div>
                          <h3 className="font-serif text-xl font-medium text-[#2C1810]">
                            Interactive Tap-to-Open Reveal
                          </h3>
                          <p className="text-xs text-[#75675C] mt-0.5">
                            Choose how the invitation greets guests when they tap open your link.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5">
                          {(
                            [
                              {
                                id: 'jharokha' as RevealStyle,
                                title: 'Royal Jharokha Gates',
                                description:
                                  'Carved gold-filigree palace doors slide open with a royal temple chime',
                                icon: DoorOpen,
                              },
                              {
                                id: 'wax-seal' as RevealStyle,
                                title: 'Gold Wax-Sealed Envelope',
                                description:
                                  'Textured envelope with circular gold monogram seal flips open & glides card upward',
                                icon: MailOpen,
                              },
                              {
                                id: 'silk-veil' as RevealStyle,
                                title: 'Floral Silk Veil',
                                description:
                                  'Soft translucent botanical organza drapes part smoothly to unveil the card',
                                icon: Flower2,
                              },
                              {
                                id: 'temple-parallax-3d' as RevealStyle,
                                title: '3D Parallax Temple Mandap',
                                description:
                                  'Layered 3D temple pillars shift in depth on tilt & drag to reveal a floral mandap',
                                icon: Sparkles,
                              },
                              {
                                id: 'origami-fold-3d' as RevealStyle,
                                title: '3D Origami Fold-Out Keepsake',
                                description:
                                  'Hinged luxury panels unfold in 3D with gliding gold foil shimmer over your monogram',
                                icon: MailOpen,
                              },
                              {
                                id: 'mirrorwork-doors-3d' as RevealStyle,
                                title: '3D Mirrorwork Double Doors',
                                description:
                                  'Festive Rajasthani shisha mirrorwork doors swing open in 3D with a chime',
                                icon: DoorOpen,
                              },
                              {
                                id: 'vip-pass-3d' as RevealStyle,
                                title: '3D Holographic VIP Pass',
                                description:
                                  'Metallic dark VIP pass tilts in 3D space with reactive holographic foil sheen',
                                icon: Sparkles,
                              },
                              {
                                id: 'toran-doors-3d' as RevealStyle,
                                title: '3D Toran Wooden Doors & Kalash',
                                description:
                                  'Carved entrance doors with mango-leaf toran & Kalash swing open for Griha Pravesh',
                                icon: DoorOpen,
                              },
                              {
                                id: 'lotus-ribbon-3d' as RevealStyle,
                                title: 'Silk Ribbon & Blooming Lotus',
                                description:
                                  'Pastel silk ribbon unties around a blooming lotus seal for Godh Bharai',
                                icon: Flower2,
                              },
                              {
                                id: 'storybook-arch-3d' as RevealStyle,
                                title: '3D Pop-Up Storybook Arch',
                                description:
                                  'Storybook arch opens in 3D with floating golden stars & milestone confetti',
                                icon: Sparkles,
                              },
                              {
                                id: 'velvet-foil-3d' as RevealStyle,
                                title: '3D Metallic Foil Soirée Card',
                                description:
                                  'Tiltable metallic foil card with reactive champagne shimmer sheen',
                                icon: MailOpen,
                              },
                              {
                                id: 'mangalya-temple-3d' as RevealStyle,
                                title: '3D Temple Doors & Arch (Three.js Platinum)',
                                description:
                                  'Three.js curved Dravidian arch, swaying brass temple bells & carved rosewood doors',
                                icon: Sparkles,
                              },
                              {
                                id: 'kanjeevaram-doors-3d' as RevealStyle,
                                title: 'Kanjeevaram 3D Teak & Brass Doors (Platinum)',
                                description:
                                  'Twin carved teakwood temple doors with marigold toran arch, swaying ghantas & bell chime',
                                icon: Sparkles,
                              },
                              {
                                id: 'none' as RevealStyle,
                                title: 'Instant Open',
                                description:
                                  'Opens directly to the invitation card without an intro gate',
                                icon: Zap,
                              },
                            ]
                          ).map((option) => {
                            const activeReveal = resolveRevealStyle(invite);
                            const selected = activeReveal === option.id;
                            const Icon = option.icon;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => handleSelectRevealStyle(option.id)}
                                aria-pressed={selected}
                                className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                  selected
                                    ? 'bg-[#FAF4EA] border-[#4A0E17] text-[#2C1810]'
                                    : 'bg-[#FAF7F2]/60 border-[#E5DBD0] text-[#4E4138] hover:border-[#B38632]'
                                }`}
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <span
                                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                                      selected
                                        ? 'bg-[#4A0E17] border-[#4A0E17] text-[#FAF7F2]'
                                        : 'bg-white border-[#E5DBD0] text-[#7A6B60]'
                                    }`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-[#2C1810] leading-snug">
                                      {option.title}
                                    </p>
                                    <p className="text-[11px] text-[#75675C] leading-snug mt-0.5">
                                      {option.description}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                    selected
                                      ? 'border-[#4A0E17] bg-[#4A0E17] text-[#FAF7F2]'
                                      : 'border-[#CFC4B6] bg-transparent'
                                  }`}
                                >
                                  {selected && <Check className="w-3 h-3 stroke-[2.8]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Interactive Guest Experience Toggles */}
                      <div className="grid grid-cols-1 gap-3 pt-6 border-t border-[#ECE4D8]">
                        <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF7F2]/70 border border-[#E5DBD0] cursor-pointer">
                          <div className="flex items-start gap-2.5">
                            <Volume2 className="w-4 h-4 text-[#9A7228] shrink-0 mt-0.5" />
                            <div>
                              <p className="text-xs font-semibold text-[#2C1810]">
                                Opening Chime / Celebration Music
                              </p>
                              <p className="text-[11px] text-[#75675C]">
                                Plays soft temple bell, harp, or wind-chime sound when guests tap
                                open
                              </p>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={invite.enableSoundChime !== false}
                            onChange={(e) =>
                              setInvite((prev) => ({
                                ...prev,
                                enableSoundChime: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 accent-[#4A0E17]"
                          />
                        </label>

                        <div className="p-4 rounded-xl bg-[#FAF7F2]/70 border border-[#E5DBD0] space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <Music2 className="w-4 h-4 text-[#9A7228] shrink-0 mt-0.5" />
                              <div>
                                <p className="text-xs font-semibold text-[#2C1810]">
                                  Background Wedding Soundtrack (7 Tracks)
                                </p>
                                <p className="text-[11px] text-[#75675C]">
                                  Tap ▶ to audition South &amp; Temple or North &amp; Festive
                                  tracks
                                </p>
                              </div>
                            </div>
                            <span className="text-[10.5px] font-medium text-[#4A0E17] bg-white border border-[#E2D8CA] px-2.5 py-0.5 rounded-full">
                              {getVideoMusicTrack(resolveWebsiteSoundtrackId(invite)).name}
                            </span>
                          </div>

                          <SoundtrackSelector
                            selectedTrackId={resolveWebsiteSoundtrackId(invite)}
                            onSelectTrack={(track) =>
                              setInvite((prev) => ({
                                ...prev,
                                backgroundMusicId: track.id,
                                backgroundMusic: track.name,
                                enableSoundChime: true,
                              }))
                            }
                            variant="light"
                            compact={true}
                            maxListHeightClass="max-h-[210px]"
                          />
                        </div>

                        <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF7F2]/70 border border-[#E5DBD0] cursor-pointer">
                          <div>
                            <p className="text-xs font-semibold text-[#2C1810]">
                              Ambient Motion (Sky Lanterns / Petals / Gold Dust)
                            </p>
                            <p className="text-[11px] text-[#75675C]">
                              Theme-matched ambient backdrop with guest toggle button
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={invite.enableParticles}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, enableParticles: e.target.checked }))
                            }
                            className="w-4 h-4 accent-[#4A0E17]"
                          />
                        </label>

                        <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF7F2]/70 border border-[#E5DBD0] cursor-pointer">
                          <div>
                            <p className="text-xs font-semibold text-[#2C1810]">
                              Include Attendance &amp; Guest Count RSVP
                            </p>
                            <p className="text-[11px] text-[#75675C]">
                              {invite.includeAttendanceRsvp
                                ? 'On — Guests choose Joyfully Accept / Regretfully Decline and Guest Count (1–5) plus wishes.'
                                : 'Off (Traditional Friendly) — Shows a clean Blessings & Wishes Wall where guests share their Name and Blessing.'}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(invite.includeAttendanceRsvp)}
                            onChange={(e) =>
                              setInvite((prev) => ({
                                ...prev,
                                includeAttendanceRsvp: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 accent-[#4A0E17]"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: COUPLE & DETAILS */}
                  {activeStep === 'details' && (
                    <div className="space-y-5">
                      <div>
                        <h2 className="font-serif text-2xl font-medium text-[#2C1810]">
                          {builderLabels.step2Heading}
                        </h2>
                        <p className="text-xs text-[#75675C] mt-0.5">
                          Changes stream directly into the mobile preview on the right.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2 space-y-2">
                          <label className="block text-xs font-medium text-[#4E4138]">
                            Auspicious Invocation / Shloka (Optional)
                          </label>
                          <input
                            type="text"
                            value={invite.invocation || ''}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, invocation: e.target.value }))
                            }
                            placeholder="e.g. ॥ श्री गणेशाय नमः ॥ (or leave blank)"
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            {builderLabels.invocations.map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() =>
                                  setInvite((prev) => ({ ...prev, invocation: opt.val }))
                                }
                                className="px-2.5 py-1 rounded-full border border-[#E2D8CA] bg-[#FAF7F2] hover:border-[#4A0E17] text-[11px] text-[#5C4E44] hover:text-[#2C1810] transition-colors cursor-pointer"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.headerLineLabel}
                          </label>
                          <input
                            type="text"
                            value={invite.eventLabel}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, eventLabel: e.target.value }))
                            }
                            placeholder={builderLabels.headerLinePlaceholder}
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.namesLabel}
                          </label>
                          <input
                            type="text"
                            value={invite.coupleNames}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, coupleNames: e.target.value }))
                            }
                            placeholder={builderLabels.namesPlaceholder}
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.parentsLabel}
                          </label>
                          <input
                            type="text"
                            value={invite.parentsNames}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, parentsNames: e.target.value }))
                            }
                            placeholder={builderLabels.parentsPlaceholder}
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.taglineLabel}
                          </label>
                          <textarea
                            rows={2}
                            value={invite.tagline}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, tagline: e.target.value }))
                            }
                            placeholder={builderLabels.taglinePlaceholder}
                            className="w-full rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 py-2.5 text-sm text-[#2C1810] outline-none resize-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.dateTimeLabel}
                          </label>
                          <input
                            type="datetime-local"
                            value={invite.mainDateTime}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, mainDateTime: e.target.value }))
                            }
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.cityLabel}
                          </label>
                          <input
                            type="text"
                            value={invite.mainCity}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, mainCity: e.target.value }))
                            }
                            placeholder={builderLabels.cityPlaceholder}
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            {builderLabels.dressCodeLabel}
                          </label>
                          <input
                            type="text"
                            value={invite.dressCode || ''}
                            onChange={(e) =>
                              setInvite((prev) => ({ ...prev, dressCode: e.target.value }))
                            }
                            placeholder={builderLabels.dressCodePlaceholder}
                            className="w-full min-h-[44px] rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus:border-[#4A0E17] px-3.5 text-sm text-[#2C1810] outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#4E4138] mb-1.5">
                            Custom URL Slug
                          </label>
                          <div className="flex items-center rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] focus-within:border-[#4A0E17] overflow-hidden">
                            <span className="pl-3 pr-1 text-xs font-mono text-[#8A7B6E] shrink-0">
                              ?invite=
                            </span>
                            <input
                              type="text"
                              value={invite.slug}
                              onChange={(e) =>
                                setInvite((prev) => ({
                                  ...prev,
                                  slug: sanitizeSlug(e.target.value),
                                }))
                              }
                              placeholder={builderLabels.slugPlaceholder}
                              className="w-full min-h-[44px] bg-transparent pr-3 text-sm font-mono text-[#4A0E17] outline-none"
                            />
                          </div>
                        </div>

                        {/* Optional Framed Portrait Photo Upload (<120 KB Auto-Compressed via Canvas) */}
                        <div className="sm:col-span-2 rounded-xl border border-[#E2D6C5] bg-[#FAF6EF] p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-[#2C1810] flex items-center gap-1.5">
                                <Camera className="w-3.5 h-3.5 text-[#9A7228]" />
                                {builderLabels.portraitLabel}
                              </p>
                              <p className="text-[11px] text-[#75675C]">
                                Auto-compressed client-side via Canvas (max 600px, JPEG 0.72,
                                &lt;120 KB) for instant mobile loading in Firebase.
                              </p>
                            </div>

                            <label className="min-h-[38px] px-3.5 rounded-full bg-[#4A0E17] hover:bg-[#5E1420] text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors">
                              <ImagePlus className="w-3.5 h-3.5" />
                              {uploadingCouplePhoto
                                ? 'Optimizing...'
                                : invite.couplePhoto
                                  ? 'Change Portrait'
                                  : 'Upload Portrait'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleCouplePhotoUpload}
                                disabled={uploadingCouplePhoto}
                                className="hidden"
                              />
                            </label>
                          </div>

                          {couplePhotoError && (
                            <p className="text-xs text-rose-700">{couplePhotoError}</p>
                          )}

                          {invite.couplePhoto && (
                            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#E6DAC8]">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-12 h-14 rounded-t-full rounded-b-lg overflow-hidden border border-[#C9A45C]/70 shrink-0 bg-[#EFE8DD]">
                                  <img
                                    src={invite.couplePhoto}
                                    alt="Framed portrait preview"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-[#2C1810] truncate">
                                    Arched Heirloom Portrait Active
                                  </p>
                                  <p className="text-[11px] text-emerald-700 font-mono tabular-nums">
                                    {couplePhotoKb ? `${couplePhotoKb} KB · ` : ''}Optimized
                                    &lt;120 KB
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={handleRemoveCouplePhoto}
                                className="min-h-[36px] px-3 rounded-full border border-[#DDD2C4] text-xs text-[#6E5F54] hover:text-rose-700 hover:border-rose-300 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            </div>
                          )}
                        </div>

                        <label className="sm:col-span-2 flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF7F2]/70 border border-[#E5DBD0] cursor-pointer">
                          <div>
                            <p className="text-xs font-semibold text-[#2C1810]">
                              Include Attendance &amp; Guest Count RSVP
                            </p>
                            <p className="text-[11px] text-[#75675C]">
                              {invite.includeAttendanceRsvp
                                ? 'Guests choose Joyfully Accept / Regretfully Decline and headcount (1–5).'
                                : builderLabels.rsvpOffCopy}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(invite.includeAttendanceRsvp)}
                            onChange={(e) =>
                              setInvite((prev) => ({
                                ...prev,
                                includeAttendanceRsvp: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 accent-[#4A0E17]"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* STEP 3: CEREMONY TIMELINE */}
                  {activeStep === 'timeline' && (
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h2 className="font-serif text-2xl font-medium text-[#2C1810]">
                            {builderLabels.step3Heading}
                          </h2>
                          <p className="text-xs text-[#75675C] mt-0.5">
                            {builderLabels.step3Subtitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddCeremony}
                          className="min-h-[40px] px-4 py-2 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5E1420] shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          Add Event
                        </button>
                      </div>

                      <div className="space-y-4">
                        {invite.ceremonies.map((event, idx) => (
                          <div
                            key={event.id}
                            className="rounded-xl bg-[#FAF7F2]/80 border border-[#E5DBD0] p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs text-[#9A7228]">
                                Event 0{idx + 1}
                              </span>
                              {invite.ceremonies.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCeremony(idx)}
                                  aria-label={`Remove ${event.title}`}
                                  className="min-h-[34px] min-w-[34px] rounded-full text-[#8B7B6E] hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="sm:col-span-1">
                                <label className="block text-[11px] text-[#6E5F54] mb-1">
                                  {builderLabels.eventNameLabel}
                                </label>
                                <input
                                  type="text"
                                  value={event.title}
                                  onChange={(e) =>
                                    handleUpdateCeremony(idx, { title: e.target.value })
                                  }
                                  className="w-full min-h-[40px] rounded-lg bg-white border border-[#DDD3C5] px-3 text-xs text-[#2C1810] outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-[#6E5F54] mb-1">
                                  Date
                                </label>
                                <input
                                  type="date"
                                  value={event.date}
                                  onChange={(e) =>
                                    handleUpdateCeremony(idx, { date: e.target.value })
                                  }
                                  className="w-full min-h-[40px] rounded-lg bg-white border border-[#DDD3C5] px-3 text-xs font-mono text-[#2C1810] outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-[#6E5F54] mb-1">
                                  Time
                                </label>
                                <input
                                  type="text"
                                  value={event.time}
                                  onChange={(e) =>
                                    handleUpdateCeremony(idx, { time: e.target.value })
                                  }
                                  placeholder={builderLabels.eventTimePlaceholder}
                                  className="w-full min-h-[40px] rounded-lg bg-white border border-[#DDD3C5] px-3 text-xs text-[#2C1810] outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] text-[#6E5F54] mb-1">
                                  {builderLabels.venueNameLabel}
                                </label>
                                <input
                                  type="text"
                                  value={event.venueName}
                                  onChange={(e) =>
                                    handleUpdateCeremony(idx, { venueName: e.target.value })
                                  }
                                  className="w-full min-h-[40px] rounded-lg bg-white border border-[#DDD3C5] px-3 text-xs text-[#2C1810] outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-[#6E5F54] mb-1">
                                  {builderLabels.addressLabel}
                                </label>
                                <input
                                  type="text"
                                  value={event.venueAddress || ''}
                                  onChange={(e) =>
                                    handleUpdateCeremony(idx, { venueAddress: e.target.value })
                                  }
                                  className="w-full min-h-[40px] rounded-lg bg-white border border-[#DDD3C5] px-3 text-xs text-[#2C1810] outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] text-[#6E5F54] mb-1">
                                  {builderLabels.mapsLabel}
                                </label>
                                <input
                                  type="url"
                                  value={event.mapsUrl}
                                  onChange={(e) =>
                                    handleUpdateCeremony(idx, { mapsUrl: e.target.value })
                                  }
                                  placeholder="https://maps.google.com/?q=..."
                                  className="w-full min-h-[40px] rounded-lg bg-white border border-[#DDD3C5] px-3 text-xs font-mono text-[#4A0E17] outline-none focus:border-[#4A0E17]"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* STEP 4: PHOTO GALLERY (COMPRESSED BASE64) */}
                  {activeStep === 'gallery' && (
                    <div className="space-y-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h2 className="font-serif text-2xl font-medium text-[#2C1810]">
                            04. Photo Gallery ({invite.photos.length}/4)
                          </h2>
                          <p className="text-xs text-[#75675C] mt-0.5">
                            Photos are compressed client-side into lightweight Base64 data URLs so
                            no external storage bucket is required.
                          </p>
                        </div>
                      </div>

                      {/* Upload Trigger */}
                      <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#CBB9A0] bg-[#FAF6EF] hover:bg-[#F5EEE2] p-6 text-center transition-colors cursor-pointer">
                        <ImagePlus className="w-6 h-6 text-[#9A7228]" />
                        <span className="text-sm font-medium text-[#2C1810]">
                          {uploadingPhoto
                            ? 'Compressing photo...'
                            : invite.photos.length >= 4
                              ? 'Gallery Full (4/4 photos)'
                              : 'Upload Photos (JPG, PNG, WebP)'}
                        </span>
                        <span className="text-xs text-[#7A6B60]">
                          Up to 4 photos · Auto-resized to crisp mobile quality
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploadingPhoto || invite.photos.length >= 4}
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>

                      {photoError && <p className="text-xs text-rose-700">{photoError}</p>}

                      {/* Current Gallery Grid */}
                      {invite.photos.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {invite.photos.map((photo, index) => (
                            <div
                              key={index}
                              className="relative group rounded-xl overflow-hidden border border-[#E2D8CA] aspect-[4/3] bg-[#F3ECE2]"
                            >
                              <img
                                src={photo}
                                alt={`Gallery slot ${index + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(index)}
                                aria-label={`Remove photo ${index + 1}`}
                                className="absolute top-1.5 right-1.5 w-8 h-8 rounded-lg bg-black/70 text-white hover:bg-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              {index === 0 && (
                                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/70 text-[10px] font-medium text-[#F5D77F]">
                                  Cover
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Quick-Add Studio Editorial Samples */}
                      <div className="pt-5 border-t border-[#ECE4D8] space-y-3">
                        <p className="text-xs font-medium text-[#6E5F54]">
                          Or add curated studio imagery:
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {[
                            { label: 'Palace Arch', src: SAMPLE_PHOTOS.royal },
                            { label: 'Garden Mandap', src: SAMPLE_PHOTOS.floral },
                            { label: 'Emerald Banquet', src: SAMPLE_PHOTOS.emerald },
                            { label: 'Minimalist Rings', src: SAMPLE_PHOTOS.minimalist },
                          ].map((sample) => {
                            const already = invite.photos.includes(sample.src);
                            return (
                              <button
                                key={sample.label}
                                type="button"
                                disabled={already || invite.photos.length >= 4}
                                onClick={() => handleAddSamplePhoto(sample.src)}
                                className="rounded-xl overflow-hidden border border-[#E2D8CA] text-left disabled:opacity-40 hover:border-[#4A0E17] transition-colors cursor-pointer bg-white"
                              >
                                <img
                                  src={sample.src}
                                  alt={sample.label}
                                  referrerPolicy="no-referrer"
                                  className="w-full aspect-[4/3] object-cover"
                                />
                                <p className="px-2 py-1.5 text-[11px] text-[#4E4138] truncate">
                                  {already ? 'Added' : sample.label}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STEP 5: PUBLISH & SHARE */}
                  {activeStep === 'publish' && (
                    <div className="space-y-6">
                      <div>
                        <h2 className="font-serif text-2xl font-medium text-[#2C1810]">
                          05. Save, Publish &amp; Share
                        </h2>
                        <p className="text-xs text-[#75675C] mt-0.5">
                          Save your invitation to Firebase Realtime Database under{' '}
                          <span className="font-mono text-[#4A0E17]">invites/{invite.slug}</span>.
                        </p>
                      </div>

                      {/* Status Card */}
                      <div className="rounded-2xl border border-[#E5DBD0] bg-[#FAF7F2] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs text-[#7A6B60]">Current Status</p>
                            <p className="text-sm sm:text-base font-semibold text-[#2C1810] mt-0.5">
                              {invite.isUnlocked
                                ? 'Unlocked · Full Shareable Guest Link & Live RSVP Active'
                                : 'Free Preview Mode · Pay via UPI to Unlock Shareable Link'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleSaveDraft}
                            disabled={saving}
                            className="min-h-[40px] px-4 rounded-full border border-[#D8CCBC] bg-white hover:border-[#4A0E17] text-xs font-medium text-[#2C1810] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                          >
                            <Save className="w-3.5 h-3.5 text-[#9A7228]" />
                            {saving ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>

                        {savedNotice && (
                          <p className="text-xs text-emerald-700 font-medium">{savedNotice}</p>
                        )}

                        {/* Shareable Link Box */}
                        <div className="rounded-xl bg-white border border-[#E2D8CA] p-3 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-[#4A0E17] truncate">
                            {shareUrl}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyShareLink}
                            className="min-h-[34px] px-3 rounded-full bg-[#F3ECE2] hover:bg-[#EAE0D2] text-xs font-medium text-[#2C1810] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            {copiedUrl ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Link
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Primary Action Buttons */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={handleOpenPublishModal}
                          className="min-h-[48px] px-5 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#5E1420] transition-colors cursor-pointer"
                        >
                          <Unlock className="w-4 h-4" />
                          {invite.isUnlocked
                            ? 'Open Share & QR Poster'
                            : 'Publish & Get Shareable Link'}
                        </button>

                        <button
                          type="button"
                          onClick={handleOpenLiveGuest}
                          className="min-h-[48px] px-5 rounded-full border border-[#D8CCBC] bg-white hover:border-[#4A0E17] text-sm font-medium text-[#2C1810] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4 text-[#9A7228]" />
                          Test Full Guest Preview
                        </button>
                      </div>

                      {invite.isUnlocked && (
                        <div className="space-y-2.5 pt-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <a
                              href={buildWhatsAppShareUrl(invite)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-4 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-[#5E1420] transition-colors"
                            >
                              <Share2 className="w-4 h-4" />
                              Share on WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={handleCopyInviteMessage}
                              className="min-h-[44px] px-4 rounded-full border border-[#D8CCBC] bg-white hover:border-[#4A0E17] text-xs font-medium text-[#2C1810] inline-flex items-center justify-center gap-2 cursor-pointer"
                            >
                              {copiedInviteMsg ? (
                                <>
                                  <Check className="w-4 h-4 text-emerald-700" />
                                  Invitation Message Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4 text-[#9A7228]" />
                                  Copy Invitation Message
                                </>
                              )}
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => downloadWhatsAppQrPoster(invite)}
                            className="w-full min-h-[44px] px-4 rounded-full border border-[#C9A45C]/60 bg-[#FAF4EA] hover:bg-[#F4EBDC] text-xs font-medium text-[#2C1810] inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Download className="w-4 h-4 text-[#9A7228]" />
                            Download WhatsApp QR Poster (.png)
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step Footer Navigation */}
                  <div className="pt-5 border-t border-[#ECE4D8] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={activeStep === 'presets'}
                      onClick={() => {
                        const idx = STEP_TABS.findIndex((t) => t.id === activeStep);
                        if (idx > 0) setActiveStep(STEP_TABS[idx - 1].id);
                      }}
                      className="min-h-[40px] px-4 rounded-full border border-[#DDD3C5] text-xs font-medium text-[#5E4F45] hover:text-[#2C1810] hover:border-[#4A0E17] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={saving}
                        className="min-h-[40px] px-4 rounded-full border border-[#DDD3C5] bg-[#FAF7F2] hover:border-[#4A0E17] text-xs font-medium text-[#2C1810] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 text-[#9A7228]" />
                        {saving ? 'Saving...' : 'Save Draft'}
                      </button>

                      {activeStep !== 'publish' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const idx = STEP_TABS.findIndex((t) => t.id === activeStep);
                            if (idx < STEP_TABS.length - 1) setActiveStep(STEP_TABS[idx + 1].id);
                          }}
                          className="min-h-[40px] px-5 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-xs font-medium hover:bg-[#5E1420] transition-colors cursor-pointer"
                        >
                          Next Step
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleOpenPublishModal}
                          className="min-h-[40px] px-5 rounded-full bg-[#4A0E17] text-[#FAF7F2] text-xs font-medium hover:bg-[#5E1420] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {invite.isUnlocked ? 'Share & QR' : 'Publish & Get Link'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT PANE: LIVE INTERACTIVE MOBILE PHONE PREVIEW */}
              <div
                className={`lg:col-span-5 lg:sticky lg:top-22 flex flex-col items-center space-y-4 ${
                  mobilePane === 'editor' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                {/* Preview Action Controls */}
                <div className="w-full max-w-[390px] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#6E5F54] font-medium">Live Mobile Preview</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReplayReveal}
                      disabled={resolveRevealStyle(invite) === 'none'}
                      className="min-h-[34px] px-3 rounded-full border border-[#DDD3C5] bg-white hover:border-[#4A0E17] disabled:opacity-40 disabled:cursor-not-allowed text-xs text-[#4E4138] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Replay
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenLiveGuest}
                      className="min-h-[34px] px-3 rounded-full border border-[#4A0E17]/30 bg-[#4A0E17]/[0.05] hover:bg-[#4A0E17]/10 text-xs font-medium text-[#4A0E17] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Full Guest View
                    </button>
                  </div>
                </div>

                {/* Smartphone Bezel Frame */}
                <div className="w-full max-w-[390px] rounded-[44px] p-[11px] bg-gradient-to-b from-[#2B2420] via-[#1B1613] to-[#26201C] shadow-[0_32px_70px_-18px_rgba(44,24,16,0.34)] ring-1 ring-black/15">
                  <div className="relative rounded-[34px] overflow-hidden bg-[#0B132B] h-[710px] flex flex-col">
                    {/* Speaker Notch */}
                    <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-50 w-24 h-5 rounded-full bg-black/85 border border-white/10" />

                    {/* Interactive Invitation Content */}
                    <div
                      ref={previewScrollRef}
                      className="flex-1 overflow-y-auto thin-scrollbar relative"
                    >
                      <InvitationRenderer
                        invite={invite}
                        isEmbeddedPreview={true}
                        revealKey={revealKey}
                        showTapToOpenCue={true}
                        onRequestUnlock={handleOpenPublishModal}
                      />
                    </div>
                  </div>
                </div>

                {savedNotice && (
                  <p className="text-xs text-emerald-700 font-medium">{savedNotice}</p>
                )}
              </div>
            </div>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E8DFD3] mt-16 py-7 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7D6E63]">
          <p className="font-serif text-base text-[#2C1810]">
            InviteCraft Pro{' '}
            <span className="font-sans text-xs text-[#8C7D72]">· Crafted by NovaForge Studios</span>
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleOpenLiveGuest()}
              className="hover:text-[#4A0E17] transition-colors cursor-pointer"
            >
              Preview Live Guest Link
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Open Studio Admin Dashboard"
              title="Studio Admin"
              className="inline-flex items-center gap-1 text-[#8C7D72] hover:text-[#4A0E17] transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
          </div>
        </div>
      </footer>

      {activeCheckoutDraft && (
        <UpiCheckoutModal
          draft={activeCheckoutDraft}
          onClose={() => setActiveCheckoutDraft(null)}
          onOrderPlaced={(order: CustomerOrder) => {
            setActiveCheckoutDraft(null);
            setTrackedUtr(order.utr);
            setFocusedOrderId(order.orderId);
            setShowMyInviteModal(true);
          }}
        />
      )}

      {showUnlockModal && (
        <UnlockPaymentModal
          invite={invite}
          onClose={() => setShowUnlockModal(false)}
          onOpenGuestView={onOpenGuestView}
          onUtrSubmitted={(utr) => setTrackedUtr(utr)}
          onOrderPlaced={(order: CustomerOrder) => {
            setShowUnlockModal(false);
            setTrackedUtr(order.utr);
            setFocusedOrderId(order.orderId);
            setShowMyInviteModal(true);
          }}
        />
      )}

      {showMyInviteModal && (
        <MyInviteModal
          initialOrderId={focusedOrderId}
          onClose={() => {
            setShowMyInviteModal(false);
            setFocusedOrderId(null);
          }}
          onOpenGuestView={onOpenGuestView}
          onLoadIntoEditor={(loaded) => {
            setInvite(loaded);
            setRestoredFromStorage(true);
            setStudioView('builder');
            setActiveStep('details');
          }}
          onRequestUnlock={(loaded) => {
            setInvite(loaded);
            setShowUnlockModal(true);
          }}
        />
      )}
    </div>
  );
};

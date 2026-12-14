'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faRobot } from "@fortawesome/free-solid-svg-icons";
import ComicButton from "../components/ComicButton";
import ComicCard from "../components/ComicCard";
import ComicTitle from "../components/ComicTitle";
import ComicText from "../components/ComicText";
import Footer from "../components/Footer";
import BlogNewsletterSection from "../components/BlogNewsletterSection";
import { ENGLISHFEED_DEMO_URL, ENGLISHFEED_HOMEPAGE_VIMEO_EMBED_SRC } from "../constants/englishfeed";
import ComicFeatureChecklist, {
  ONE_ON_ONE_HOME_CHECKLIST_BADGE_COLORS,
} from "../components/ComicFeatureChecklist";
import {
  BOI_LOGO_URL,
  GOVERNMENT_SCHOOL_LOGO_URL,
  HERO_BACKGROUND_URL,
  HERO_CIRCLE_IMAGE_URL,
  HOME_ONLINE_ONE_ON_ONE_COACHING_URL,
  ONSITE_ONE_ON_ONE_PRACTICE_URL,
} from "../constants/images";
import { getHomepageAiPoweredFeatureBlocks } from "../data/englishFeedInnovativeFeatures";
import { useI18n } from "../i18n/I18nProvider";

const HOME_HERO_SLIDE_COUNT = 2;

function HomeHeroPhotoCircle({
  src,
  className = "",
  style,
}: {
  src: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-full comic-border-thick comic-shadow-xl comic-bounce h-20 w-20 sm:h-28 sm:w-28 md:h-40 md:w-40 ${className}`}
      style={style}
      aria-hidden
    >
      <img src={src} alt="" className="h-full w-full object-cover object-center" />
    </div>
  );
}

function HeroBouncyCircles({
  showWarningCircle = true,
  className = "",
}: {
  showWarningCircle?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 z-[2] ${className}`}
      aria-hidden
    >
      {showWarningCircle ? (
        <div className="absolute top-10 left-10 h-24 w-24 comic-bg-warning rounded-full comic-border-thick comic-shadow-xl comic-bounce" />
      ) : null}
      <div
        className="absolute top-20 right-20 h-20 w-20 comic-bg-success rounded-full comic-border-thick comic-shadow-xl comic-bounce"
        style={{ animationDelay: "0.5s" }}
      />
      <div
        className="absolute bottom-20 left-20 h-16 w-16 comic-bg-danger rounded-full comic-border-thick comic-shadow-xl comic-bounce"
        style={{ animationDelay: "1s" }}
      />
      <div
        className="absolute top-1/2 right-10 h-12 w-12 comic-bg-secondary rounded-full comic-border-thick comic-shadow-lg comic-bounce"
        style={{ animationDelay: "1.5s" }}
      />
      <div
        className="absolute bottom-1/3 right-1/3 h-14 w-14 rounded-full bg-[var(--comic-yellow)] comic-border-thick comic-shadow-lg comic-bounce"
        style={{ animationDelay: "2s" }}
      />
    </div>
  );
}

function HomeHeroSlidePanel({
  active,
  children,
  className = "",
}: {
  active: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center px-4 py-24 text-center transition-opacity duration-700 ease-out motion-reduce:transition-none md:absolute md:inset-0 md:py-28 ${
        active
          ? "max-md:flex opacity-100 md:z-10"
          : "max-md:hidden pointer-events-none opacity-0 md:z-0"
      } ${className}`}
      aria-hidden={!active}
    >
      {children}
    </div>
  );
}

function BoiRecognitionSection() {
  const { t } = useI18n();

  const items = [
    {
      title: t.footer.boiEndorsement.replace(/\.$/, ""),
      visual: (
        <img
          src={BOI_LOGO_URL}
          alt=""
          width={640}
          height={250}
          decoding="async"
          className="h-20 w-auto object-contain"
        />
      ),
    },
    {
      title: t.home.thaiPublicSchoolImplementation,
      visual: (
        <img
          src={GOVERNMENT_SCHOOL_LOGO_URL}
          alt=""
          width={447}
          height={447}
          decoding="async"
          className="h-24 w-24 object-contain"
        />
      ),
    },
    {
      title: t.home.aiPoweredEducationalTechnology,
      visual: (
        <span className="flex h-20 items-center justify-center text-6xl leading-none text-[var(--brand-red)]">
          <FontAwesomeIcon icon={faRobot} aria-hidden className="h-[1em] w-[1em]" />
        </span>
      ),
    },
  ];

  return (
    <section
      aria-label={t.footer.boiEndorsement}
      className="bg-[linear-gradient(to_bottom,var(--brand-white)_0%,var(--brand-white)_58%,var(--comic-light)_100%)]"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 pb-12 pt-3 sm:grid-cols-3 sm:items-stretch sm:gap-6 sm:pb-16 sm:pt-4">
        {items.map((item) => (
          <div key={item.title} className="flex h-full flex-col items-center text-center">
            <p className="flex w-full max-w-xs items-end justify-center text-sm font-extrabold uppercase leading-snug tracking-wide text-[var(--brand-navy)] sm:min-h-[5.5rem] sm:flex-1 sm:text-base">
              {item.title}
            </p>
            <div className="mt-4 flex h-24 items-center justify-center">{item.visual}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

// Home Section
function HomeSection() {
  const { t } = useI18n();
  const [slide, setSlide] = useState(0);
  type SessionTypeKey = "learningType1" | "learningType2" | "learningType3";
  const [bookingForm, setBookingForm] = useState({
    name: "",
    email: "",
    phone: "",
    learningTypeOption: "learningType1" as SessionTypeKey,
    englishLevel: "Beginner",
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");

  const handleHeroBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingLoading(true);
    setBookingMessage("");

    try {
      const response = await fetch("/api/contact/in-person-learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: bookingForm.name,
          email: bookingForm.email,
          phone: bookingForm.phone,
          learningType: t.inPersonLearning[bookingForm.learningTypeOption],
          englishLevel: bookingForm.englishLevel,
        }),
      });
      const data = await response.json();

      if (response.ok) {
        setBookingMessage("Success! We'll contact you soon to confirm your session.");
        setBookingForm({
          name: "",
          email: "",
          phone: "",
          learningTypeOption: "learningType1",
          englishLevel: "Beginner",
        });
      } else {
        setBookingMessage(data.error || "Failed to submit booking request. Please try again.");
      }
    } catch {
      setBookingMessage("Failed to submit booking request. Please try again.");
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <section
      id="home"
      className="relative overflow-x-hidden max-md:pb-20 md:min-h-[560px] md:overflow-hidden"
      aria-roledescription="carousel"
      aria-label={t.home.heroCarouselAriaLabel}
    >
      {/* Slide 1 — original hero */}
      <HomeHeroSlidePanel
        active={slide === 0}
        className="max-md:items-stretch max-md:justify-start max-md:py-10 max-md:pt-12 max-md:pb-4"
      >
        <div
          className="absolute inset-0 z-0 comic-bg-accent comic-pattern-zigzag"
          aria-hidden
        />
        {slide === 0 ? (
          <HeroBouncyCircles showWarningCircle={false} className="max-md:hidden" />
        ) : null}

        <div className="relative z-10 mx-auto grid w-full min-w-0 max-w-7xl grid-cols-1 items-start gap-7 px-2 max-md:gap-5 max-md:px-3 md:grid-cols-[minmax(0,1fr)_minmax(360px,460px)] md:items-center md:gap-10 md:px-4">
          <div className="max-w-3xl min-w-0 text-center md:text-left">
            <ComicTitle
              level={1}
              className="comic-text-white mb-8 comic-wiggle max-md:mb-4 max-md:text-2xl max-md:leading-tight sm:max-md:text-3xl md:mb-8"
            >
              {t.home.heroTitle}
            </ComicTitle>
            <ComicText
              size="xl"
              className="comic-text-white mb-8 font-bold max-md:mb-4 max-md:text-base md:mb-8"
            >
              <span className="block rounded-md bg-red-500/70 px-3 py-2 max-md:px-3 md:px-4 md:py-3">
                {t.home.heroDescription}
              </span>
            </ComicText>
            <div className="relative z-10 flex flex-nowrap items-center justify-center gap-1.5 max-md:gap-1 sm:gap-3 md:justify-start md:pl-14 md:gap-4">
              <HomeHeroPhotoCircle src={HERO_CIRCLE_IMAGE_URL} />
              <HomeHeroPhotoCircle
                src={HERO_BACKGROUND_URL}
                style={{ animationDelay: "0.5s" }}
              />
              <HomeHeroPhotoCircle
                src={HOME_ONLINE_ONE_ON_ONE_COACHING_URL}
                style={{ animationDelay: "1s" }}
              />
            </div>
          </div>
          <ComicCard className="w-full min-w-0 max-w-[460px] justify-self-center bg-white/95 comic-shadow-xl max-md:p-4 md:justify-self-end">
            <ComicTitle level={3} className="mb-4 text-left text-[var(--comic-primary)] max-md:text-xl max-md:[text-shadow:none] md:mb-5">
              <span className="md:hidden">
                {t.inPersonLearning.bookingFormTitle.replace(/^🕒\s*/, "")}
              </span>
              <span className="hidden md:inline">{t.inPersonLearning.bookingFormTitle}</span>
            </ComicTitle>
            <form onSubmit={handleHeroBookingSubmit} className="space-y-3">
              <div>
                <input
                  type="text"
                  className="w-full comic-input"
                  placeholder={t.inPersonLearning.namePlaceholder}
                  value={bookingForm.name}
                  onChange={(e) => setBookingForm({ ...bookingForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <ComicText className="mb-1 text-[var(--comic-dark)] font-bold">{t.inPersonLearning.emailLabel}</ComicText>
                  <input
                    type="email"
                    className="w-full comic-input"
                    placeholder={t.inPersonLearning.emailPlaceholder}
                    value={bookingForm.email}
                    onChange={(e) => setBookingForm({ ...bookingForm, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <ComicText className="mb-1 text-[var(--comic-dark)] font-bold">{t.inPersonLearning.phoneLabel}</ComicText>
                  <input
                    type="tel"
                    className="w-full comic-input"
                    placeholder={t.inPersonLearning.phonePlaceholder}
                    value={bookingForm.phone}
                    onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <ComicText className="mb-1 text-[var(--comic-dark)] font-bold">Session Type</ComicText>
                  <select
                    className="w-full comic-input"
                    value={bookingForm.learningTypeOption}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        learningTypeOption: e.target.value as SessionTypeKey,
                      })
                    }
                  >
                    <option value="learningType1">{t.inPersonLearning.learningType1}</option>
                    <option value="learningType2">{t.inPersonLearning.learningType2}</option>
                    <option value="learningType3">{t.inPersonLearning.learningType3}</option>
                  </select>
                </div>
                <div>
                  <ComicText className="mb-1 text-[var(--comic-dark)] font-bold">English Level</ComicText>
                  <select
                    className="w-full comic-input"
                    value={bookingForm.englishLevel}
                    onChange={(e) => setBookingForm({ ...bookingForm, englishLevel: e.target.value })}
                  >
                    <option>{t.inPersonLearning.levelBeginner}</option>
                    <option>{t.inPersonLearning.levelIntermediate}</option>
                    <option>{t.inPersonLearning.levelAdvanced}</option>
                    <option>{t.inPersonLearning.levelNotSure}</option>
                  </select>
                </div>
              </div>
              {bookingMessage && (
                <p
                  role="status"
                  className={`comic-text rounded-lg border p-3 text-sm font-bold leading-snug ${
                    bookingMessage.toLowerCase().includes("success")
                      ? "border-green-300 bg-green-100 text-green-800"
                      : "border-red-300 bg-red-100 text-red-800"
                  }`}
                >
                  {bookingMessage}
                </p>
              )}
              <ComicButton variant="primary" size="lg" className="w-full" disabled={bookingLoading}>
                {bookingLoading
                  ? t.inPersonLearning.submitting
                  : t.inPersonLearning.requestBooking.replace(/^📅\s*/, "")}
              </ComicButton>
            </form>
          </ComicCard>
        </div>
      </HomeHeroSlidePanel>

      {/* Slide 2 — EnglishFeed: copy left, framed video right */}
      <HomeHeroSlidePanel
        active={slide === 1}
        className="max-md:items-stretch max-md:justify-start max-md:py-10 max-md:pt-12 max-md:pb-4 md:!items-stretch md:!py-16"
      >
        <div
          className="absolute inset-0 z-0 comic-bg-accent comic-pattern-zigzag"
          aria-hidden
        />
        <HeroBouncyCircles showWarningCircle={false} className="max-md:hidden" />
        <div className="relative z-10 mx-auto grid w-full min-w-0 max-w-7xl flex-1 grid-cols-1 items-center gap-6 px-4 max-md:items-start max-md:gap-4 max-md:px-3 sm:max-md:gap-5 sm:max-md:px-4 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-8 lg:gap-10">
          <div className="flex flex-col items-center px-[26px] text-center max-md:w-full max-md:min-w-0 max-md:px-[14px] md:items-start md:pl-[42px] md:pr-[18px] md:text-left lg:pl-[58px]">
            <ComicTitle
              level={1}
              className="comic-text-white mb-3 text-2xl leading-tight sm:text-3xl md:mb-4 md:text-4xl lg:text-5xl max-md:mb-2 max-md:w-full max-md:max-w-full max-md:break-words max-md:text-xl"
            >
              {t.home.heroSlide2Title}
            </ComicTitle>
            <ComicText
              size="xl"
              className="comic-text-white mb-6 font-bold max-md:mb-4 max-md:text-base md:mb-8"
            >
              <span className="block rounded-md bg-red-500/70 px-3 py-2 max-md:px-3 md:px-4 md:py-3">
                <span className="mb-2 block italic leading-snug underline decoration-2 underline-offset-4 whitespace-nowrap !text-base font-bold sm:!text-lg max-md:!text-sm max-md:underline-offset-2 max-md:whitespace-normal sm:max-md:whitespace-nowrap">
                  {t.home.heroSlide2Description}
                </span>
                <span className="block text-lg font-bold leading-snug tracking-wide md:text-xl lg:text-2xl max-md:break-words">
                  {t.home.heroSlide2DescriptorsLine1}
                </span>
                <span className="block text-lg font-bold leading-snug tracking-wide md:text-xl lg:text-2xl">
                  {t.home.heroSlide2DescriptorsLine2}
                </span>
              </span>
            </ComicText>
            <Link href="/app" className="w-full max-md:max-w-xs sm:w-auto">
              <ComicButton variant="primary" size="lg" className="comic-wiggle w-full sm:w-auto">
                {t.home.heroSlide2Cta}
              </ComicButton>
            </Link>
          </div>
          <div className="w-full min-w-0 px-[95px] max-md:px-0">
            <figure className="flex min-h-[min(275px,45vh)] w-full items-center justify-center overflow-hidden rounded-2xl border-4 border-[var(--comic-black)] bg-[var(--brand-white)] comic-shadow-xl max-md:min-h-0 md:min-h-[min(400px,58vh)]">
              <iframe
                src={ENGLISHFEED_HOMEPAGE_VIMEO_EMBED_SRC}
                className="block h-full min-h-[min(275px,45vh)] w-full max-md:min-h-[min(200px,32vh)] sm:max-md:min-h-[min(240px,36vh)] md:min-h-[min(400px,58vh)]"
                frameBorder={0}
                allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                title={t.home.heroSlide2ImageAlt}
                allowFullScreen
              />
            </figure>
          </div>
        </div>
      </HomeHeroSlidePanel>

      <div
        className="absolute bottom-6 left-0 right-0 z-30 flex justify-center gap-3"
        role="tablist"
        aria-label={t.home.heroCarouselAriaLabel}
      >
        {Array.from({ length: HOME_HERO_SLIDE_COUNT }, (_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={slide === i}
            aria-label={`Slide ${i + 1}`}
            onClick={() => setSlide(i)}
            className={`h-4 w-4 rounded-full border-2 border-[var(--comic-black)] transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand-red)] ${
              slide === i
                ? "comic-bg-primary scale-110 comic-shadow-sm"
                : "bg-[var(--brand-white)]"
            }`}
          />
        ))}
      </div>
    </section>
  );
}

// Mission Section
function MissionSection() {
  const { t } = useI18n();
  
  return (
    <section id="mission" className="max-w-6xl mx-auto px-4 pb-24 pt-8">
      <div className="text-center mb-16">
        <ComicTitle level={2} className="comic-title-no-shadow mb-8 text-[var(--comic-primary)]">
          {t.mission.title}
        </ComicTitle>
        <ComicText size="lg" className="text-[var(--comic-dark)] font-bold max-w-4xl mx-auto">
          {t.mission.description}
        </ComicText>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <ComicCard variant="primary" animated className="comic-shadow-xl text-center flex min-w-0 flex-col">
          <ComicTitle level={3} className="comic-text-white mb-4 home-mission-card-title">
            {t.home.personalizedTitle}
          </ComicTitle>
          <ComicText className="comic-text-white min-w-0 font-bold break-words">
            {t.home.personalizedDesc}
          </ComicText>
        </ComicCard>
        
        <ComicCard variant="secondary" animated className="comic-shadow-xl text-center flex min-w-0 flex-col">
          <ComicTitle level={3} className="comic-text-white mb-4 home-mission-card-title">
            {t.home.gamifiedTitle}
          </ComicTitle>
          <ComicText className="comic-text-white min-w-0 font-bold break-words">
            {t.home.gamifiedDesc}
          </ComicText>
        </ComicCard>
        
        <ComicCard variant="accent" animated className="comic-shadow-xl text-center flex min-w-0 flex-col">
          <ComicTitle level={3} className="comic-text-white mb-4 home-mission-card-title">
            {t.home.careerTitle}
          </ComicTitle>
          <ComicText className="comic-text-white min-w-0 font-bold break-words">
            {t.home.careerDesc}
          </ComicText>
        </ComicCard>
      </div>
    </section>
  );
}

/** Homepage AI-Powered trio: video, merged voice/speaking (onlineLearning), merged subtitles/tap (englishFeed). */
/** Portrait phone screenshot under AI feature card copy (matches onsite photo frame styling). */
function HomeAiPoweredCardImageAfterDesc({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="mx-auto mb-4 w-full max-w-[min(100%,260px)] rounded-xl p-2.5 sm:p-3 comic-bg-accent-light comic-border-thick comic-shadow-lg">
      <div className="overflow-hidden rounded-lg border-4 border-[var(--comic-black)] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),inset_0_-3px_0_rgba(0,26,72,0.18)]">
        <img
          src={src}
          alt={alt}
          width={780}
          height={1200}
          className="mx-auto block max-h-[min(52vh,340px)] w-auto max-w-full object-contain"
          loading="lazy"
          decoding="async"
        />
      </div>
    </figure>
  );
}

function AIFeaturesSection() {
  const { t } = useI18n();
  const highlightBlocks = getHomepageAiPoweredFeatureBlocks(t.englishFeed, t.home);

  return (
    <section
      id="edtech-innovations"
      className="comic-bg-edtech relative w-full overflow-hidden py-24"
    >
      <div className="relative z-10 mx-auto max-w-6xl px-4">
        <div className="mb-12 text-center">
          <ComicTitle level={2} className="mb-8 text-[var(--comic-primary)]">
            <span className="mx-auto flex w-max max-w-full flex-col items-center px-3 text-center">
              <span className="block">{t.onlineLearning.aiFeaturesTitle}</span>
              <span className="mt-3 block max-w-full text-center text-base leading-snug tracking-normal text-white/90 [text-shadow:none] sm:mt-3 sm:text-lg md:mt-4 md:text-xl lg:text-2xl lg:leading-tight">
                {t.onlineLearning.aiFeaturesDesc}
              </span>
            </span>
          </ComicTitle>
        </div>

        <div className="mx-auto mb-16 max-w-4xl">
          <ComicText className="comic-text-white mb-6 text-center font-bold max-w-3xl mx-auto">
            {t.onlineLearning.aiFeaturesPromoCaption}
          </ComicText>
          <div className="rounded-2xl overflow-hidden comic-border-thick comic-shadow-xl bg-[var(--comic-black)]">
            <div className="relative w-full aspect-video min-h-[220px]">
              <iframe
                src={ENGLISHFEED_HOMEPAGE_VIMEO_EMBED_SRC}
                className="absolute inset-0 h-full w-full"
                frameBorder={0}
                allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                title="EnglishFeed promo video"
                allowFullScreen
              />
            </div>
          </div>
          <div className="mt-8 flex justify-center">
            <ComicButton
              variant="warning"
              size="lg"
              className="comic-wiggle"
              href={ENGLISHFEED_DEMO_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.nav.downloadApp}
            </ComicButton>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {highlightBlocks.map((block, index) => (
            <ComicCard key={block.id} className="comic-shadow-xl text-center">
              <ComicTitle
                level={3}
                className="comic-title-no-shadow mb-4 min-w-0 break-words text-[var(--brand-red)]"
              >
                {block.title}
              </ComicTitle>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-4">{block.desc}</ComicText>
              {block.imageAfterDesc ? (
                <HomeAiPoweredCardImageAfterDesc src={block.imageAfterDesc.src} alt={block.imageAfterDesc.alt} />
              ) : null}
              <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
                {block.items.map((item, itemIndex) => (
                  <li key={`${block.id}-${itemIndex}`}>• {item}</li>
                ))}
              </ul>
            </ComicCard>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Same framing as in-person-learning pricing practice photos. */
function OnsitePracticePhotoFrameHome({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="mx-auto mb-6 w-full rounded-xl bg-[var(--brand-gray)] p-3 sm:p-3.5 comic-border-thick comic-shadow-xl">
      <div className="overflow-hidden rounded-lg border-4 border-[var(--comic-black)] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),inset_0_-3px_0_rgba(0,26,72,0.18)]">
        <img
          src={src}
          alt={alt}
          width={1200}
          height={800}
          className="block aspect-[3/2] w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      </div>
    </figure>
  );
}

function OneOnOneSupportSection() {
  const { t } = useI18n();
  const ol = t.onlineLearning;
  const ip = t.inPersonLearning;

  const onsiteChecklistItems = [
    ip.privateItem1,
    ip.privateItem2,
    ip.privateItem3,
    ip.privateItem4,
    ip.privateItem5,
    ip.privateItem6,
  ] as const;

  const liteCard = (
    <ComicCard className="home-online-coaching-card comic-shadow-lg flex h-full min-h-0 flex-col text-center">
      <ComicTitle level={4} className="comic-title-no-shadow mb-2 pb-1 text-[var(--comic-primary)]">
        {t.home.oneOnOneSupportOnlineCoachingTitle}
      </ComicTitle>
      <ComicText size="md" weight="bold" className="mb-4 text-[var(--comic-dark)]">
        {ol.heroDesc}
      </ComicText>
      <OnsitePracticePhotoFrameHome
        src={HOME_ONLINE_ONE_ON_ONE_COACHING_URL}
        alt={String(ol.subscriptionLitePhotoAlt)}
      />
      <ComicFeatureChecklist
        splitLabelAfterColon
        badgeColors={ONE_ON_ONE_HOME_CHECKLIST_BADGE_COLORS}
        items={[ol.premiumItem1, ol.premiumItem2, ol.premiumItem3]}
      />
      <div className="mt-auto flex w-full flex-col items-center gap-3">
        <div className="comic-text text-center text-xl font-bold leading-tight text-[var(--comic-dark)]">
          {t.home.oneOnOneSupportLitePlanLabel}
        </div>
        <ComicButton variant="warning" size="sm" className="w-full sm:w-auto" href="/online-learning#subscription-plans">
          {ol.explorePlans}
        </ComicButton>
      </div>
    </ComicCard>
  );

  const onsiteCard = (
    <ComicCard className="home-onsite-coaching-card comic-shadow-lg flex h-full min-h-0 flex-col text-center">
      <ComicTitle level={4} className="comic-title-no-shadow mb-2 pb-1 text-[var(--comic-primary)]">
        {t.home.oneOnOneSupportOnsiteCoachingTitle}
      </ComicTitle>
      <ComicText size="md" weight="bold" className="mb-4 text-[var(--comic-dark)]">
        {t.home.oneOnOneSupportOnsiteIntro}
      </ComicText>
      <OnsitePracticePhotoFrameHome src={ONSITE_ONE_ON_ONE_PRACTICE_URL} alt={String(ip.privatePhotoAlt)} />
      <ComicFeatureChecklist
        badgeColors={ONE_ON_ONE_HOME_CHECKLIST_BADGE_COLORS}
        items={[...onsiteChecklistItems]}
      />
      <div className="mt-auto flex w-full flex-col items-center gap-3">
        <div className="comic-text text-center text-xl font-bold leading-tight text-[var(--comic-dark)]">
          {t.home.oneOnOneSupportSessionsTypeLabel}
        </div>
        <ComicButton
          variant="warning"
          size="sm"
          className="w-full sm:w-auto"
          href="/in-person-learning#in-person-practice-options"
        >
          {t.home.oneOnOneSupportExploreSessionsButton}
        </ComicButton>
      </div>
    </ComicCard>
  );

  return (
    <section
      id="one-on-one-support"
      className="bg-[var(--brand-red)] py-24 px-4 comic-pattern-dots"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 text-center">
          <ComicTitle level={2} className="comic-text-white comic-title-no-shadow mb-8">
            <span className="mx-auto flex w-max max-w-full flex-col items-center px-3 text-center">
              <span className="block">{t.home.oneOnOneSupportTitle}</span>
              <span className="mt-3 block max-w-full text-center text-base font-bold leading-snug tracking-normal text-[var(--brand-gray)] sm:mt-3 sm:text-lg md:mt-4 md:text-xl lg:text-2xl lg:leading-tight">
                {t.home.oneOnOneSupportTagline}
              </span>
            </span>
          </ComicTitle>
        </div>

        <div className="hidden gap-8 md:grid md:grid-cols-2">{liteCard}{onsiteCard}</div>

        <div className="md:hidden space-y-6">
          {onsiteCard}
          {liteCard}
        </div>
      </div>
    </section>
  );
}

// Situational English Game Section
function _SituationalGameSection() {
  return (
    <section id="situational-game" className="max-w-6xl mx-auto py-24 px-4">
      <div className="text-center mb-16">
        <ComicTitle level={2} className="mb-8 text-[var(--comic-success)]">
          🎮 Situational English Game
        </ComicTitle>
        <ComicText size="lg" className="text-[var(--comic-dark)] font-bold max-w-4xl mx-auto">
          Master real-world English through gamified scenarios and interactive challenges. Learn by doing!
        </ComicText>
      </div>
      
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
        <ComicCard className="comic-shadow-xl text-center">
          <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
            🏢 Business Scenarios
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            Practice professional English in realistic business situations
          </ComicText>
          <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
            <li>• Job interviews</li>
            <li>• Client meetings</li>
            <li>• Presentations</li>
            <li>• Email writing</li>
          </ul>
          <ComicButton variant="primary" size="sm">
            Play Business Game
          </ComicButton>
        </ComicCard>
        
        <ComicCard className="comic-shadow-xl text-center">
          <ComicTitle level={3} className="mb-4 text-[var(--comic-secondary)]">
            🛒 Daily Life Scenarios
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            Navigate everyday situations with confidence
          </ComicText>
          <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
            <li>• Shopping & dining</li>
            <li>• Travel & transportation</li>
            <li>• Healthcare visits</li>
            <li>• Social interactions</li>
          </ul>
          <ComicButton variant="secondary" size="sm">
            Play Daily Life Game
          </ComicButton>
        </ComicCard>
        
        <ComicCard className="comic-shadow-xl text-center">
          <ComicTitle level={3} className="mb-4 text-[var(--comic-warning)]">
            🎓 Academic Scenarios
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            Excel in academic and educational settings
          </ComicText>
          <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
            <li>• Classroom discussions</li>
            <li>• Research presentations</li>
            <li>• Group projects</li>
            <li>• Academic writing</li>
          </ul>
          <ComicButton variant="warning" size="sm">
            Play Academic Game
          </ComicButton>
        </ComicCard>
      </div>
      
      {/* Game Features */}
      <div className="comic-bg-success py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
        <ComicTitle level={3} className="comic-text-white text-center mb-8">
          🏆 Game Features & Leaderboards
        </ComicTitle>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-success)]">
              🎯 AI Evaluation
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold">
              Get instant feedback on your performance
            </ComicText>
          </ComicCard>
          
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-warning)]">
              🏅 Points & Badges
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold">
              Earn rewards for your achievements
            </ComicText>
          </ComicCard>
          
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-primary)]">
              🏆 Leaderboards
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold">
              Compete with learners worldwide
            </ComicText>
          </ComicCard>
          
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-secondary)]">
              🎮 Interactive Challenges
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold">
              Voice-based interactive scenarios
            </ComicText>
          </ComicCard>
        </div>
        
        <div className="text-center mt-8">
          <ComicButton variant="warning" size="lg">
            🚀 Start Playing Now!
          </ComicButton>
        </div>
      </div>
    </section>
  );
}

// Teacher Resources Section
function _TeacherResourcesSection() {
  return (
    <section id="teacher-resources" className="comic-bg-danger py-24 px-4 comic-pattern-dots">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <ComicTitle level={2} className="comic-text-white mb-8">
            🛍️ Teacher Resources (Shop)
          </ComicTitle>
          <ComicText size="lg" className="comic-text-white font-bold max-w-4xl mx-auto">
            Professional resources for English teachers. Lesson plans, worksheets, and multimedia content to enhance your teaching.
          </ComicText>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
              📋 Lesson Plans
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Ready-to-use lesson plans for all levels
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Beginner to Advanced</li>
              <li>• Grammar & Vocabulary</li>
              <li>• Speaking & Listening</li>
              <li>• Business English</li>
            </ul>
            <ComicButton variant="primary" size="sm">
              Browse Lesson Plans
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-secondary)]">
              📄 Worksheets & Activities
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Interactive worksheets and classroom activities
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Printable worksheets</li>
              <li>• Group activities</li>
              <li>• Assessment tools</li>
              <li>• Homework assignments</li>
            </ul>
            <ComicButton variant="secondary" size="sm">
              View Worksheets
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-success)]">
              🎵 Audio & Video Resources
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              High-quality multimedia content for your lessons
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Pronunciation guides</li>
              <li>• Listening exercises</li>
              <li>• Video lessons</li>
              <li>• Cultural content</li>
            </ul>
            <ComicButton variant="success" size="sm">
              Explore Media
            </ComicButton>
          </ComicCard>
        </div>
        
        {/* Resource Bundles */}
        <div className="comic-bg-primary py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
          <ComicTitle level={3} className="comic-text-white text-center mb-8">
            📦 Resource Bundles
          </ComicTitle>
          <div className="grid md:grid-cols-3 gap-6">
            <ComicCard className="comic-shadow-lg text-center">
              <ComicTitle level={4} className="mb-4 text-[var(--comic-primary)]">
                🎯 Starter Bundle
              </ComicTitle>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
                Perfect for new teachers
              </ComicText>
              <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
                <li>• 50 lesson plans</li>
                <li>• 100 worksheets</li>
                <li>• Basic audio content</li>
              </ul>
              <ComicButton variant="primary" size="sm">
                Get Starter Bundle
              </ComicButton>
            </ComicCard>
            
            <ComicCard className="comic-shadow-lg text-center border-4 border-[var(--comic-warning)]">
              <ComicTitle level={4} className="mb-4 text-[var(--comic-warning)]">
                ⭐ Professional Bundle
              </ComicTitle>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
                Most popular choice
              </ComicText>
              <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
                <li>• 200 lesson plans</li>
                <li>• 500 worksheets</li>
                <li>• Full audio/video library</li>
                <li>• Assessment tools</li>
              </ul>
              <ComicButton variant="warning" size="sm">
                Get Professional Bundle
              </ComicButton>
            </ComicCard>
            
            <ComicCard className="comic-shadow-lg text-center">
              <ComicTitle level={4} className="mb-4 text-[var(--comic-danger)]">
                👑 Premium Bundle
              </ComicTitle>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
                Everything you need
              </ComicText>
              <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
                <li>• Unlimited access</li>
                <li>• Custom content creation</li>
                <li>• Priority support</li>
                <li>• New resources monthly</li>
              </ul>
              <ComicButton variant="danger" size="sm">
                Get Premium Bundle
              </ComicButton>
            </ComicCard>
          </div>
        </div>
      </div>
    </section>
  );
}

// In-Person Learning Section
function _InPersonLearningSection() {
  return (
    <section id="in-person-learning" className="max-w-6xl mx-auto py-24 px-4">
      <div className="text-center mb-16">
        <ComicTitle level={2} className="mb-8 text-[var(--comic-purple)]">
          👥 In-Person Learning
        </ComicTitle>
        <ComicText size="lg" className="text-[var(--comic-dark)] font-bold max-w-4xl mx-auto">
          Connect with expert teachers and fellow learners through personalized in-person sessions and group classes.
        </ComicText>
      </div>
      
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
        <ComicCard className="comic-shadow-xl text-center">
          <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
            👤 Private Lessons
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            One-on-one personalized instruction
          </ComicText>
          <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
            <li>• Customized curriculum</li>
            <li>• Flexible scheduling</li>
            <li>• Individual attention</li>
            <li>• Progress tracking</li>
          </ul>
          <ComicButton variant="primary" size="sm">
            Book Private Lesson
          </ComicButton>
        </ComicCard>
        
        <ComicCard className="comic-shadow-xl text-center">
          <ComicTitle level={3} className="mb-4 text-[var(--comic-secondary)]">
            👥 Small Group Classes
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            Learn with peers in intimate group settings
          </ComicText>
          <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
            <li>• 3-6 students per class</li>
            <li>• Interactive discussions</li>
            <li>• Peer learning</li>
            <li>• Affordable rates</li>
          </ul>
          <ComicButton variant="secondary" size="sm">
            Join Group Class
          </ComicButton>
        </ComicCard>
        
        <ComicCard className="comic-shadow-xl text-center">
          <ComicTitle level={3} className="mb-4 text-[var(--comic-warning)]">
            🎓 Workshops & Seminars
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            Intensive learning experiences for specific skills
          </ComicText>
          <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
            <li>• Business English workshops</li>
            <li>• Pronunciation intensives</li>
            <li>• Exam preparation</li>
            <li>• Cultural immersion</li>
          </ul>
          <ComicButton variant="warning" size="sm">
            View Workshops
          </ComicButton>
        </ComicCard>
      </div>
      
      {/* Booking System */}
      <div className="comic-bg-purple py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
        <ComicTitle level={3} className="comic-text-white text-center mb-8">
          📅 Book Your Session
        </ComicTitle>
        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <ComicText className="comic-text-white font-bold mb-6">
              Choose your preferred learning style and schedule your session today!
            </ComicText>
            <div className="space-y-4">
              <ComicButton variant="warning" size="lg" className="w-full">
                📅 View Available Times
              </ComicButton>
              <ComicButton variant="secondary" size="lg" className="w-full">
                💬 Chat with Our Team
              </ComicButton>
            </div>
          </div>
          <div className="comic-bg-white p-6 rounded-lg comic-border comic-shadow-md">
            <ComicTitle level={4} className="text-[var(--comic-dark)] mb-4">
              🕒 Available Time Slots
            </ComicTitle>
            <div className="space-y-2 text-[var(--comic-dark)]">
              <div className="flex justify-between">
                <span>Monday - Friday:</span>
                <span className="font-bold">9 AM - 8 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Saturday:</span>
                <span className="font-bold">10 AM - 6 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Sunday:</span>
                <span className="font-bold">2 PM - 6 PM</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Community Section
function _CommunitySection() {
  return (
    <section id="community" className="comic-bg-pink py-24 px-4 comic-pattern-stripes">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <ComicTitle level={2} className="comic-text-white mb-8">
            🌍 Community
          </ComicTitle>
          <ComicText size="lg" className="comic-text-white font-bold max-w-4xl mx-auto">
            Connect with fellow learners, practice together, and grow as part of our vibrant English learning community.
          </ComicText>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
              💬 Discussion Forum
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Ask questions and share knowledge with the community
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Grammar discussions</li>
              <li>• Cultural exchanges</li>
              <li>• Study tips & tricks</li>
              <li>• Success stories</li>
            </ul>
            <ComicButton variant="primary" size="sm">
              Join Forum
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-secondary)]">
              👥 Study Groups
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Find study partners and practice together
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Language exchange partners</li>
              <li>• Group study sessions</li>
              <li>• Peer practice</li>
              <li>• Accountability buddies</li>
            </ul>
            <ComicButton variant="secondary" size="sm">
              Find Study Group
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-success)]">
              🎉 Events & Challenges
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Participate in community events and challenges
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Weekly speaking challenges</li>
              <li>• Writing competitions</li>
              <li>• Cultural events</li>
              <li>• Virtual meetups</li>
            </ul>
            <ComicButton variant="success" size="sm">
              View Events
            </ComicButton>
          </ComicCard>
        </div>
        
        {/* Community Stats */}
        <div className="comic-bg-primary py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
          <ComicTitle level={3} className="comic-text-white text-center mb-8">
            📊 Our Growing Community
          </ComicTitle>
          <div className="grid md:grid-cols-4 gap-6">
            <div className="text-center">
              <ComicTitle level={4} className="comic-text-white mb-2">
                10,000+
              </ComicTitle>
              <ComicText className="comic-text-white font-bold">
                Active Learners
              </ComicText>
            </div>
            <div className="text-center">
              <ComicTitle level={4} className="comic-text-white mb-2">
                50+
              </ComicTitle>
              <ComicText className="comic-text-white font-bold">
                Countries
              </ComicText>
            </div>
            <div className="text-center">
              <ComicTitle level={4} className="comic-text-white mb-2">
                500+
              </ComicTitle>
              <ComicText className="comic-text-white font-bold">
                Study Groups
              </ComicText>
            </div>
            <div className="text-center">
              <ComicTitle level={4} className="comic-text-white mb-2">
                24/7
              </ComicTitle>
              <ComicText className="comic-text-white font-bold">
                Community Support
              </ComicText>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// About Us Section
function _AboutUsSection() {
  return (
    <section id="about-us" className="max-w-6xl mx-auto py-24 px-4">
      <div className="text-center mb-16">
        <ComicTitle level={2} className="mb-8 text-[var(--comic-primary)]">
          🏢 About Us
        </ComicTitle>
        <ComicText size="lg" className="text-[var(--comic-dark)] font-bold max-w-4xl mx-auto">
          Learn about our company, mission, team, and the local impact we're making in English education.
        </ComicText>
      </div>
      
      <div className="grid md:grid-cols-2 gap-12 mb-16">
        <ComicCard className="comic-shadow-xl">
          <ComicTitle level={3} className="mb-6 text-[var(--comic-primary)]">
            🎯 Our Story
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            Founded in 2020, Englishfully was born from a simple belief: learning English should be fun, engaging, and accessible to everyone. We combine cutting-edge AI technology with proven teaching methods to create an unparalleled learning experience.
          </ComicText>
          <ComicText className="text-[var(--comic-dark)] font-bold">
            Our platform has helped over 50,000 learners from 100+ countries improve their English skills and achieve their goals.
          </ComicText>
        </ComicCard>
        
        <ComicCard className="comic-shadow-xl">
          <ComicTitle level={3} className="mb-6 text-[var(--comic-secondary)]">
            🌍 Local Impact
          </ComicTitle>
          <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
            We're committed to making a positive impact in our local community and beyond. Through partnerships with schools, community centers, and non-profit organizations, we provide free English education to underserved populations.
          </ComicText>
          <ul className="text-[var(--comic-dark)] space-y-2">
            <li>• 500+ free lessons provided monthly</li>
            <li>• 20+ local school partnerships</li>
            <li>• Community outreach programs</li>
            <li>• Scholarship opportunities</li>
          </ul>
        </ComicCard>
      </div>
      
      {/* Team Section */}
      <div className="comic-bg-accent py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
        <ComicTitle level={3} className="comic-text-white text-center mb-8">
          👥 Meet Our Team
        </ComicTitle>
        <div className="grid md:grid-cols-3 gap-8">
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-primary)]">
              👨‍💼 Leadership Team
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Experienced educators and tech innovators leading the future of language learning
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2">
              <li>• 15+ years in education</li>
              <li>• AI & machine learning experts</li>
              <li>• TESOL certified instructors</li>
            </ul>
          </ComicCard>
          
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-secondary)]">
              👩‍🏫 Teaching Team
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Native English speakers and certified teachers from around the world
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2">
              <li>• 50+ certified instructors</li>
              <li>• Native speakers from 10+ countries</li>
              <li>• Specialized in various fields</li>
            </ul>
          </ComicCard>
          
          <ComicCard className="comic-shadow-lg text-center">
            <ComicTitle level={4} className="mb-4 text-[var(--comic-success)]">
              💻 Tech Team
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Innovative developers creating the next generation of learning technology
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2">
              <li>• AI & NLP specialists</li>
              <li>• Full-stack developers</li>
              <li>• UX/UI designers</li>
            </ul>
          </ComicCard>
        </div>
      </div>
    </section>
  );
}

// Blog Section
function _BlogSection() {
  return (
    <section id="blog" className="comic-bg-yellow py-24 px-4 comic-pattern-dots">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <ComicTitle level={2} className="comic-text-white mb-8">
            📝 Blog & Insights
          </ComicTitle>
          <ComicText size="lg" className="comic-text-white font-bold max-w-4xl mx-auto">
            Stay updated with the latest tips, AI in education insights, and gamified learning strategies.
          </ComicText>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          <ComicCard className="comic-shadow-xl">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
              💡 Learning Tips
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Expert advice to accelerate your English learning journey
            </ComicText>
            <ul className="text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Study techniques that work</li>
              <li>• Memory improvement strategies</li>
              <li>• Time management for learners</li>
              <li>• Motivation and goal setting</li>
            </ul>
            <ComicButton variant="primary" size="sm">
              Read Learning Tips
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-secondary)]">
              🤖 AI in Education
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Explore how artificial intelligence is revolutionizing language learning
            </ComicText>
            <ul className="text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Voice recognition technology</li>
              <li>• Personalized learning paths</li>
              <li>• Automated assessment tools</li>
              <li>• Future of AI in education</li>
            </ul>
            <ComicButton variant="secondary" size="sm">
              Explore AI Insights
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-success)]">
              🎮 Gamified Learning
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Discover how gamification makes learning more engaging and effective
            </ComicText>
            <ul className="text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Game design principles</li>
              <li>• Motivation psychology</li>
              <li>• Progress tracking systems</li>
              <li>• Community challenges</li>
            </ul>
            <ComicButton variant="success" size="sm">
              Learn About Gamification
            </ComicButton>
          </ComicCard>
        </div>
        
        {/* Featured Articles */}
        <div className="comic-bg-primary py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
          <ComicTitle level={3} className="comic-text-white text-center mb-8">
            🌟 Featured Articles
          </ComicTitle>
          <div className="grid md:grid-cols-2 gap-8">
            <ComicCard className="comic-shadow-lg">
              <ComicTitle level={4} className="mb-4 text-[var(--comic-primary)]">
                🚀 "How AI is Transforming English Learning in 2024"
              </ComicTitle>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
                Discover the latest AI innovations that are making English learning more personalized and effective than ever before.
              </ComicText>
              <ComicButton variant="primary" size="sm">
                Read Full Article
              </ComicButton>
            </ComicCard>
            
            <ComicCard className="comic-shadow-lg">
              <ComicTitle level={4} className="mb-4 text-[var(--comic-secondary)]">
                🎯 "5 Gamification Strategies That Actually Work"
              </ComicTitle>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
                Learn about proven gamification techniques that keep learners engaged and motivated throughout their English journey.
              </ComicText>
              <ComicButton variant="secondary" size="sm">
                Read Full Article
              </ComicButton>
            </ComicCard>
          </div>
        </div>
      </div>
    </section>
  );
}

// Contact Section
function _ContactSection() {
  return (
    <section id="contact" className="max-w-6xl mx-auto py-24 px-4">
      <div className="text-center mb-16">
        <ComicTitle level={2} className="mb-8 text-[var(--comic-dark)]">
          📞 Contact Us
        </ComicTitle>
        <ComicText size="lg" className="text-[var(--comic-dark)] font-bold max-w-4xl mx-auto">
          Get in touch with our support team, send inquiries, or share your feedback. We're here to help!
        </ComicText>
      </div>
      
      <div className="grid md:grid-cols-2 gap-12 mb-16">
        <ComicCard className="comic-shadow-xl">
          <ComicTitle level={3} className="mb-6 text-[var(--comic-primary)]">
            💬 Get Support
          </ComicTitle>
          <div className="space-y-4">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 comic-bg-primary rounded-full flex items-center justify-center">
                <span className="text-white font-bold">📧</span>
              </div>
              <div>
                <ComicText className="text-[var(--comic-dark)] font-bold">Email Support</ComicText>
                <ComicText className="text-[var(--comic-dark)]">support@englishfully.com</ComicText>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 comic-bg-secondary rounded-full flex items-center justify-center">
                <span className="text-white font-bold">💬</span>
              </div>
              <div>
                <ComicText className="text-[var(--comic-dark)] font-bold">Live Chat</ComicText>
                <ComicText className="text-[var(--comic-dark)]">Available 24/7</ComicText>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 comic-bg-warning rounded-full flex items-center justify-center">
                <span className="text-white font-bold">📱</span>
              </div>
              <div>
                <ComicText className="text-[var(--comic-dark)] font-bold">Phone Support</ComicText>
                <ComicText className="text-[var(--comic-dark)]">+1 (555) 123-4567</ComicText>
              </div>
            </div>
          </div>
        </ComicCard>
        
        <ComicCard className="comic-shadow-xl">
          <ComicTitle level={3} className="mb-6 text-[var(--comic-secondary)]">
            📝 Send Feedback
          </ComicTitle>
          <div className="space-y-4">
            <div>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Name</ComicText>
              <input type="text" className="w-full comic-input" placeholder="Your name" />
            </div>
            <div>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Email</ComicText>
              <input type="email" className="w-full comic-input" placeholder="your@email.com" />
            </div>
            <div>
              <ComicText className="text-[var(--comic-dark)] font-bold mb-2">Message</ComicText>
              <textarea className="w-full comic-textarea h-24" placeholder="Your message..."></textarea>
            </div>
            <ComicButton variant="primary" size="lg" className="w-full">
              Send Message
            </ComicButton>
          </div>
        </ComicCard>
      </div>
    </section>
  );
}

// Smart Visa Info Section
function _SmartVisaInfoSection() {
  return (
    <section id="smart-visa" className="comic-bg-accent py-24 px-4 comic-pattern-zigzag">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <ComicTitle level={2} className="comic-text-white mb-8">
            🚀 Smart Visa Info
          </ComicTitle>
          <ComicText size="lg" className="comic-text-white font-bold max-w-4xl mx-auto">
            Discover how our innovative AI technology, situational game, and local impact make Englishfully a standout choice for Smart Visa applications.
          </ComicText>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-primary)]">
              🤖 AI Innovation
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Cutting-edge artificial intelligence that revolutionizes language learning
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Advanced voice recognition</li>
              <li>• Personalized learning paths</li>
              <li>• Real-time feedback systems</li>
              <li>• Machine learning algorithms</li>
            </ul>
            <ComicButton variant="primary" size="sm">
              Learn More About AI
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-secondary)]">
              🎮 Situational Game
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Revolutionary gamified learning experience with real-world scenarios
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Interactive voice challenges</li>
              <li>• AI-powered evaluation</li>
              <li>• Global leaderboards</li>
              <li>• Real-world applications</li>
            </ul>
            <ComicButton variant="secondary" size="sm">
              Try the Game
            </ComicButton>
          </ComicCard>
          
          <ComicCard className="comic-shadow-xl text-center">
            <ComicTitle level={3} className="mb-4 text-[var(--comic-success)]">
              🌍 Local Impact
            </ComicTitle>
            <ComicText className="text-[var(--comic-dark)] font-bold mb-4">
              Making a positive difference in our community and beyond
            </ComicText>
            <ul className="text-left text-[var(--comic-dark)] space-y-2 mb-6">
              <li>• Free education programs</li>
              <li>• School partnerships</li>
              <li>• Community outreach</li>
              <li>• Social responsibility</li>
            </ul>
            <ComicButton variant="success" size="sm">
              View Our Impact
            </ComicButton>
          </ComicCard>
        </div>
        
        {/* Innovation Highlights */}
        <div className="comic-bg-primary py-12 px-8 rounded-xl comic-border-thick comic-shadow-xl">
          <ComicTitle level={3} className="comic-text-white text-center mb-8">
            🏆 Innovation Highlights
          </ComicTitle>
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <ComicText className="comic-text-white font-bold mb-4">
                Our platform represents the future of language education, combining:
              </ComicText>
              <ul className="comic-text-white space-y-2">
                <li>• AI-powered personalized learning</li>
                <li>• Gamified real-world scenarios</li>
                <li>• Advanced speech recognition</li>
                <li>• Global community building</li>
                <li>• Local community impact</li>
              </ul>
            </div>
            <div className="comic-bg-white p-6 rounded-lg comic-border comic-shadow-md">
              <ComicTitle level={4} className="text-[var(--comic-dark)] mb-4">
                📊 Key Metrics
              </ComicTitle>
              <div className="space-y-2 text-[var(--comic-dark)]">
                <div className="flex justify-between">
                  <span>Active Users:</span>
                  <span className="font-bold">50,000+</span>
                </div>
                <div className="flex justify-between">
                  <span>Countries Served:</span>
                  <span className="font-bold">100+</span>
                </div>
                <div className="flex justify-between">
                  <span>AI Accuracy:</span>
                  <span className="font-bold">95%+</span>
                </div>
                <div className="flex justify-between">
                  <span>User Satisfaction:</span>
                  <span className="font-bold">4.9/5</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-[var(--comic-light)]">
      <HomeSection />
      <BoiRecognitionSection />
      <MissionSection />
      <AIFeaturesSection />
      <OneOnOneSupportSection />
      <BlogNewsletterSection fullWidthSlantedStripes />
      <div className="flex-grow" />
      <Footer />
    </div>
  );
}

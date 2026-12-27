import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  BrainCircuit,
  CheckCircle2,
  CloudRain,
  Compass,
  Droplets,
  FileText,
  Home,
  Info,
  Loader2,
  MapPin,
  Menu,
  MessageSquareText,
  Moon,
  Package,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
  Wind,
  X,
  AlertTriangle,
  Activity,
  ChevronDown,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ScrollReveal } from '../components/ScrollReveal';
import { WeatherIcon } from '../components/WeatherIcon';
import { RiskLabel } from '../components/RiskBadge';
import { KP_LOCATIONS, RISK_COLORS } from '../data/kpLocations';
import { PREPAREDNESS_TOPICS, RISK_CATEGORY_GUIDES } from '../data/preparednessData';
import { api } from '../lib/api';
import type {
  AppRoute,
  KPLocation,
  PreparednessTopicId,
  SavedLocationItem,
  UserProfile,
  WeatherData,
} from '../types';

import heroFloodedRiverImg from '../assets/images/webp/hero_flooded_river.webp';
import kpValleyRiverImg from '../assets/images/webp/kp_valley_river.webp';
import preparednessCtaStormImg from '../assets/images/webp/preparedness_cta_storm.webp';
import emergencyKitPhotoImg from '../assets/images/webp/emergency_kit_photo.webp';
import aerialFloodImg from '../assets/images/webp/aerial_flood.webp';
import heavyRainImg from '../assets/images/webp/heavy_rain.webp';
import satelliteStormImg from '../assets/images/webp/satellite_storm.webp';
import floodedRoadImg from '../assets/images/webp/flooded_road.webp';
import riverReservoirImg from '../assets/images/webp/river_reservoir.webp';
import emergencyRescueImg from '../assets/images/webp/emergency_rescue.webp';

interface HomePageProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigate: (
    route: AppRoute,
    options?: { focusLocation?: string; assistantPrompt?: string; preparednessTopic?: PreparednessTopicId }
  ) => void;
  user: UserProfile | null;
  savedLocations: SavedLocationItem[];
  onToggleSaveLocation: (loc: { name: string; region: string; lat: number; lng: number }) => void;
}

const REGION_IMAGES: Record<string, string> = {
  peshawar: floodedRoadImg,
  nowshera: aerialFloodImg,
  charsadda: riverReservoirImg,
  swat: kpValleyRiverImg,
  mardan: heavyRainImg,
  'di-khan': satelliteStormImg,
};

const PROCESS_STEPS = [
  {
    number: '01',
    title: 'Collect Environmental Data',
    icon: CloudRain,
    text: 'Combine live Open-Meteo rainfall forecasts, historical weather archive records, and user-entered river water level, soil moisture, and drainage readings.',
  },
  {
    number: '02',
    title: 'Analyze Weather & Historical Patterns',
    icon: TrendingUp,
    text: 'Inspect 7-day precipitation outlooks, seasonal archive trends, and uploaded CSV records to spot recurring monsoon stress and correlations.',
  },
  {
    number: '03',
    title: 'Estimate Flood Risk',
    icon: BrainCircuit,
    text: 'Run transparent server-side Logistic Regression or Random Forest demonstration classifiers to categorize Low, Moderate, High, or Severe risk with clear factor breakdowns.',
  },
  {
    number: '04',
    title: 'Generate Preparedness Recommendations',
    icon: ShieldCheck,
    text: 'Stream concise Gemini-powered emergency guidance, check off household readiness items, and export printable PDF reports and preparedness guides.',
  },
];

const PREPAREDNESS_META: Record<
  PreparednessTopicId,
  { icon: React.ComponentType<{ className?: string }>; image?: string }
> = {
  before: { icon: CloudRain, image: heavyRainImg },
  during: { icon: ShieldAlert, image: emergencyRescueImg },
  after: { icon: CheckCircle2, image: floodedRoadImg },
  'family-plan': { icon: Users },
  'emergency-kit': { icon: Package, image: emergencyKitPhotoImg },
  'home-safety': { icon: Home },
};

const ASSISTANT_PROMPTS = [
  'Explain my flood risk.',
  'How should I prepare for heavy rainfall?',
  'What belongs in an emergency kit?',
  'What should I do during flooding?',
];

export const HomePage: React.FC<HomePageProps> = ({
  theme,
  onToggleTheme,
  onNavigate,
  user,
  savedLocations,
  onToggleSaveLocation,
}) => {
  const [headerSolid, setHeaderSolid] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const heroBgRef = useRef<HTMLImageElement>(null);
  const ctaBgRef = useRef<HTMLImageElement>(null);
  const ctaSectionRef = useRef<HTMLElement>(null);

  // Live weather spotlight state (real Open-Meteo data, never fabricated)
  const [spotlightLocId, setSpotlightLocId] = useState<string>(KP_LOCATIONS[0].id);
  const [spotlightWeather, setSpotlightWeather] = useState<WeatherData | null>(null);
  const [spotlightLoading, setSpotlightLoading] = useState(false);
  const [spotlightError, setSpotlightError] = useState<string | null>(null);

  // Active modals
  const [activeLocation, setActiveLocation] = useState<KPLocation | null>(null);
  const [modalWeather, setModalWeather] = useState<WeatherData | null>(null);
  const [modalWeatherLoading, setModalWeatherLoading] = useState(false);
  const [modalWeatherError, setModalWeatherError] = useState<string | null>(null);
  const [activeTopicId, setActiveTopicId] = useState<PreparednessTopicId | null>(null);

  const selectedSpotlightLoc = useMemo(
    () => KP_LOCATIONS.find((l) => l.id === spotlightLocId) || KP_LOCATIONS[0],
    [spotlightLocId]
  );

  const activeTopic = useMemo(
    () => PREPAREDNESS_TOPICS.find((t) => t.id === activeTopicId) || null,
    [activeTopicId]
  );

  // Lightweight GPU scroll-driven parallax & header transition
  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const handleScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const y = window.scrollY;
        setHeaderSolid(y > 36);

        if (!prefersReduced) {
          if (heroBgRef.current && y < window.innerHeight * 1.4) {
            const translateY = Math.round(y * 0.22);
            heroBgRef.current.style.transform = `translate3d(0, ${translateY}px, 0) scale(1.06)`;
          }
          if (ctaBgRef.current && ctaSectionRef.current) {
            const rect = ctaSectionRef.current.getBoundingClientRect();
            const vh = window.innerHeight;
            if (rect.top < vh && rect.bottom > 0) {
              const progress = (rect.top - vh / 2) / vh;
              const offset = Math.round(progress * 42);
              ctaBgRef.current.style.transform = `translate3d(0, ${offset}px, 0) scale(1.12)`;
            }
          }
        }
      });
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const fetchSpotlightWeather = useCallback(async (loc: KPLocation, forceRefresh = false) => {
    setSpotlightLoading(true);
    setSpotlightError(null);
    try {
      const data = await api.getWeather({
        lat: loc.lat,
        lng: loc.lng,
        name: loc.name,
        region: 'Khyber Pakhtunkhwa, Pakistan',
        forceRefresh,
      });
      setSpotlightWeather(data);
    } catch (err: unknown) {
      setSpotlightWeather(null);
      setSpotlightError(
        err instanceof Error ? err.message : 'Live weather is currently unavailable.'
      );
    } finally {
      setSpotlightLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSpotlightWeather(selectedSpotlightLoc);
  }, [selectedSpotlightLoc, fetchSpotlightWeather]);

  const openLocationDetail = useCallback(async (loc: KPLocation) => {
    setActiveLocation(loc);
    setModalWeather(null);
    setModalWeatherError(null);
    setModalWeatherLoading(true);
    try {
      const data = await api.getWeather({
        lat: loc.lat,
        lng: loc.lng,
        name: loc.name,
        region: 'Khyber Pakhtunkhwa, Pakistan',
      });
      setModalWeather(data);
    } catch (err: unknown) {
      setModalWeatherError(
        err instanceof Error ? err.message : 'Live weather could not be loaded right now.'
      );
    } finally {
      setModalWeatherLoading(false);
    }
  }, []);

  const isLocationSaved = (name: string) =>
    savedLocations.some((s) => s.name.toLowerCase() === name.toLowerCase());

  return (
    <div className="min-h-screen bg-[#F5F8FC] dark:bg-[#080D18] text-[#172033] dark:text-[#F5F7FA] transition-colors duration-200 overflow-x-clip">
      {/* Clean Single-Row Top Navigation Bar */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
          headerSolid || mobileMenuOpen
            ? 'bg-white/95 dark:bg-[#07101D]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 shadow-sm'
            : 'bg-gradient-to-b from-[#061224]/78 via-[#061224]/38 to-transparent'
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`whitespace-nowrap shrink-0 cursor-pointer ${
              headerSolid || mobileMenuOpen ? 'text-slate-900 dark:text-white' : 'text-white'
            }`}
          >
            <BrandLogo size={28} />
          </button>

          <nav
            aria-label="Primary navigation"
            className={`hidden md:flex items-center gap-7 text-sm font-medium ${
              headerSolid ? 'text-slate-700 dark:text-slate-200' : 'text-white/92'
            }`}
          >
            <a
              href="#intelligence"
              className="whitespace-nowrap shrink-0 hover:text-[#0284C7] dark:hover:text-[#22D3EE] transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 hover:after:w-full after:h-px after:bg-current after:transition-all"
            >
              Capabilities
            </a>
            <a
              href="#weather-spotlight"
              className="whitespace-nowrap shrink-0 hover:text-[#0284C7] dark:hover:text-[#22D3EE] transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 hover:after:w-full after:h-px after:bg-current after:transition-all"
            >
              Weather
            </a>
            <a
              href="#explore-pakistan"
              className="whitespace-nowrap shrink-0 hover:text-[#0284C7] dark:hover:text-[#22D3EE] transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 hover:after:w-full after:h-px after:bg-current after:transition-all"
            >
              Regions
            </a>
            <a
              href="#preparedness-center"
              className="whitespace-nowrap shrink-0 hover:text-[#0284C7] dark:hover:text-[#22D3EE] transition-colors relative after:content-[''] after:absolute after:left-0 after:-bottom-1 after:w-0 hover:after:w-full after:h-px after:bg-current after:transition-all"
            >
              Preparedness
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                headerSolid || mobileMenuOpen
                  ? 'border-slate-300 dark:border-white/20 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                  : 'border-white/30 text-white hover:bg-white/15'
              }`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#051120] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className={`hidden sm:inline-flex items-center px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    headerSolid
                      ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                      : 'text-white hover:bg-white/15'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="hidden sm:inline-flex items-center px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#28A7E8] text-[#051120] hover:bg-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Get Started
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className={`md:hidden w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                headerSolid || mobileMenuOpen
                  ? 'border-slate-300 dark:border-white/20 text-slate-800 dark:text-white'
                  : 'border-white/30 text-white'
              }`}
            >
              {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>

        {/* Clean Mobile Navigation Sheet */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#07101D] px-5 py-4 space-y-3 text-sm">
            <div className="flex flex-col space-y-1">
              {[
                { href: '#intelligence', label: 'Capabilities' },
                { href: '#weather-spotlight', label: 'Weather' },
                { href: '#explore-pakistan', label: 'Regions' },
                { href: '#preparedness-center', label: 'Preparedness' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-2 rounded-lg font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  {link.label}
                </a>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex gap-2.5">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('overview');
                  }}
                  className="flex-1 py-2.5 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#051120] font-semibold text-xs cursor-pointer"
                >
                  Open Dashboard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('login');
                    }}
                    className="flex-1 py-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-slate-800 dark:text-white font-semibold text-xs cursor-pointer"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('overview');
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#051120] font-semibold text-xs cursor-pointer"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* SECTION 1 — FULL-SCREEN CINEMATIC HERO WITH CLEARLY VISIBLE FLOOD PHOTOGRAPHY */}
      <section className="relative min-h-[95svh] w-full flex items-center justify-center overflow-hidden bg-[#0A192F] pt-16">
        <img
          ref={heroBgRef}
          src={heroFloodedRiverImg}
          alt="Aerial view of a wide swollen monsoon river flowing through a populated green valley in northern Pakistan under dramatic storm clouds"
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
          style={{ transform: 'translate3d(0, 0, 0) scale(1.06)' }}
        />

        {/* Balanced deep navy gradient scrim — keeps the landscape unmistakably clear while ensuring crisp white text contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,22,42,0.58) 0%, rgba(10,25,47,0.28) 38%, rgba(10,25,47,0.54) 76%, rgba(8,13,24,0.92) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 64% 52% at 50% 48%, rgba(8,20,38,0.48) 0%, rgba(8,20,38,0.12) 72%, rgba(8,20,38,0.42) 100%)',
          }}
        />

        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center py-20">
          <h1 className="font-display text-[clamp(2.85rem,6.5vw,5rem)] font-extrabold text-white leading-[1.02] tracking-[0.06em] uppercase drop-shadow-[0_4px_24px_rgba(4,12,24,0.65)]">
            HYDROINTEL
          </h1>
          <p className="mt-3 font-display text-lg sm:text-2xl font-semibold text-[#BAE6FD] tracking-wide drop-shadow">
            Environmental Intelligence Platform
          </p>
          <p className="mt-2 font-display text-sm sm:text-base font-medium text-sky-100/95 tracking-wide drop-shadow">
            Predict Smarter. Prepare Better.
          </p>
          <p className="mt-6 text-base sm:text-lg text-slate-100 leading-relaxed max-w-2xl mx-auto drop-shadow-[0_2px_12px_rgba(4,12,24,0.55)] text-balance">
            Explore intelligent flood risk prediction, weather forecasting, environmental data analysis and emergency preparedness in one connected platform.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#28A7E8] text-[#051120] font-bold text-sm sm:text-base hover:bg-[#38BDF8] transition-colors shadow-xl cursor-pointer whitespace-nowrap"
            >
              <span>Explore Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                document.getElementById('intelligence')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#061224]/55 hover:bg-[#061224]/75 border border-white/40 text-white font-semibold text-sm sm:text-base backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Explore Intelligence
            </button>
          </div>

          <p className="mt-10 text-xs text-sky-100/80 tracking-wide">
            Khyber Pakhtunkhwa & Pakistan · Live Open-Meteo Data · Decision-Support Analytics
          </p>
        </div>

        <a
          href="#intelligence"
          aria-label="Scroll to capabilities"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/30 bg-[#061224]/40 text-white/85 hover:text-white hover:border-white/60 transition-colors backdrop-blur-sm"
        >
          <ChevronDown className="w-4 h-4" />
        </a>
      </section>

      {/* SECTION 2 — ENVIRONMENTAL INTELLIGENCE (4 LARGE PHOTOGRAPHIC CARDS) */}
      <section id="intelligence" className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-24">
        <ScrollReveal className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
            Environmental Intelligence
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Understand the Risk. See the Bigger Picture.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed">
            Four integrated intelligence modules designed to turn rainfall, river-stage context, and historical datasets into practical preparedness decisions.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              title: 'Flood Prediction',
              kicker: 'Machine Learning · 7 Parameters',
              description:
                'Estimate Low to Severe flood risk using Logistic Regression and Random Forest demonstration classifiers with transparent factor impact breakdowns.',
              image: heavyRainImg,
              alt: 'Heavy monsoon rainfall sweeping over mountain terrain',
              icon: BrainCircuit,
              route: 'predict' as AppRoute,
            },
            {
              title: 'Live Weather Intelligence',
              kicker: 'Open-Meteo Live API',
              description:
                'Track real-time temperature, rainfall, humidity, wind, 7-day precipitation outlooks, and historical rainfall trends across Khyber Pakhtunkhwa and beyond.',
              image: satelliteStormImg,
              alt: 'Satellite storm cloud systems moving over river basins',
              icon: CloudRain,
              route: 'weather' as AppRoute,
            },
            {
              title: 'Historical Flood Analysis',
              kicker: 'CSV Cleaning · Dynamic Charts',
              description:
                'Upload historical environmental CSV files to audit missing values, run median cleaning, compute Pearson correlations, and compare district patterns.',
              image: aerialFloodImg,
              alt: 'Aerial view of braided river floodplain terrain',
              icon: BarChart3,
              route: 'history' as AppRoute,
            },
            {
              title: 'Interactive Risk Mapping',
              kicker: 'Leaflet + OpenStreetMap',
              description:
                'Explore river basins across Peshawar, Nowshera, Charsadda, Swat, Mardan, and Dera Ismail Khan alongside your own custom prediction markers.',
              image: riverReservoirImg,
              alt: 'River valley and hydroelectric reservoir landscape',
              icon: MapPin,
              route: 'map' as AppRoute,
            },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <ScrollReveal key={card.title} delayMs={idx * 70} variant="scale">
                <button
                  type="button"
                  onClick={() => onNavigate(card.route)}
                  className="group relative w-full h-[300px] sm:h-[340px] rounded-2xl overflow-hidden text-left border border-slate-200 dark:border-white/10 hover:border-[#28A7E8]/70 transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-[#0B1628]"
                >
                  <img
                    src={card.image}
                    alt={card.alt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(8,20,38,0.16) 0%, rgba(8,20,38,0.48) 52%, rgba(8,15,28,0.92) 100%)',
                    }}
                  />
                  <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-110">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 group-hover:text-[#7DD3FC] transition-colors">
                        Explore <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#BAE6FD] mb-1.5">{card.kicker}</p>
                      <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-200/90 leading-relaxed max-w-lg">
                        {card.description}
                      </p>
                    </div>
                  </div>
                </button>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* SECTION 3 — LIVE WEATHER SPOTLIGHT (REAL OPEN-METEO API DATA) */}
      <section
        id="weather-spotlight"
        className="border-y border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1524] py-20 sm:py-24"
      >
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
          <ScrollReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
                Live Weather Spotlight
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                Weather Changes. Stay Prepared.
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8]">
                Live conditions and 7-day precipitation outlook fetched directly from Open-Meteo for Khyber Pakhtunkhwa districts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('weather')}
              className="self-start lg:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <span>Explore Weather Forecast</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </ScrollReveal>

          {/* District Segmented Selector */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {KP_LOCATIONS.map((loc) => {
              const active = loc.id === spotlightLocId;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSpotlightLocId(loc.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F]'
                      : 'bg-slate-100 dark:bg-[#172235] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1F2E47]'
                  }`}
                >
                  {loc.name}
                </button>
              );
            })}
          </div>

          <ScrollReveal variant="scale">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F5F8FC] dark:bg-[#131D30] p-6 sm:p-8">
              {spotlightLoading && !spotlightWeather ? (
                <div className="flex items-center justify-center gap-3 py-14 text-sm text-slate-500 dark:text-[#94A3B8]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#28A7E8]" />
                  <span>Loading live weather for {selectedSpotlightLoc.name}...</span>
                </div>
              ) : spotlightError ? (
                <div className="py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 text-sm text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                    <div>
                      <p className="font-semibold">Live weather unavailable for {selectedSpotlightLoc.name}</p>
                      <p className="text-xs mt-1 opacity-90">{spotlightError} No fabricated readings are displayed.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchSpotlightWeather(selectedSpotlightLoc, true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                </div>
              ) : spotlightWeather ? (
                <div className="space-y-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                      <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#1C2A42] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                        <WeatherIcon icon={spotlightWeather.current.icon} className="w-9 h-9" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                          {spotlightWeather.locationName} · {spotlightWeather.region}
                        </p>
                        <div className="flex items-baseline gap-3 mt-1">
                          <span className="font-mono text-4xl sm:text-5xl font-bold tabular-nums">
                            {spotlightWeather.current.temperatureC}°C
                          </span>
                          <span className="text-base font-semibold text-slate-700 dark:text-slate-200">
                            {spotlightWeather.current.condition}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 lg:gap-7 text-xs">
                      <div>
                        <p className="text-slate-500 dark:text-[#94A3B8] flex items-center gap-1">
                          <CloudRain className="w-3.5 h-3.5 text-[#1677C8] dark:text-[#28A7E8]" /> Rainfall
                        </p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                          {spotlightWeather.current.rainMm} mm
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-[#94A3B8] flex items-center gap-1">
                          <Droplets className="w-3.5 h-3.5 text-[#0DAD83] dark:text-[#16C79A]" /> Humidity
                        </p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                          {spotlightWeather.current.humidityPct}%
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-[#94A3B8] flex items-center gap-1">
                          <Wind className="w-3.5 h-3.5 text-slate-400" /> Wind Speed
                        </p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                          {spotlightWeather.current.windSpeedKmh} km/h
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500 dark:text-[#94A3B8]">Precip. Prob.</p>
                        <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                          {spotlightWeather.current.precipitationProbPct}%
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 7-Day Forecast Preview Strip */}
                  <div className="pt-5 border-t border-slate-200 dark:border-white/10">
                    <div className="flex items-center justify-between mb-3 text-xs text-slate-500 dark:text-[#94A3B8]">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        7-Day Forecast Preview
                      </span>
                      <span>
                        Source: Open-Meteo API · Updated{' '}
                        {new Date(spotlightWeather.fetchedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {spotlightWeather.cached ? ' (cached)' : ''}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                      {spotlightWeather.daily.map((d) => {
                        const dt = new Date(`${d.date}T00:00:00`);
                        const dayLabel = dt.toLocaleDateString('en-US', { weekday: 'short' });
                        const dateLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        return (
                          <div
                            key={d.date}
                            className={`rounded-xl p-3 border text-center flex flex-col items-center gap-1.5 ${
                              d.heavyRainIndicator
                                ? 'bg-orange-500/10 border-orange-500/35'
                                : 'bg-white dark:bg-[#172235] border-slate-200 dark:border-white/10'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-bold">{dayLabel}</p>
                              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{dateLabel}</p>
                            </div>
                            <WeatherIcon icon={d.icon} className="w-6 h-6" />
                            <p className="font-mono text-xs font-bold tabular-nums">
                              {d.tempMaxC}° <span className="font-normal text-slate-500">/ {d.tempMinC}°</span>
                            </p>
                            <p className="font-mono text-[11px] text-[#1677C8] dark:text-[#28A7E8] tabular-nums">
                              {d.precipitationMm} mm · {d.precipitationProbPct}%
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 4 — EXPLORE PAKISTAN (STICKY INTRO + INTERACTIVE LOCATION PHOTO CARDS) */}
      <section id="explore-pakistan" className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <ScrollReveal>
              <p className="text-xs font-semibold text-[#0DAD83] dark:text-[#16C79A] mb-2">
                Regional Focus · Khyber Pakhtunkhwa
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                Explore Environmental Conditions Across Pakistan.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                Select any focus district to inspect its river basin context, illustrative historical baseline, and live Open-Meteo weather readings.
              </p>
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1677C8] dark:text-[#28A7E8]" />
                <span>
                  District risk labels below represent illustrative <strong>demonstration baselines</strong>, not active official flood alerts. Always verify warnings with PDMA KP (1700) or NDMA Pakistan.
                </span>
              </p>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-[#172235] text-sm font-semibold hover:border-[#28A7E8] transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#1677C8] dark:text-[#28A7E8]" />
                <span>Open Interactive Map</span>
              </button>
            </ScrollReveal>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {KP_LOCATIONS.map((loc, idx) => (
              <ScrollReveal key={loc.id} delayMs={(idx % 2) * 80} variant="scale">
                <button
                  type="button"
                  onClick={() => openLocationDetail(loc)}
                  className="group relative w-full h-[250px] rounded-2xl overflow-hidden text-left border border-slate-200 dark:border-white/10 hover:border-[#28A7E8]/70 transition-all duration-300 hover:-translate-y-1 cursor-pointer bg-[#0B1628]"
                >
                  <img
                    src={REGION_IMAGES[loc.id] || riverReservoirImg}
                    alt={`${loc.name} river basin landscape`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(8,20,38,0.12) 0%, rgba(8,20,38,0.42) 48%, rgba(8,15,28,0.92) 100%)',
                    }}
                  />
                  <div className="relative z-10 h-full p-5 flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[11px] font-medium text-sky-100">
                      <span>{loc.elevationM} m elevation</span>
                      <span>Sample Baseline: {loc.baselineRisk}</span>
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">{loc.name}</h3>
                      <p className="mt-1 text-xs text-slate-200/90">{loc.riverBasin}</p>
                      <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] group-hover:text-white transition-colors">
                        View Weather & Details <ArrowRight className="w-3.5 h-3.5" />
                      </p>
                    </div>
                  </div>
                </button>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5 — STICKY STORYTELLING PROCESS SECTION */}
      <section className="border-y border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1524] py-20 sm:py-28">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
          <ScrollReveal className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
              How HYDROINTEL Works
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              From Environmental Data to Better Decisions.
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Sticky photographic anchor */}
            <div className="lg:col-span-6 lg:sticky lg:top-24">
              <ScrollReveal variant="scale">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 aspect-[16/10] bg-[#0A192F]">
                  <img
                    src={kpValleyRiverImg}
                    alt="Aerial photograph of a turquoise mountain river flowing through a terraced northern Pakistan valley beneath storm clouds"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 42%, rgba(8,18,34,0.88) 100%)',
                    }}
                  />
                  <div className="absolute bottom-5 left-5 right-5 text-white">
                    <p className="text-xs font-medium text-[#BAE6FD]">Connected Pipeline</p>
                    <p className="font-display text-lg font-bold mt-0.5">
                      Real Weather · ML Demo Engine · Historical Analytics · AI Assistant
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            </div>

            {/* Connected 4-step scrolling timeline */}
            <div className="lg:col-span-6 space-y-6 relative">
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-6 top-8 bottom-8 w-px bg-slate-200 dark:bg-white/15"
              />
              {PROCESS_STEPS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <ScrollReveal key={step.number} delayMs={idx * 90}>
                    <div className="relative flex gap-5 sm:gap-6 p-5 sm:p-6 rounded-2xl bg-[#F5F8FC] dark:bg-[#131D30] border border-slate-200 dark:border-white/10">
                      <div className="relative z-10 w-12 h-12 rounded-xl bg-white dark:bg-[#1C2A42] border border-slate-200 dark:border-white/15 flex items-center justify-center shrink-0 text-[#1677C8] dark:text-[#28A7E8]">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#0DAD83] dark:text-[#16C79A] tabular-nums">
                          Step {step.number}
                        </p>
                        <h3 className="font-display text-lg font-bold mt-0.5">{step.title}</h3>
                        <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                          {step.text}
                        </p>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 — FLOOD RISK CATEGORIES */}
      <section className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-24">
        <ScrollReveal className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
            Classification Guide
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
            Clear Flood Risk Categories
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8]">
            Every prediction pairs clear text labels and icons with consistent, accessible color coding so guidance is easy to read at a glance.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {RISK_CATEGORY_GUIDES.map((cat, idx) => {
            const c = RISK_COLORS[cat.level];
            return (
              <ScrollReveal key={cat.level} delayMs={idx * 70}>
                <div className="h-full rounded-2xl p-6 bg-white dark:bg-[#131D30] border border-slate-200 dark:border-white/10 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <RiskLabel level={cat.level} compact />
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                      {cat.range}
                    </span>
                  </div>
                  <div
                    className="h-1 w-12 rounded-full mb-4"
                    style={{ backgroundColor: c.hex }}
                    aria-hidden="true"
                  />
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {cat.meaning}
                  </p>
                  <p className="mt-auto pt-4 text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed border-t border-slate-100 dark:border-white/10">
                    <strong className="text-slate-800 dark:text-slate-100">Recommended: </strong>
                    {cat.recommendation}
                  </p>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* SECTION 7 — EMERGENCY PREPAREDNESS CENTER (6 INTERACTIVE CARDS) */}
      <section
        id="preparedness-center"
        className="border-y border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1524] py-20 sm:py-24"
      >
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
          <ScrollReveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#0DAD83] dark:text-[#16C79A] mb-2">
                Emergency Preparedness Center
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                Preparation Today Can Make a Difference Tomorrow.
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8]">
                Practical flood-safety guides, an interactive household checklist, verified Pakistan/KP emergency helplines, and printable PDF downloads.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('preparedness')}
              className="self-start lg:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0DAD83] dark:bg-[#16C79A] text-white dark:text-[#04241C] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <span>Open Full Checklist & PDF</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PREPAREDNESS_TOPICS.map((topic, idx) => {
              const meta = PREPAREDNESS_META[topic.id];
              const Icon = meta.icon;
              return (
                <ScrollReveal key={topic.id} delayMs={idx * 55}>
                  <button
                    type="button"
                    onClick={() => setActiveTopicId(topic.id)}
                    className="group w-full h-full rounded-2xl overflow-hidden text-left border border-slate-200 dark:border-white/10 bg-[#F5F8FC] dark:bg-[#131D30] hover:border-[#0DAD83]/70 dark:hover:border-[#16C79A]/70 transition-all duration-200 hover:-translate-y-1 flex flex-col cursor-pointer"
                  >
                    {meta.image && (
                      <div className="h-36 w-full overflow-hidden bg-[#0A192F]">
                        <img
                          src={meta.image}
                          alt={topic.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-xs font-medium text-[#0A8A68] dark:text-[#16C79A]">
                          {topic.phaseLabel}
                        </span>
                        <Icon className="w-4 h-4 text-slate-400 group-hover:text-[#0DAD83] dark:group-hover:text-[#16C79A] transition-colors" />
                      </div>
                      <h3 className="font-display text-lg font-bold">{topic.title}</h3>
                      <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                        {topic.shortDesc}
                      </p>
                      <span className="mt-auto pt-4 text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] inline-flex items-center gap-1">
                        Read Guide <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 8 — AI ASSISTANT SHOWCASE (NO FAKE AI RESPONSES) */}
      <section className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-24">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131D30] p-7 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <ScrollReveal className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
              Environmental AI Assistant
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Ask. Understand. Prepare.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed">
              Get real, streaming safety guidance grounded in your latest prediction results and live weather context—only generated when you open the live assistant.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="mt-7 inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Open AI Assistant</span>
            </button>
          </ScrollReveal>

          <ScrollReveal className="lg:col-span-6" delayMs={80}>
            <p className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] mb-3">
              Select a question to ask the live assistant:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ASSISTANT_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onNavigate('assistant', { assistantPrompt: q })}
                  className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-[#F5F8FC] dark:bg-[#0D1524] hover:border-[#28A7E8] text-left text-sm font-medium transition-colors flex items-start justify-between gap-3 cursor-pointer"
                >
                  <span>{q}</span>
                  <ArrowRight className="w-4 h-4 text-[#1677C8] dark:text-[#28A7E8] shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Clicking any question sends it directly to the live Gemini endpoint. No pre-written AI replies are shown in this preview.
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 9 — REPORTS AND INSIGHTS */}
      <section className="border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1524] py-20 sm:py-24">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
          <ScrollReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
                Reports & Insights
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
                Structured Data Ready to Share.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-white/20 text-sm font-semibold hover:border-[#28A7E8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Explore Reports</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: FileText,
                title: 'Flood Prediction Reports',
                text: 'Formatted A4 PDF exports with input parameters, contributing factor scores, explanations, and disclaimers.',
                route: 'reports' as AppRoute,
              },
              {
                icon: BarChart3,
                title: 'Historical Data Insights',
                text: 'Upload CSV datasets for automated quality diagnostics, median imputation, and Pearson correlation charts.',
                route: 'history' as AppRoute,
              },
              {
                icon: TrendingUp,
                title: 'Rainfall Trend Analysis',
                text: 'Real Open-Meteo archive rainfall views across daily (30d), weekly (12w), and monthly (12m) timeframes.',
                route: 'weather' as AppRoute,
              },
              {
                icon: Activity,
                title: 'Location Comparisons',
                text: 'Compare two or more districts side by side across live weather, historical baselines, and saved predictions.',
                route: 'weather' as AppRoute,
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <ScrollReveal key={item.title} delayMs={idx * 65}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="w-full h-full p-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F5F8FC] dark:bg-[#131D30] hover:border-[#28A7E8] text-left transition-all hover:-translate-y-1 flex flex-col cursor-pointer"
                  >
                    <Icon className="w-5 h-5 text-[#1677C8] dark:text-[#28A7E8] mb-4" />
                    <h3 className="font-display text-base font-bold">{item.title}</h3>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                      {item.text}
                    </p>
                  </button>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 10 — FINAL CALL TO ACTION WITH CLEARLY VISIBLE PHOTOGRAPHY */}
      <section
        ref={ctaSectionRef}
        className="relative py-28 sm:py-36 overflow-hidden bg-[#0A192F]"
      >
        <img
          ref={ctaBgRef}
          src={preparednessCtaStormImg}
          alt="Deep blue mountain reservoir reflecting twilight sky beneath dramatic monsoon storm clouds"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
          style={{ transform: 'translate3d(0, 0, 0) scale(1.12)' }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,20,38,0.62) 0%, rgba(10,25,47,0.44) 50%, rgba(8,13,24,0.82) 100%)',
          }}
        />
        <ScrollReveal className="relative z-10 max-w-2xl mx-auto px-6 text-center">
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight text-balance drop-shadow-md">
            Stay Informed. Stay Prepared.
          </h2>
          <p className="mt-5 text-base sm:text-lg text-slate-100 leading-relaxed">
            Explore environmental intelligence and make more informed preparedness decisions.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#28A7E8] text-[#06111F] font-bold text-sm sm:text-base hover:bg-[#3DB7F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Explore Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('predict')}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#0A192F]/55 hover:bg-[#0A192F]/75 border border-white/45 text-white font-semibold text-sm sm:text-base backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Check Flood Risk
            </button>
          </div>
        </ScrollReveal>
      </section>

      {/* SECTION 11 — PROFESSIONAL FOOTER WITH MANDATORY CREATOR CREDIT */}
      <footer className="bg-[#060E1A] text-slate-300 border-t border-white/10">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 text-xs">
          <div className="space-y-3">
            <div className="text-white">
              <BrandLogo size={30} />
            </div>
            <p className="font-display text-sm font-semibold text-slate-100">
              Environmental Intelligence Platform
            </p>
            <p className="text-[#7DD3FC] font-medium">
              Predict Smarter. Prepare Better.
            </p>
            <p className="text-slate-400 leading-relaxed pt-1">
              Flood risk prediction, live weather forecasting, environmental data analysis, and emergency preparedness for Khyber Pakhtunkhwa and Pakistan.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-white mb-3">Platform</h3>
            <ul className="space-y-2.5 text-slate-400">
              <li>
                <button type="button" onClick={() => onNavigate('overview')} className="hover:text-[#22D3EE] transition-colors cursor-pointer">
                  Overview Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('predict')} className="hover:text-[#22D3EE] transition-colors cursor-pointer">
                  Flood Prediction
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('weather')} className="hover:text-[#22D3EE] transition-colors cursor-pointer">
                  Weather Forecast & Trends
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('preparedness')} className="hover:text-[#22D3EE] transition-colors cursor-pointer">
                  Preparedness Center
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('map')} className="hover:text-[#22D3EE] transition-colors cursor-pointer">
                  Interactive Risk Map
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-white mb-3">Data Sources</h3>
            <ul className="space-y-2.5 text-slate-400 leading-relaxed">
              <li>Current & 7-Day Forecast: Open-Meteo API</li>
              <li>Historical Archive: Open-Meteo ERA5 Reanalysis</li>
              <li>Base Map Tiles: OpenStreetMap & Leaflet</li>
              <li>Official Helplines: PDMA KP (1700), NDMA Pakistan, Rescue 1122</li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-white mb-3">Transparency & Access</h3>
            <p className="text-slate-400 leading-relaxed">
              Decision-support prototype — not an officially certified flood warning service. Risk scores use synthetic demonstration classifiers, and district baselines are illustrative.
            </p>
            <div className="mt-4 flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="text-[#7DD3FC] hover:text-white transition-colors font-medium cursor-pointer"
              >
                Open Environmental AI Assistant
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-slate-300 hover:text-white transition-colors font-medium cursor-pointer"
              >
                System Documentation & Test Cases
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated Attribution & Copyright Bar */}
        <div className="border-t border-white/10 bg-[#040A13]">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12 py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
            <p className="text-slate-400 text-center md:text-left">
              © {new Date().getFullYear()} <strong className="text-slate-200 font-semibold">HYDROINTEL</strong>. All rights reserved.
            </p>
            <p className="text-slate-300 tracking-wide text-center md:text-right">
              Created &amp; Developed by{' '}
              <span className="font-display font-bold text-[#22D3EE] tracking-[0.06em] ml-1">
                ZAYED ZUBAIR
              </span>
            </p>
          </div>
        </div>
      </footer>

      {/* LOCATION DETAIL MODAL */}
      {activeLocation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeLocation.name} environmental details`}
        >
          <div className="w-full max-w-xl rounded-2xl overflow-hidden bg-white dark:bg-[#131D30] border border-slate-200 dark:border-white/15 shadow-2xl">
            <div className="relative h-44 bg-[#0A192F]">
              <img
                src={REGION_IMAGES[activeLocation.id] || riverReservoirImg}
                alt={`${activeLocation.name} landscape`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080D18]/90 via-[#080D18]/30 to-transparent" />
              <button
                type="button"
                onClick={() => setActiveLocation(null)}
                aria-label="Close location details"
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/45 text-white hover:bg-black/65 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-[#BAE6FD]">{activeLocation.riverBasin}</p>
                  <h3 className="font-display text-2xl font-bold text-white">{activeLocation.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onToggleSaveLocation({
                      name: activeLocation.name,
                      region: 'Khyber Pakhtunkhwa, Pakistan',
                      lat: activeLocation.lat,
                      lng: activeLocation.lng,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur-sm cursor-pointer shrink-0"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      isLocationSaved(activeLocation.name) ? 'fill-[#28A7E8] text-[#28A7E8]' : ''
                    }`}
                  />
                  {isLocationSaved(activeLocation.name) ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto">
              {/* Live weather snapshot */}
              <div className="rounded-xl p-4 bg-[#F5F8FC] dark:bg-[#0D1524] border border-slate-200 dark:border-white/10">
                <p className="text-[11px] font-semibold text-[#1677C8] dark:text-[#28A7E8] mb-2">
                  Live Weather (Open-Meteo API)
                </p>
                {modalWeatherLoading ? (
                  <p className="text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading current weather...
                  </p>
                ) : modalWeatherError ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300">{modalWeatherError}</p>
                ) : modalWeather ? (
                  <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3">
                      <WeatherIcon icon={modalWeather.current.icon} className="w-7 h-7" />
                      <div>
                        <p className="font-mono text-xl font-bold tabular-nums">
                          {modalWeather.current.temperatureC}°C
                        </p>
                        <p className="text-slate-500 dark:text-[#94A3B8]">{modalWeather.current.condition}</p>
                      </div>
                    </div>
                    <div className="flex gap-4 font-mono tabular-nums">
                      <span>Rain: <strong>{modalWeather.current.rainMm} mm</strong></span>
                      <span>Humidity: <strong>{modalWeather.current.humidityPct}%</strong></span>
                      <span>Wind: <strong>{modalWeather.current.windSpeedKmh} km/h</strong></span>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Historical / Demonstration baseline */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Historical Context (Demonstration Baseline — Not Live Alert)
                  </p>
                  <RiskLabel level={activeLocation.baselineRisk} compact />
                </div>
                <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  {activeLocation.historicalContext}
                </p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {activeLocation.vulnerabilityNotes}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const name = activeLocation.name;
                    setActiveLocation(null);
                    onNavigate('map', { focusLocation: name });
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Open on Risk Map
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveLocation(null);
                    onNavigate('weather');
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-semibold hover:border-[#28A7E8] cursor-pointer whitespace-nowrap"
                >
                  7-Day Forecast
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveLocation(null);
                    onNavigate('predict');
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-semibold hover:border-[#28A7E8] cursor-pointer whitespace-nowrap"
                >
                  Check Risk
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREPAREDNESS TOPIC MODAL */}
      {activeTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={activeTopic.title}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#131D30] border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-white/10 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#0A8A68] dark:text-[#16C79A]">
                  {activeTopic.phaseLabel}
                </p>
                <h3 className="font-display text-2xl font-bold mt-0.5">{activeTopic.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTopicId(null)}
                aria-label="Close preparedness guide"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <p className="text-sm text-slate-600 dark:text-[#94A3B8]">{activeTopic.shortDesc}</p>
              <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                {activeTopic.steps.map((step) => (
                  <li key={step} className="flex items-start gap-2.5 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-[#0DAD83] dark:text-[#16C79A] shrink-0 mt-1" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
              <div className="rounded-xl p-4 bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">Key Reminder: </strong>
                {activeTopic.keyReminder}
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 dark:border-white/10 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTopicId(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = activeTopic.id;
                  setActiveTopicId(null);
                  onNavigate('preparedness', { preparednessTopic: id });
                }}
                className="px-4 py-2 rounded-lg bg-[#0DAD83] dark:bg-[#16C79A] text-white dark:text-[#04241C] text-xs font-semibold cursor-pointer"
              >
                Open Full Checklist & PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

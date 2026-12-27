import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Info, Search, Navigation, RotateCcw } from 'lucide-react';
import { RiskLabel } from '../components/RiskBadge';
import { KP_LOCATIONS, RISK_COLORS, findLocationMeta } from '../data/kpLocations';
import type { AppRoute, PredictionResult, RiskLevel } from '../types';

interface RiskMapPageProps {
  predictions: PredictionResult[];
  focusLocation?: string | null;
  onNavigate: (route: AppRoute) => void;
  onStartPredictionForLocation: (locationName: string) => void;
}

interface MapPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  risk: RiskLevel;
  rainfallMm: number;
  riverLevelM: number;
  soilMoisturePct?: number;
  source: 'Demonstration Baseline' | 'User-Entered Prediction';
  lastUpdated: string;
  riverBasin: string;
  elevationM: number;
  notes: string;
}

export const RiskMapPage: React.FC<RiskMapPageProps> = ({
  predictions,
  focusLocation,
  onStartPredictionForLocation,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [selectedId, setSelectedId] = useState<string>('peshawar');

  const allPoints: MapPoint[] = useMemo(() => {
    const baseline: MapPoint[] = KP_LOCATIONS.map((loc) => ({
      id: loc.id,
      name: loc.name,
      lat: loc.lat,
      lng: loc.lng,
      risk: loc.baselineRisk,
      rainfallMm: loc.baselineRainfallMm,
      riverLevelM: loc.baselineRiverLevelM,
      soilMoisturePct: loc.baselineSoilMoisturePct,
      source: 'Demonstration Baseline',
      lastUpdated: loc.lastUpdated,
      riverBasin: loc.riverBasin,
      elevationM: loc.elevationM,
      notes: loc.vulnerabilityNotes,
    }));

    // Merge user predictions with slight coordinate offset if matching a baseline city so both are inspectable
    const userPts: MapPoint[] = predictions.slice(0, 12).map((p, idx) => {
      const meta = findLocationMeta(p.input.location);
      const offset = 0.04 * (idx % 3 === 0 ? 1 : -1) * Math.ceil((idx + 1) / 3);
      return {
        id: `pred-${p.id}`,
        name: `${p.input.location} (Your Prediction)`,
        lat: meta.lat + offset,
        lng: meta.lng + offset * 0.8,
        risk: p.riskCategory,
        rainfallMm: p.input.rainfallMm,
        riverLevelM: p.input.riverWaterLevelM,
        soilMoisturePct: p.input.soilMoisturePct,
        source: 'User-Entered Prediction',
        lastUpdated: new Date(p.createdAt).toLocaleString(),
        riverBasin: meta.riverBasin,
        elevationM: meta.elevationM,
        notes: p.explanation,
      };
    });

    return [...userPts, ...baseline];
  }, [predictions]);

  const filteredPoints = useMemo(() => {
    return allPoints.filter((pt) => {
      const matchesRisk = riskFilter === 'All' || pt.risk === riskFilter;
      const matchesSearch =
        !searchQuery.trim() ||
        pt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pt.riverBasin.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesRisk && matchesSearch;
    });
  }, [allPoints, riskFilter, searchQuery]);

  const selectedPoint =
    allPoints.find((p) => p.id === selectedId) || filteredPoints[0] || allPoints[0];

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [33.85, 71.75],
      zoom: 7,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeTimer = setTimeout(() => map.invalidateSize(), 200);
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    observer?.observe(mapContainerRef.current);

    return () => {
      clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Update markers whenever filters/data change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    filteredPoints.forEach((pt) => {
      const color = RISK_COLORS[pt.risk].hex;
      const isUser = pt.source === 'User-Entered Prediction';
      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: isUser ? 10 : 12,
        fillColor: color,
        color: isUser ? '#FFFFFF' : '#0F172A',
        weight: isUser ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.88,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${pt.name}</strong><br/>${pt.risk} Risk · ${pt.rainfallMm} mm</div>`,
        { direction: 'top', offset: [0, -6] }
      );

      marker.on('click', () => {
        setSelectedId(pt.id);
        map.flyTo([pt.lat, pt.lng], Math.max(map.getZoom(), 9), { duration: 0.6 });
      });

      marker.addTo(layer);
    });
  }, [filteredPoints]);

  // Honor focusLocation navigation from Homepage/Overview
  useEffect(() => {
    if (!focusLocation || !mapRef.current) return;
    const match = KP_LOCATIONS.find((l) => l.name.toLowerCase() === focusLocation.toLowerCase());
    if (match) {
      setSelectedId(match.id);
      mapRef.current.flyTo([match.lat, match.lng], 9, { duration: 0.7 });
    }
  }, [focusLocation]);

  const panToPoint = (pt: MapPoint) => {
    setSelectedId(pt.id);
    mapRef.current?.flyTo([pt.lat, pt.lng], 9, { duration: 0.6 });
  };

  return (
    <div className="space-y-5">
      {/* Transparency banner */}
      <div className="rounded-xl p-3.5 bg-[#0284C7]/8 dark:bg-[#28A7E8]/10 border border-[#0284C7]/20 dark:border-[#28A7E8]/25 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
        <Info className="w-4 h-4 text-[#0284C7] dark:text-[#28A7E8] shrink-0 mt-0.5" />
        <span>
          <strong>Map Source Notice:</strong> Base district markers show illustrative <em>Demonstration Baseline</em> values across Khyber Pakhtunkhwa — <strong>not</strong> live river sensors or official NDMA/PDMA alerts. User predictions appear with white-ringed markers.
        </span>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search district or river basin..."
              aria-label="Search district or river basin"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111D30] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
            />
          </div>
          <button
            type="button"
            onClick={() => mapRef.current?.flyTo([33.85, 71.75], 7, { duration: 0.6 })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#111D30] text-xs font-semibold hover:border-[#28A7E8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0B1525]">
          {(['All', 'Low', 'Moderate', 'High', 'Severe'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setRiskFilter(tier)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                riskFilter === tier
                  ? 'bg-white dark:bg-[#111D30] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      {/* Map + Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-xl overflow-hidden border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#111D30] flex flex-col">
          <div ref={mapContainerRef} className="w-full h-[460px] lg:h-[540px]" />
          {/* Risk Legend */}
          <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-4">
              {(['Low', 'Moderate', 'High', 'Severe'] as const).map((lvl) => (
                <span key={lvl} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: RISK_COLORS[lvl].hex }}
                  />
                  <span>{lvl}</span>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-400 ring-2 ring-white" />
                <span>User-Entered Prediction</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-400 ring-2 ring-slate-900" />
                <span>Demonstration Baseline (not live alerts)</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Detail Card + Quick District List */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {selectedPoint && (
            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                    {selectedPoint.source}
                  </p>
                  <h3 className="font-display text-lg font-bold mt-0.5">{selectedPoint.name}</h3>
                </div>
                <RiskLabel level={selectedPoint.risk} compact />
              </div>

              <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                {selectedPoint.riverBasin} · {selectedPoint.elevationM} m elev
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1525]">
                  <p className="text-slate-500 dark:text-[#94A3B8]">Rainfall</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums">
                    {selectedPoint.rainfallMm} mm
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1525]">
                  <p className="text-slate-500 dark:text-[#94A3B8]">River Level</p>
                  <p className="mt-0.5 font-mono text-base font-bold tabular-nums">
                    {selectedPoint.riverLevelM.toFixed(1)} m
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedPoint.notes}
              </p>

              <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                Updated: {selectedPoint.lastUpdated}
              </p>

              <button
                type="button"
                onClick={() =>
                  onStartPredictionForLocation(
                    selectedPoint.name.replace(' (Your Prediction)', '')
                  )
                }
                className="mt-4 w-full py-2.5 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Run Prediction for {selectedPoint.name.replace(' (Your Prediction)', '')}</span>
              </button>
            </div>
          )}

          {/* Location Switcher List */}
          <div className="rounded-xl p-4 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 flex-1 overflow-y-auto max-h-[260px]">
            <p className="text-xs font-bold text-slate-900 dark:text-white mb-2">
              Locations ({filteredPoints.length})
            </p>
            {filteredPoints.length === 0 ? (
              <div className="py-8 text-center space-y-2.5">
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  No districts or predictions match your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRiskFilter('All');
                  }}
                  className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-white/15 text-xs font-semibold hover:border-[#28A7E8] cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/10">
                {filteredPoints.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => panToPoint(pt)}
                    className={`w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      selectedPoint?.id === pt.id
                        ? 'bg-[#0284C7]/10 dark:bg-[#28A7E8]/15'
                        : 'hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="text-xs font-semibold truncate">{pt.name}</span>
                    <span
                      className="text-[11px] font-semibold shrink-0"
                      style={{ color: RISK_COLORS[pt.risk].hex }}
                    >
                      {pt.risk}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

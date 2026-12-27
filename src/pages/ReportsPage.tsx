import React, { useState } from 'react';
import { Download, Eye, FilePlus2, FileText, Trash2, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { RiskLabel } from '../components/RiskBadge';
import { downloadFloodReportPdf } from '../lib/pdfGenerator';
import type { AppRoute, PredictionResult, SavedReport, UserProfile } from '../types';

interface ReportsPageProps {
  user: UserProfile | null;
  predictions: PredictionResult[];
  reports: SavedReport[];
  selectedPrediction: PredictionResult | null;
  latestAiGuidance: string | null;
  onGenerateReport: (report: SavedReport) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  user,
  predictions,
  reports,
  selectedPrediction,
  latestAiGuidance,
  onGenerateReport,
  onDeleteReport,
  onNavigate,
}) => {
  const defaultPredId = selectedPrediction?.id || predictions[0]?.id || '';
  const [chosenPredId, setChosenPredId] = useState(defaultPredId);
  const [reportTitle, setReportTitle] = useState(
    selectedPrediction
      ? `${selectedPrediction.input.location} Flood Risk Assessment`
      : 'Flood Risk Assessment Report'
  );
  const [includeAi, setIncludeAi] = useState(Boolean(latestAiGuidance));
  const [previewReport, setPreviewReport] = useState<SavedReport | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const chosenPrediction =
    predictions.find((p) => p.id === chosenPredId) || selectedPrediction || predictions[0] || null;

  const handleCreate = async (downloadImmediately: boolean) => {
    if (!chosenPrediction) return;
    const newReport: SavedReport = {
      id: `rep-${Date.now()}`,
      title: reportTitle.trim() || `${chosenPrediction.input.location} Flood Risk Assessment`,
      createdAt: new Date().toISOString(),
      predictionId: chosenPrediction.id,
      prediction: chosenPrediction,
      aiRecommendations: includeAi && latestAiGuidance ? latestAiGuidance : undefined,
    };
    await onGenerateReport(newReport);
    setPreviewReport(newReport);
    setStatusMsg(
      user
        ? 'Report saved to your account history and ready for PDF download.'
        : 'Report created for this session and ready for PDF download.'
    );
    if (downloadImmediately) {
      downloadFloodReportPdf(newReport);
    }
  };

  return (
    <div className="space-y-6">
      {/* Generator Card */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
        <h2 className="font-display text-lg font-bold">Generate PDF Risk Report</h2>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8]">
          Build a downloadable, print-ready PDF using your actual prediction inputs, factor impacts, preparedness recommendations, and source disclaimers.
        </p>

        {predictions.length === 0 ? (
          <div className="mt-5 p-6 rounded-lg bg-slate-50 dark:bg-[#0B1525] border border-slate-200 dark:border-white/10 text-center">
            <p className="text-sm font-medium">No prediction available yet</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              Run at least one flood risk prediction so your PDF report contains real calculated results.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('predict')}
              className="mt-4 px-4 py-2 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold cursor-pointer"
            >
              Go to Flood Prediction
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label htmlFor="report-pred-select" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                Select Prediction Result
              </label>
              <select
                id="report-pred-select"
                value={chosenPrediction?.id || ''}
                onChange={(e) => {
                  setChosenPredId(e.target.value);
                  const found = predictions.find((p) => p.id === e.target.value);
                  if (found) setReportTitle(`${found.input.location} Flood Risk Assessment`);
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm"
              >
                {predictions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.input.location} — {p.riskCategory} Risk ({p.riskScore}/100) · {new Date(p.createdAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="report-title-input" className="block text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                Report Title
              </label>
              <input
                id="report-title-input"
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm"
              />
            </div>

            <div className="md:col-span-3 flex gap-2">
              <button
                type="button"
                onClick={() => handleCreate(false)}
                className="flex-1 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold hover:border-[#28A7E8] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreate(true)}
                className="flex-1 py-2.5 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>PDF</span>
              </button>
            </div>

            {latestAiGuidance && (
              <label className="md:col-span-12 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAi}
                  onChange={(e) => setIncludeAi(e.target.checked)}
                  className="accent-[#28A7E8]"
                />
                <span>Include latest Environmental AI Assistant guidance inside the exported PDF report</span>
              </label>
            )}
          </div>
        )}

        {statusMsg && (
          <p className="mt-4 text-xs text-[#0A8A68] dark:text-[#6EE7B7]">{statusMsg}</p>
        )}
      </div>

      {/* Report History */}
      <div className="rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-white/10">
          <h3 className="font-display text-base font-bold">Report History</h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            {user
              ? 'Saved to your registered Demo Mode account'
              : 'Available for current guest session — sign in to retain history'}
          </p>
        </div>

        {reports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>Generated reports will appear here for quick preview or re-download.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <p className="font-semibold text-sm truncate">{rep.title}</p>
                    <RiskLabel level={rep.prediction.riskCategory} compact showIcon={false} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                    {rep.prediction.input.location} · Score {rep.prediction.riskScore}/100 · {new Date(rep.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewReport(rep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-[#28A7E8] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFloodReportPdf(rep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0DAD83]/15 text-[#0A8A68] dark:text-[#16C79A] text-xs font-semibold hover:opacity-85 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReport(rep.id)}
                    aria-label="Delete report"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Document Preview Modal */}
      {previewReport && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-xl bg-white text-slate-900 shadow-2xl">
            <div className="sticky top-0 bg-[#101827] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrandLogo size={26} />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadFloodReportPdf(previewReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#28A7E8] text-[#06111F] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReport(null)}
                  aria-label="Close report preview"
                  className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6 text-sm">
              <div>
                <p className="text-xs text-slate-500">
                  Generated {new Date(previewReport.createdAt).toLocaleString()} · Location: {previewReport.prediction.input.location}
                </p>
                <h2 className="font-display text-2xl font-bold mt-1">{previewReport.title}</h2>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Risk Category</p>
                  <p className="mt-1 font-bold text-lg">{previewReport.prediction.riskCategory} Risk</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Demo Score</p>
                  <p className="mt-1 font-mono font-bold text-lg tabular-nums">{previewReport.prediction.riskScore} / 100</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Model Engine</p>
                  <p className="mt-1 text-xs font-semibold">{previewReport.prediction.modelDisplayName}</p>
                </div>
              </div>

              <div>
                <h3 className="font-display font-bold mb-2">Environmental Input Parameters</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    Rainfall: <strong className="font-mono block">{previewReport.prediction.input.rainfallMm} mm</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    River Level: <strong className="font-mono block">{previewReport.prediction.input.riverWaterLevelM.toFixed(1)} m</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    Soil Moisture: <strong className="font-mono block">{previewReport.prediction.input.soilMoisturePct}%</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    Humidity: <strong className="font-mono block">{previewReport.prediction.input.humidityPct}%</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    Temperature: <strong className="font-mono block">{previewReport.prediction.input.temperatureC} °C</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    Prev. Flood: <strong className="block">{previewReport.prediction.input.previousFloodOccurrence ? 'Yes' : 'No'}</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    Drainage: <strong className="block">{previewReport.prediction.input.drainageCondition}</strong>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display font-bold mb-1.5">Prediction Explanation</h3>
                <p className="text-slate-700 leading-relaxed text-xs sm:text-sm">
                  {previewReport.prediction.explanation}
                </p>
              </div>

              <div>
                <h3 className="font-display font-bold mb-2">Preparedness Recommendations</h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                  {previewReport.prediction.recommendations.map((rec, i) => (
                    <li key={i}>
                      <strong>{rec.phase}:</strong> {rec.action}
                    </li>
                  ))}
                </ul>
              </div>

              {previewReport.aiRecommendations && (
                <div>
                  <h3 className="font-display font-bold mb-1.5">AI-Generated Guidance (Gemini Assistant)</h3>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-slate-50 p-3 rounded border border-slate-200">
                    {previewReport.aiRecommendations.replace(/[#*_`]/g, '')}
                  </p>
                </div>
              )}

              <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 leading-relaxed">
                <strong>Disclaimer &amp; Limitations:</strong> HYDROINTEL is an environmental intelligence decision-support prototype, not an officially certified flood forecasting or emergency warning system. {previewReport.prediction.datasetNotice} Verify emergency instructions with NDMA Pakistan, PDMA KP, PMD, and Rescue 1122.
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>HYDROINTEL — Environmental Intelligence Platform</span>
                <span>
                  Created &amp; Developed by <strong className="text-slate-800 tracking-wide">ZAYED ZUBAIR</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

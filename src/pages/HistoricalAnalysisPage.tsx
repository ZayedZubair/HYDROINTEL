import React, { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ZAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SAMPLE_HISTORICAL_RECORDS } from '../data/kpLocations';

interface HistoricalAnalysisPageProps {
  theme: 'dark' | 'light';
}

type RawRow = Record<string, string | number | null | undefined>;

function parseNumeric(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function pearsonR(xs: number[], ys: number[]): number | null {
  if (xs.length < 2 || xs.length !== ys.length) return null;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return null;
  return Math.round((num / den) * 1000) / 1000;
}

export const HistoricalAnalysisPage: React.FC<HistoricalAnalysisPageProps> = ({ theme }) => {
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(23,32,51,0.08)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rows, setRows] = useState<RawRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [datasetName, setDatasetName] = useState<string>('');
  const [isSample, setIsSample] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Column mapping
  const [dateCol, setDateCol] = useState('');
  const [locCol, setLocCol] = useState('');
  const [rainCol, setRainCol] = useState('');
  const [riverCol, setRiverCol] = useState('');
  const [floodCol, setFloodCol] = useState('');

  // Filters
  const [locationFilter, setLocationFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const autoDetectColumns = (cols: string[]) => {
    const lower = cols.map((c) => ({ orig: c, low: c.toLowerCase() }));
    const find = (terms: string[]) =>
      lower.find((item) => terms.some((t) => item.low.includes(t)))?.orig || '';
    setDateCol(find(['date', 'month', 'time', 'year']));
    setLocCol(find(['location', 'city', 'district', 'station', 'region']));
    setRainCol(find(['rain', 'precip']));
    setRiverCol(find(['river', 'water', 'level', 'discharge']));
    setFloodCol(find(['flood', 'occur', 'event']));
  };

  const loadSampleDataset = () => {
    const sampleRows: RawRow[] = SAMPLE_HISTORICAL_RECORDS.map((r) => ({ ...r }));
    const cols = Object.keys(sampleRows[0]);
    setRows(sampleRows);
    setColumns(cols);
    setDatasetName('kp_illustrative_sample_2022_2025.csv');
    setIsSample(true);
    setError(null);
    setNotice(
      'Loaded illustrative sample dataset (48 rows, 2022–2025). This is demonstration data, not official PMD records.'
    );
    autoDetectColumns(cols);
    setLocationFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const handleFileUpload = (file: File) => {
    setError(null);
    setNotice(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Invalid file format. Please upload a .csv file containing historical environmental records.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File exceeds the 10 MB browser analysis limit. Please upload a smaller CSV dataset.');
      return;
    }

    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          setError(`Failed to parse CSV: ${results.errors[0].message}`);
          return;
        }
        const parsedRows = results.data.filter(
          (r) => r && Object.values(r).some((v) => v !== null && v !== undefined && String(v).trim() !== '')
        );
        const cols = (results.meta.fields || Object.keys(parsedRows[0] || {})).filter(Boolean);
        if (parsedRows.length === 0 || cols.length < 2) {
          setError('CSV must contain at least 1 data row and 2 columns.');
          return;
        }
        setRows(parsedRows);
        setColumns(cols);
        setDatasetName(file.name);
        setIsSample(false);
        autoDetectColumns(cols);
        setLocationFilter('All');
        setDateFrom('');
        setDateTo('');
        setNotice(`Successfully loaded ${parsedRows.length} rows and ${cols.length} columns from "${file.name}".`);
      },
      error: (err) => {
        setError(`Could not read CSV file: ${err.message}`);
      },
    });
  };

  // Quality diagnostics
  const quality = useMemo(() => {
    if (rows.length === 0) return { missingTotal: 0, missingByCol: [] as { col: string; count: number }[], duplicates: 0 };
    const missingByCol = columns.map((col) => {
      const count = rows.filter((r) => r[col] === null || r[col] === undefined || String(r[col]).trim() === '').length;
      return { col, count };
    });
    const missingTotal = missingByCol.reduce((a, b) => a + b.count, 0);
    const seen = new Set<string>();
    let duplicates = 0;
    for (const r of rows) {
      const key = JSON.stringify(columns.map((c) => r[c] ?? ''));
      if (seen.has(key)) duplicates++;
      else seen.add(key);
    }
    return { missingTotal, missingByCol: missingByCol.filter((m) => m.count > 0), duplicates };
  }, [rows, columns]);

  const cleanDataset = () => {
    if (rows.length === 0) return;
    // Remove exact duplicates
    const seen = new Set<string>();
    const deduped: RawRow[] = [];
    for (const r of rows) {
      const key = JSON.stringify(columns.map((c) => r[c] ?? ''));
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push({ ...r });
      }
    }

    // Impute numeric missing values with column median; drop rows with blank required key if non-numeric
    const medians: Record<string, number> = {};
    for (const col of columns) {
      const nums = deduped.map((r) => parseNumeric(r[col])).filter((v): v is number => v !== null).sort((a, b) => a - b);
      if (nums.length >= deduped.length * 0.5 && nums.length > 0) {
        const mid = Math.floor(nums.length / 2);
        medians[col] = nums.length % 2 === 0 ? (nums[mid - 1] + nums[mid]) / 2 : nums[mid];
      }
    }

    let filledCount = 0;
    const cleaned = deduped.map((r) => {
      const next = { ...r };
      for (const col of columns) {
        if (next[col] === null || next[col] === undefined || String(next[col]).trim() === '') {
          if (medians[col] !== undefined) {
            next[col] = Math.round(medians[col] * 100) / 100;
            filledCount++;
          } else {
            next[col] = 'Unknown';
          }
        }
      }
      return next;
    });

    const removed = rows.length - deduped.length;
    setRows(cleaned);
    setNotice(
      `Cleaned dataset: removed ${removed} duplicate row${removed === 1 ? '' : 's'} and imputed ${filledCount} missing numeric value${filledCount === 1 ? '' : 's'} using column medians.`
    );
  };

  // Location options
  const locationOptions = useMemo(() => {
    if (!locCol) return [];
    return Array.from(new Set(rows.map((r) => String(r[locCol] ?? '').trim()).filter(Boolean))).sort();
  }, [rows, locCol]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (locCol && locationFilter !== 'All' && String(r[locCol] ?? '').trim() !== locationFilter) {
        return false;
      }
      if (dateCol && (dateFrom || dateTo)) {
        const val = String(r[dateCol] ?? '').slice(0, 10);
        if (dateFrom && val < dateFrom) return false;
        if (dateTo && val > dateTo) return false;
      }
      return true;
    });
  }, [rows, locCol, locationFilter, dateCol, dateFrom, dateTo]);

  // Statistical summary for numeric columns
  const numericSummaries = useMemo(() => {
    const out: {
      col: string;
      count: number;
      mean: number;
      min: number;
      max: number;
      std: number;
    }[] = [];
    for (const col of columns) {
      const vals = filteredRows.map((r) => parseNumeric(r[col])).filter((v): v is number => v !== null);
      if (vals.length < 2) continue;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      out.push({
        col,
        count: vals.length,
        mean: Math.round(mean * 100) / 100,
        min: Math.round(Math.min(...vals) * 100) / 100,
        max: Math.round(Math.max(...vals) * 100) / 100,
        std: Math.round(Math.sqrt(variance) * 100) / 100,
      });
    }
    return out;
  }, [filteredRows, columns]);

  // Trend chart data (actual dataset)
  const trendData = useMemo(() => {
    if (!rainCol || !dateCol) return [];
    const grouped = new Map<string, { sum: number; count: number }>();
    for (const r of filteredRows) {
      const d = String(r[dateCol] ?? '').trim();
      const v = parseNumeric(r[rainCol]);
      if (!d || v === null) continue;
      const existing = grouped.get(d) ?? { sum: 0, count: 0 };
      existing.sum += v;
      existing.count += 1;
      grouped.set(d, existing);
    }
    return Array.from(grouped.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(0, 60)
      .map(([date, info]) => ({
        date,
        value: Math.round((info.sum / info.count) * 10) / 10,
      }));
  }, [filteredRows, rainCol, dateCol]);

  // Location comparison bar chart (actual dataset)
  const locationChartData = useMemo(() => {
    if (!locCol || !rainCol) return [];
    const map = new Map<string, { rainSum: number; riverSum: number; count: number; floods: number }>();
    for (const r of filteredRows) {
      const loc = String(r[locCol] ?? '').trim();
      const rain = parseNumeric(r[rainCol]);
      if (!loc || rain === null) continue;
      const cur = map.get(loc) ?? { rainSum: 0, riverSum: 0, count: 0, floods: 0 };
      cur.rainSum += rain;
      const rv = riverCol ? parseNumeric(r[riverCol]) : null;
      if (rv !== null) cur.riverSum += rv;
      if (floodCol) {
        const fv = String(r[floodCol] ?? '').toLowerCase();
        if (fv === 'yes' || fv === '1' || fv === 'true') cur.floods += 1;
      }
      cur.count += 1;
      map.set(loc, cur);
    }
    return Array.from(map.entries()).map(([location, info]) => ({
      location: location === 'Dera Ismail Khan' ? 'D.I. Khan' : location,
      avgRain: Math.round((info.rainSum / info.count) * 10) / 10,
      avgRiver: riverCol ? Math.round((info.riverSum / info.count) * 10) / 10 : 0,
      floodEvents: info.floods,
    }));
  }, [filteredRows, locCol, rainCol, riverCol, floodCol]);

  // Scatter & Pearson correlation (rainCol vs riverCol)
  const correlation = useMemo(() => {
    if (!rainCol || !riverCol) return { r: null as number | null, points: [] as { x: number; y: number }[] };
    const xs: number[] = [];
    const ys: number[] = [];
    const points: { x: number; y: number }[] = [];
    for (const r of filteredRows) {
      const x = parseNumeric(r[rainCol]);
      const y = parseNumeric(r[riverCol]);
      if (x !== null && y !== null) {
        xs.push(x);
        ys.push(y);
        points.push({ x, y });
      }
    }
    return { r: pearsonR(xs, ys), points: points.slice(0, 200) };
  }, [filteredRows, rainCol, riverCol]);

  const downloadCsv = (sourceRows: RawRow[], filename: string) => {
    const csv = Papa.unparse(sourceRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Upload & Quick Action Card */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">Historical Flood CSV Analysis</h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8]">
              Upload any historical environmental CSV file. All quality checks, summaries, and charts compute dynamically from your active dataset.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload CSV</span>
            </button>
            <button
              type="button"
              onClick={loadSampleDataset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0B1525] text-xs font-semibold hover:border-[#28A7E8] cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Load Sample KP Dataset</span>
            </button>
            <button
              type="button"
              onClick={() => downloadCsv(SAMPLE_HISTORICAL_RECORDS as unknown as RawRow[], 'hydrointel-sample-kp.csv')}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-[#94A3B8] hover:text-[#0284C7] dark:hover:text-[#28A7E8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sample CSV</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg p-3 bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-lg p-3 bg-[#0DAD83]/10 border border-[#0DAD83]/30 text-xs text-[#0A8A68] dark:text-[#6EE7B7] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) handleFileUpload(file);
          }}
          className="rounded-xl border-2 border-dashed border-slate-300 dark:border-white/15 p-12 text-center bg-white/60 dark:bg-[#0B1525]/70"
        >
          <FileSpreadsheet className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          <p className="font-display text-base font-bold">Drop a CSV dataset here to start analysis</p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-[#94A3B8] max-w-md mx-auto">
            Works with Kaggle, NOAA, Copernicus, or PMD historical spreadsheets. Or explore immediately with our illustrative 48-row KP sample dataset.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload CSV</span>
            </button>
            <button
              type="button"
              onClick={loadSampleDataset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#111D30] text-xs font-semibold hover:border-[#28A7E8] cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Load Sample KP Dataset</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Dataset Diagnostics & Cleaning Controls */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="rounded-xl p-4 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Active Dataset</p>
              <p className="mt-1 text-sm font-semibold truncate" title={datasetName}>{datasetName}</p>
              <p className={`mt-1 text-[11px] font-medium ${isSample ? 'text-amber-700 dark:text-amber-300' : 'text-[#0A8A68] dark:text-[#16C79A]'}`}>
                {isSample ? 'Illustrative Sample Data — Not Official PMD' : 'User-Uploaded CSV'}
              </p>
            </div>
            <div className="rounded-xl p-4 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Rows / Filtered</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {filteredRows.length} <span className="text-xs font-normal text-slate-500">/ {rows.length}</span>
              </p>
            </div>
            <div className="rounded-xl p-4 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">Missing / Duplicates</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {quality.missingTotal} <span className="text-xs font-normal text-slate-500">missing · {quality.duplicates} dup</span>
              </p>
            </div>
            <div className="rounded-xl p-4 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 flex flex-col justify-center gap-2">
              <button
                type="button"
                onClick={cleanDataset}
                className="w-full py-1.5 rounded-lg bg-[#0DAD83]/15 text-[#0A8A68] dark:text-[#16C79A] text-xs font-semibold hover:opacity-85 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Clean Data
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadCsv(filteredRows, `processed-${datasetName || 'dataset.csv'}`)}
                  className="flex-1 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-[#28A7E8] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRows([]);
                    setColumns([]);
                    setDatasetName('');
                    setNotice(null);
                  }}
                  aria-label="Clear dataset"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Column Selection & Filters */}
          <div className="rounded-xl p-4 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
            {[
              { label: 'Date Col', val: dateCol, set: setDateCol },
              { label: 'Location Col', val: locCol, set: setLocCol },
              { label: 'Rainfall Col', val: rainCol, set: setRainCol },
              { label: 'River Col', val: riverCol, set: setRiverCol },
              { label: 'Flood Col', val: floodCol, set: setFloodCol },
            ].map((item) => (
              <div key={item.label}>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{item.label}</label>
                <select
                  value={item.val}
                  onChange={(e) => item.set(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-xs"
                >
                  <option value="">(None)</option>
                  {columns.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            ))}
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Filter Location</label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                disabled={!locCol}
                className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-xs disabled:opacity-50"
              >
                <option value="All">All Locations</option>
                {locationOptions.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Date Range</label>
              <div className="flex gap-1">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-1/2 px-1 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-[10px]"
                />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-1/2 px-1 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-[10px]"
                />
              </div>
            </div>
          </div>

          {/* Dynamic Charts from Actual Active Dataset */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <h3 className="font-display text-sm font-bold mb-1">
                Trend Analysis {rainCol ? `(${rainCol})` : ''}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mb-3">
                Computed directly from {filteredRows.length} filtered rows
              </p>
              {trendData.length === 0 ? (
                <div className="h-[220px] flex items-center justify-center text-xs text-slate-500">
                  Select valid Date and Rainfall columns to plot trend.
                </div>
              ) : (
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? '#0B1525' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Line type="monotone" dataKey="value" name={rainCol} stroke={isDark ? '#28A7E8' : '#0284C7'} strokeWidth={2.2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <h3 className="font-display text-sm font-bold mb-1">Location Comparison & Flood Events</h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mb-3">
                Average {rainCol || 'rainfall'} grouped by {locCol || 'location'}
              </p>
              {locationChartData.length === 0 ? (
                <div className="h-[220px] flex items-center justify-center text-xs text-slate-500">
                  Select valid Location and Rainfall columns to compare.
                </div>
              ) : (
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={locationChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="location" tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? '#101827' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="avgRain" name={`Avg ${rainCol}`} fill={isDark ? '#16C79A' : '#0DAD83'} radius={[4, 4, 0, 0]} />
                      {floodCol && <Bar dataKey="floodEvents" name="Flood Count" fill="#F97316" radius={[4, 4, 0, 0]} />}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Correlation Analysis + Statistical Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <div>
                  <h3 className="font-display text-sm font-bold">Correlation Analysis</h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {rainCol && riverCol ? `${rainCol} vs ${riverCol}` : 'Select two numeric columns'}
                  </p>
                </div>
                {correlation.r !== null && (
                  <span className="font-mono text-sm font-bold text-[#0284C7] dark:text-[#28A7E8] tabular-nums">
                    r = {correlation.r}
                  </span>
                )}
              </div>
              {correlation.points.length === 0 ? (
                <div className="h-[200px] flex items-center justify-center text-xs text-slate-500">
                  Requires numeric Rainfall and River Level columns.
                </div>
              ) : (
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis type="number" dataKey="x" name={rainCol} tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis type="number" dataKey="y" name={riverCol} tick={{ fill: tickColor, fontSize: 10 }} />
                      <ZAxis range={[36, 36]} />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        contentStyle={{
                          backgroundColor: isDark ? '#0B1525' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Scatter data={correlation.points} fill={isDark ? '#28A7E8' : '#0284C7'} fillOpacity={0.75} />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-white/10">
                <h3 className="font-display text-sm font-bold">Statistical Summary</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-[#94A3B8] bg-slate-50 dark:bg-[#0B1525]">
                      <th className="py-2.5 px-4 font-semibold">Column</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Count</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Mean</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Min</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Max</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Std Dev</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10 font-mono tabular-nums">
                    {numericSummaries.map((s) => (
                      <tr key={s.col} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                        <td className="py-2.5 px-4 font-sans font-medium">{s.col}</td>
                        <td className="py-2.5 px-3 text-right">{s.count}</td>
                        <td className="py-2.5 px-3 text-right">{s.mean}</td>
                        <td className="py-2.5 px-3 text-right">{s.min}</td>
                        <td className="py-2.5 px-3 text-right">{s.max}</td>
                        <td className="py-2.5 px-4 text-right">{s.std}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Record Preview Table */}
          <div className="rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">
                Record Preview (showing first {Math.min(filteredRows.length, 25)} of {filteredRows.length})
              </h3>
            </div>
            <div className="overflow-x-auto max-h-[320px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-[#0B1525]">
                  <tr className="text-left text-slate-500 dark:text-[#94A3B8]">
                    {columns.map((c) => (
                      <th key={c} className="py-2.5 px-3 font-semibold whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  {filteredRows.slice(0, 25).map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      {columns.map((c) => (
                        <td key={c} className="py-2 px-3 whitespace-nowrap font-mono tabular-nums">
                          {r[c] === null || r[c] === undefined || r[c] === '' ? (
                            <span className="text-amber-500">null</span>
                          ) : (
                            String(r[c])
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

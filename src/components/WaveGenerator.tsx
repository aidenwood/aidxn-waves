import React, { useState, useCallback, useMemo, useRef } from 'react';

/* ────────────────────────────────────────────────────────────
   Types
   ──────────────────────────────────────────────────────────── */

type Mode = 'wave' | 'blob';

interface WaveLayer {
  frequency: number;
  amplitude: number;
  phase: number;
  speed: number;
}

interface WaveConfig {
  layers: WaveLayer[];
  layerCount: number;
  width: number;
  height: number;
  color: string;
  gradientEnabled: boolean;
  gradientColor: string;
  flip: boolean;
  peaks: number;
  smoothness: number;
}

interface BlobConfig {
  complexity: number;
  size: number;
  color: string;
  rotation: number;
  points: number[];
  seed: number;
}

interface Preset {
  name: string;
  description: string;
  config: Partial<WaveConfig>;
}

/* ────────────────────────────────────────────────────────────
   Helpers
   ──────────────────────────────────────────────────────────── */

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateWavePath(
  config: WaveConfig,
  layerIndex: number,
): string {
  const { width, height, layers, flip, peaks } = config;
  const layer = layers[layerIndex];
  if (!layer) return '';

  const steps = 200;
  const stepSize = width / steps;
  const points: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const x = i * stepSize;
    const normalizedX = x / width;

    let y = 0;
    // Primary sine wave
    y += Math.sin(normalizedX * Math.PI * 2 * peaks * layer.frequency + layer.phase) * layer.amplitude;
    // Secondary harmonic for organic feel
    y += Math.sin(normalizedX * Math.PI * 2 * peaks * layer.frequency * 2.3 + layer.phase * 1.7) * (layer.amplitude * 0.3);
    // Tertiary detail
    y += Math.sin(normalizedX * Math.PI * 2 * peaks * layer.frequency * 0.5 + layer.phase * 0.3) * (layer.amplitude * 0.15);

    // Scale speed factor for visual variation across layers
    y *= (0.6 + layerIndex * 0.15);

    // Offset based on layer index
    const baseY = height * 0.5 + layerIndex * (height * 0.06);
    const finalY = flip ? baseY - y : baseY + y;

    points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${finalY.toFixed(2)}`);
  }

  // Close the path
  if (flip) {
    points.push(`L ${width} 0`);
    points.push(`L 0 0`);
  } else {
    points.push(`L ${width} ${height}`);
    points.push(`L 0 ${height}`);
  }
  points.push('Z');

  return points.join(' ');
}

function generateBlobPath(config: BlobConfig): string {
  const { complexity, size, rotation, seed } = config;
  const rand = seededRandom(seed);
  const numPoints = Math.max(4, complexity);
  const center = size / 2;
  const baseRadius = size * 0.35;

  const angles: number[] = [];
  const radii: number[] = [];

  for (let i = 0; i < numPoints; i++) {
    const angle = (Math.PI * 2 * i) / numPoints + (rotation * Math.PI) / 180;
    angles.push(angle);
    const variation = 0.6 + rand() * 0.8;
    radii.push(baseRadius * variation);
  }

  // Generate smooth blob using cubic bezier curves
  const controlPoints: { x: number; y: number }[] = [];
  for (let i = 0; i < numPoints; i++) {
    controlPoints.push({
      x: center + Math.cos(angles[i]) * radii[i],
      y: center + Math.sin(angles[i]) * radii[i],
    });
  }

  let path = `M ${controlPoints[0].x.toFixed(2)} ${controlPoints[0].y.toFixed(2)}`;

  for (let i = 0; i < numPoints; i++) {
    const curr = controlPoints[i];
    const next = controlPoints[(i + 1) % numPoints];
    const prev = controlPoints[(i - 1 + numPoints) % numPoints];
    const nextNext = controlPoints[(i + 2) % numPoints];

    // Catmull-Rom to cubic bezier conversion for smooth curves
    const tension = 0.3;
    const cp1x = curr.x + (next.x - prev.x) * tension;
    const cp1y = curr.y + (next.y - prev.y) * tension;
    const cp2x = next.x - (nextNext.x - curr.x) * tension;
    const cp2y = next.y - (nextNext.y - curr.y) * tension;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }

  path += ' Z';
  return path;
}

function layerOpacity(index: number, total: number): number {
  if (total === 1) return 1;
  return 0.3 + (index / (total - 1)) * 0.7;
}

function adjustColor(hex: string, amount: number): string {
  const r = Math.min(255, Math.max(0, parseInt(hex.slice(1, 3), 16) + amount));
  const g = Math.min(255, Math.max(0, parseInt(hex.slice(3, 5), 16) + amount));
  const b = Math.min(255, Math.max(0, parseInt(hex.slice(5, 7), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/* ────────────────────────────────────────────────────────────
   Presets
   ──────────────────────────────────────────────────────────── */

const WAVE_PRESETS: Preset[] = [
  {
    name: 'Gentle',
    description: 'Soft, smooth single wave',
    config: { layerCount: 1, peaks: 2, height: 150, layers: [{ frequency: 1, amplitude: 40, phase: 0, speed: 1 }] },
  },
  {
    name: 'Choppy',
    description: 'High-frequency ocean feel',
    config: { layerCount: 2, peaks: 6, height: 150, layers: [{ frequency: 1.5, amplitude: 25, phase: 0, speed: 1 }, { frequency: 2, amplitude: 15, phase: 1.2, speed: 1.3 }] },
  },
  {
    name: 'Layered',
    description: 'Multi-layer depth effect',
    config: {
      layerCount: 4,
      peaks: 3,
      height: 200,
      layers: [
        { frequency: 0.8, amplitude: 50, phase: 0, speed: 1 },
        { frequency: 1, amplitude: 40, phase: 0.8, speed: 1.1 },
        { frequency: 1.2, amplitude: 30, phase: 1.6, speed: 1.2 },
        { frequency: 1.5, amplitude: 20, phase: 2.4, speed: 1.4 },
      ],
    },
  },
  {
    name: 'Symmetric',
    description: 'Balanced wave pattern',
    config: { layerCount: 2, peaks: 4, height: 150, layers: [{ frequency: 1, amplitude: 35, phase: 0, speed: 1 }, { frequency: 1, amplitude: 35, phase: Math.PI, speed: 1 }] },
  },
  {
    name: 'Asymmetric',
    description: 'Organic uneven flow',
    config: { layerCount: 3, peaks: 3, height: 180, layers: [{ frequency: 0.7, amplitude: 55, phase: 0.3, speed: 1 }, { frequency: 1.3, amplitude: 30, phase: 2.1, speed: 1.2 }, { frequency: 2, amplitude: 15, phase: 4.5, speed: 1.5 }] },
  },
  {
    name: 'Stacked',
    description: 'Multi-color stacked divider',
    config: {
      layerCount: 5,
      peaks: 2,
      height: 250,
      gradientEnabled: true,
      layers: [
        { frequency: 0.6, amplitude: 60, phase: 0, speed: 1 },
        { frequency: 0.8, amplitude: 50, phase: 0.5, speed: 1.1 },
        { frequency: 1, amplitude: 40, phase: 1, speed: 1.2 },
        { frequency: 1.2, amplitude: 30, phase: 1.5, speed: 1.3 },
        { frequency: 1.4, amplitude: 20, phase: 2, speed: 1.4 },
      ],
    },
  },
  {
    name: 'Minimal',
    description: 'Subtle single curve',
    config: { layerCount: 1, peaks: 1, height: 120, layers: [{ frequency: 1, amplitude: 50, phase: 0.5, speed: 1 }] },
  },
  {
    name: 'Bold',
    description: 'Dramatic tall waves',
    config: { layerCount: 3, peaks: 2, height: 250, layers: [{ frequency: 0.8, amplitude: 80, phase: 0, speed: 1 }, { frequency: 1.2, amplitude: 60, phase: 1.2, speed: 1.2 }, { frequency: 1.6, amplitude: 40, phase: 2.4, speed: 1.4 }] },
  },
  {
    name: 'Ripple',
    description: 'Concentric ripple effect',
    config: { layerCount: 4, peaks: 5, height: 160, layers: [{ frequency: 1, amplitude: 20, phase: 0, speed: 1 }, { frequency: 1, amplitude: 18, phase: 0.4, speed: 1 }, { frequency: 1, amplitude: 16, phase: 0.8, speed: 1 }, { frequency: 1, amplitude: 14, phase: 1.2, speed: 1 }] },
  },
  {
    name: 'Mountain',
    description: 'Rugged terrain silhouette',
    config: { layerCount: 3, peaks: 4, height: 220, layers: [{ frequency: 1.8, amplitude: 70, phase: 0.2, speed: 1 }, { frequency: 2.5, amplitude: 40, phase: 1.8, speed: 1.3 }, { frequency: 3, amplitude: 20, phase: 3.5, speed: 1.6 }] },
  },
];

/* ────────────────────────────────────────────────────────────
   Sub-components
   ──────────────────────────────────────────────────────────── */

function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix = '',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-neutral-400">{label}</label>
        <span className="text-xs tabular-nums text-neutral-500">
          {step < 1 ? value.toFixed(1) : value}{suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-neutral-800 accent-violet-500 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-violet-500 [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:shadow-violet-500/30"
      />
    </div>
  );
}

function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const quickColors = ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1', '#f97316', '#ffffff'];

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-neutral-400">{label}</label>
      <div className="flex items-center gap-2">
        <div className="relative">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 w-8 cursor-pointer rounded-md border border-neutral-700 bg-transparent"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {quickColors.map((c) => (
            <button
              key={c}
              onClick={() => onChange(c)}
              className={`h-5 w-5 rounded-full border-2 transition ${
                value === c ? 'border-white scale-110' : 'border-transparent hover:border-neutral-500'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Select color ${c}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span className="text-xs font-medium text-neutral-400">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 rounded-full transition-colors ${
          checked ? 'bg-violet-500' : 'bg-neutral-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

/* ────────────────────────────────────────────────────────────
   SVG generators (pure functions that return React elements)
   ──────────────────────────────────────────────────────────── */

function buildWaveSVGString(config: WaveConfig): string {
  const { width, height, color, gradientEnabled, gradientColor, layers, layerCount } = config;
  const usedLayers = layers.slice(0, layerCount);

  let defs = '';
  let paths = '';

  usedLayers.forEach((_, i) => {
    const path = generateWavePath(config, i);
    const opacity = layerOpacity(i, usedLayers.length);
    const layerColor = usedLayers.length > 1 ? adjustColor(color, -i * 20) : color;

    if (gradientEnabled) {
      defs += `<linearGradient id="wg-${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${layerColor}"/><stop offset="100%" stop-color="${gradientColor}"/></linearGradient>`;
      paths += `<path d="${path}" fill="url(#wg-${i})" opacity="${opacity.toFixed(2)}"/>`;
    } else {
      paths += `<path d="${path}" fill="${layerColor}" opacity="${opacity.toFixed(2)}"/>`;
    }
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${defs ? `<defs>${defs}</defs>` : ''}${paths}</svg>`;
}

function buildBlobSVGString(config: BlobConfig): string {
  const { size, color } = config;
  const path = generateBlobPath(config);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path d="${path}" fill="${color}"/></svg>`;
}

/** Render a wave preview using React elements (no innerHTML). */
function WavePreview({ config }: { config: WaveConfig }) {
  const { width, height, color, gradientEnabled, gradientColor, layers, layerCount } = config;
  const usedLayers = layers.slice(0, layerCount);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="block w-full">
      {gradientEnabled && (
        <defs>
          {usedLayers.map((_, i) => {
            const layerColor = usedLayers.length > 1 ? adjustColor(color, -i * 20) : color;
            return (
              <linearGradient key={i} id={`wg-prev-${i}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={layerColor} />
                <stop offset="100%" stopColor={gradientColor} />
              </linearGradient>
            );
          })}
        </defs>
      )}
      {usedLayers.map((_, i) => {
        const d = generateWavePath(config, i);
        const opacity = layerOpacity(i, usedLayers.length);
        const layerColor = usedLayers.length > 1 ? adjustColor(color, -i * 20) : color;
        return (
          <path
            key={i}
            d={d}
            fill={gradientEnabled ? `url(#wg-prev-${i})` : layerColor}
            opacity={opacity.toFixed(2)}
          />
        );
      })}
    </svg>
  );
}

/** Render a blob preview using React elements (no innerHTML). */
function BlobPreview({ config }: { config: BlobConfig }) {
  const { size, color } = config;
  const d = generateBlobPath(config);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${size} ${size}`} className="block w-full">
      <path d={d} fill={color} />
    </svg>
  );
}

/* ────────────────────────────────────────────────────────────
   Copy / Download helpers
   ──────────────────────────────────────────────────────────── */

function copyToClipboard(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}

function svgToDataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function downloadSVG(svg: string, filename: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ────────────────────────────────────────────────────────────
   Notification Toast
   ──────────────────────────────────────────────────────────── */

function Toast({ message, visible }: { message: string; visible: boolean }) {
  return (
    <div
      className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-violet-600/25 transition-all duration-300 ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0 pointer-events-none'
      }`}
    >
      {message}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Main Component
   ──────────────────────────────────────────────────────────── */

export default function WaveGenerator() {
  const [mode, setMode] = useState<Mode>('wave');
  const [toast, setToast] = useState({ message: '', visible: false });
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Wave state
  const [waveConfig, setWaveConfig] = useState<WaveConfig>({
    layerCount: 3,
    width: 1440,
    height: 200,
    color: '#8b5cf6',
    gradientEnabled: false,
    gradientColor: '#3b82f6',
    flip: false,
    peaks: 3,
    smoothness: 200,
    layers: [
      { frequency: 1, amplitude: 50, phase: 0, speed: 1 },
      { frequency: 1.2, amplitude: 35, phase: 1.2, speed: 1.2 },
      { frequency: 1.5, amplitude: 20, phase: 2.4, speed: 1.4 },
      { frequency: 1.8, amplitude: 15, phase: 3.6, speed: 1.6 },
      { frequency: 2.2, amplitude: 10, phase: 4.8, speed: 1.8 },
    ],
  });

  // Blob state
  const [blobConfig, setBlobConfig] = useState<BlobConfig>({
    complexity: 8,
    size: 400,
    color: '#8b5cf6',
    rotation: 0,
    points: [],
    seed: 42,
  });

  // Preview background toggle
  const [previewBg, setPreviewBg] = useState<'dark' | 'light' | 'split'>('split');

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, visible: true });
    toastTimer.current = setTimeout(() => setToast((t) => ({ ...t, visible: false })), 2000);
  }, []);

  // Generate SVG strings for copy/download
  const waveSvgString = useMemo(() => buildWaveSVGString(waveConfig), [waveConfig]);
  const blobSvgString = useMemo(() => buildBlobSVGString(blobConfig), [blobConfig]);

  const currentSvg = mode === 'wave' ? waveSvgString : blobSvgString;

  // Formatted SVG for display
  const formattedSvg = useMemo(() => {
    return currentSvg
      .replace(/></g, '>\n<')
      .replace(/<defs>/g, '\n  <defs>')
      .replace(/<\/defs>/g, '\n  </defs>')
      .replace(/<linearGradient/g, '\n    <linearGradient')
      .replace(/<path/g, '\n  <path')
      .replace(/<\/svg>/g, '\n</svg>');
  }, [currentSvg]);

  const handleRandomize = useCallback(() => {
    if (mode === 'wave') {
      const newLayers: WaveLayer[] = [];
      for (let i = 0; i < 5; i++) {
        newLayers.push({
          frequency: 0.5 + Math.random() * 2,
          amplitude: 15 + Math.random() * 60,
          phase: Math.random() * Math.PI * 2,
          speed: 0.8 + Math.random() * 0.8,
        });
      }
      setWaveConfig((prev) => ({
        ...prev,
        layers: newLayers,
        peaks: Math.floor(1 + Math.random() * 5),
      }));
    } else {
      setBlobConfig((prev) => ({
        ...prev,
        seed: Math.floor(Math.random() * 100000),
        complexity: Math.floor(5 + Math.random() * 12),
        rotation: Math.floor(Math.random() * 360),
      }));
    }
  }, [mode]);

  const handleApplyPreset = useCallback((preset: Preset) => {
    setWaveConfig((prev) => ({
      ...prev,
      ...preset.config,
      layers: preset.config.layers
        ? [...preset.config.layers, ...prev.layers.slice(preset.config.layers.length)]
        : prev.layers,
    }));
  }, []);

  const handleCopySVG = useCallback(() => {
    copyToClipboard(currentSvg).then(() => showToast('SVG copied to clipboard'));
  }, [currentSvg, showToast]);

  const handleCopyCSS = useCallback(() => {
    const css = `background-image: ${svgToDataUri(currentSvg)};
background-repeat: no-repeat;
background-size: 100% auto;
background-position: bottom;`;
    copyToClipboard(css).then(() => showToast('CSS copied to clipboard'));
  }, [currentSvg, showToast]);

  const handleDownload = useCallback(() => {
    downloadSVG(currentSvg, mode === 'wave' ? 'wave-divider.svg' : 'blob-shape.svg');
    showToast('SVG downloaded');
  }, [currentSvg, mode, showToast]);

  const updateWave = useCallback((updates: Partial<WaveConfig>) => {
    setWaveConfig((prev) => ({ ...prev, ...updates }));
  }, []);

  const updateBlob = useCallback((updates: Partial<BlobConfig>) => {
    setBlobConfig((prev) => ({ ...prev, ...updates }));
  }, []);

  return (
    <div className="flex flex-col gap-8">
      {/* Intro */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
          SVG Wave Generator
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-neutral-400">
          Create beautiful SVG wave dividers and blob shapes for your web projects.
          Customize, preview on dark and light backgrounds, then copy or download.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => setMode('wave')}
          className={`rounded-lg px-5 py-2 text-sm font-medium transition ${
            mode === 'wave'
              ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25'
              : 'bg-neutral-800/60 text-neutral-400 hover:bg-neutral-800 hover:text-white'
          }`}
        >
          Wave Divider
        </button>
        <button
          onClick={() => setMode('blob')}
          className={`rounded-lg px-5 py-2 text-sm font-medium transition ${
            mode === 'blob'
              ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25'
              : 'bg-neutral-800/60 text-neutral-400 hover:bg-neutral-800 hover:text-white'
          }`}
        >
          Blob Shape
        </button>
      </div>

      {/* Main Grid: Preview + Controls */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Preview Area */}
        <div className="flex flex-col gap-4">
          {/* Background toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-neutral-500">Preview:</span>
            {(['dark', 'light', 'split'] as const).map((bg) => (
              <button
                key={bg}
                onClick={() => setPreviewBg(bg)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                  previewBg === bg
                    ? 'bg-neutral-700 text-white'
                    : 'text-neutral-500 hover:text-neutral-300'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>

          {/* Preview */}
          <div className="overflow-hidden rounded-2xl border border-neutral-800">
            {previewBg === 'split' ? (
              <div className="grid grid-cols-2">
                <div className="flex items-end bg-neutral-900 p-0" style={{ minHeight: mode === 'wave' ? '280px' : '360px' }}>
                  {mode === 'wave' ? (
                    <WavePreview config={waveConfig} />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-8">
                      <div className="w-full max-w-[200px]">
                        <BlobPreview config={blobConfig} />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-end bg-white p-0" style={{ minHeight: mode === 'wave' ? '280px' : '360px' }}>
                  {mode === 'wave' ? (
                    <WavePreview config={waveConfig} />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-8">
                      <div className="w-full max-w-[200px]">
                        <BlobPreview config={blobConfig} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className="flex items-end p-0"
                style={{
                  minHeight: mode === 'wave' ? '280px' : '360px',
                  backgroundColor: previewBg === 'dark' ? '#171717' : '#ffffff',
                }}
              >
                {mode === 'wave' ? (
                  <WavePreview config={waveConfig} />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-8" style={{ minHeight: '360px' }}>
                    <div className="w-full max-w-[280px]">
                      <BlobPreview config={blobConfig} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRandomize}
              className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-violet-600/25 transition hover:bg-violet-500"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 0 0-3.7-3.7 48.678 48.678 0 0 0-7.324 0 4.006 4.006 0 0 0-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 0 0 3.7 3.7 48.656 48.656 0 0 0 7.324 0 4.006 4.006 0 0 0 3.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3-3 3" />
              </svg>
              Randomize
            </button>
            <button
              onClick={handleCopySVG}
              className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-800/60 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:border-neutral-600 hover:bg-neutral-800 hover:text-white"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0 0 13.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 0 1-.75.75H9.75a.75.75 0 0 1-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 0 1 1.927-.184" />
              </svg>
              Copy SVG
            </button>
            <button
              onClick={handleCopyCSS}
              className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-800/60 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:border-neutral-600 hover:bg-neutral-800 hover:text-white"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5" />
              </svg>
              Copy CSS
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-800/60 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:border-neutral-600 hover:bg-neutral-800 hover:text-white"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              Download SVG
            </button>
          </div>

          {/* SVG Code Preview */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">SVG Code</span>
              <button
                onClick={handleCopySVG}
                className="text-xs font-medium text-violet-400 transition hover:text-violet-300"
              >
                Copy
              </button>
            </div>
            <div className="max-h-48 overflow-auto rounded-xl border border-neutral-800 bg-neutral-950 p-4">
              <pre className="text-xs leading-relaxed text-neutral-400">
                <code>{formattedSvg}</code>
              </pre>
            </div>
          </div>
        </div>

        {/* Controls Panel */}
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5">
            <h2 className="mb-4 text-sm font-semibold text-white">
              {mode === 'wave' ? 'Wave Controls' : 'Blob Controls'}
            </h2>

            <div className="flex flex-col gap-4">
              {mode === 'wave' ? (
                <>
                  <Slider
                    label="Layers"
                    value={waveConfig.layerCount}
                    onChange={(v) => updateWave({ layerCount: v })}
                    min={1}
                    max={5}
                  />
                  <Slider
                    label="Peaks"
                    value={waveConfig.peaks}
                    onChange={(v) => updateWave({ peaks: v })}
                    min={1}
                    max={8}
                  />
                  <Slider
                    label="Height"
                    value={waveConfig.height}
                    onChange={(v) => updateWave({ height: v })}
                    min={60}
                    max={400}
                    suffix="px"
                  />
                  <Slider
                    label="Amplitude"
                    value={waveConfig.layers[0]?.amplitude ?? 40}
                    onChange={(v) => {
                      const newLayers = waveConfig.layers.map((l, i) => ({
                        ...l,
                        amplitude: Math.max(5, v - i * 10),
                      }));
                      updateWave({ layers: newLayers });
                    }}
                    min={10}
                    max={100}
                  />
                  <Slider
                    label="Frequency"
                    value={waveConfig.layers[0]?.frequency ?? 1}
                    onChange={(v) => {
                      const newLayers = waveConfig.layers.map((l, i) => ({
                        ...l,
                        frequency: v + i * 0.2,
                      }));
                      updateWave({ layers: newLayers });
                    }}
                    min={0.3}
                    max={3}
                    step={0.1}
                  />
                  <ColorPicker
                    label="Color"
                    value={waveConfig.color}
                    onChange={(v) => updateWave({ color: v })}
                  />
                  <Toggle
                    label="Gradient"
                    checked={waveConfig.gradientEnabled}
                    onChange={(v) => updateWave({ gradientEnabled: v })}
                  />
                  {waveConfig.gradientEnabled && (
                    <ColorPicker
                      label="Gradient End"
                      value={waveConfig.gradientColor}
                      onChange={(v) => updateWave({ gradientColor: v })}
                    />
                  )}
                  <Toggle
                    label="Flip Vertically"
                    checked={waveConfig.flip}
                    onChange={(v) => updateWave({ flip: v })}
                  />
                </>
              ) : (
                <>
                  <Slider
                    label="Complexity"
                    value={blobConfig.complexity}
                    onChange={(v) => updateBlob({ complexity: v })}
                    min={3}
                    max={16}
                  />
                  <Slider
                    label="Size"
                    value={blobConfig.size}
                    onChange={(v) => updateBlob({ size: v })}
                    min={200}
                    max={600}
                    suffix="px"
                  />
                  <Slider
                    label="Rotation"
                    value={blobConfig.rotation}
                    onChange={(v) => updateBlob({ rotation: v })}
                    min={0}
                    max={360}
                    suffix="deg"
                  />
                  <ColorPicker
                    label="Color"
                    value={blobConfig.color}
                    onChange={(v) => updateBlob({ color: v })}
                  />
                  <button
                    onClick={() => updateBlob({ seed: Math.floor(Math.random() * 100000) })}
                    className="mt-1 w-full rounded-lg border border-neutral-700 bg-neutral-800/60 px-4 py-2 text-xs font-medium text-neutral-300 transition hover:border-neutral-600 hover:bg-neutral-800 hover:text-white"
                  >
                    New Seed
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Presets (wave mode only) */}
          {mode === 'wave' && (
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5">
              <h2 className="mb-3 text-sm font-semibold text-white">Presets</h2>
              <div className="grid grid-cols-2 gap-2">
                {WAVE_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleApplyPreset(preset)}
                    className="group flex flex-col items-start rounded-lg border border-neutral-800 bg-neutral-900/80 p-2.5 text-left transition hover:border-violet-500/40 hover:bg-violet-500/5"
                  >
                    <span className="text-xs font-medium text-neutral-300 group-hover:text-white">
                      {preset.name}
                    </span>
                    <span className="text-[10px] text-neutral-600 group-hover:text-neutral-400">
                      {preset.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SEO content section */}
      <section className="mt-8 rounded-2xl border border-neutral-800 bg-neutral-900/30 p-6 md:p-8">
        <h2 className="text-xl font-bold text-white sm:text-2xl">How to use SVG wave dividers</h2>
        <div className="mt-4 grid gap-6 text-sm leading-relaxed text-neutral-400 md:grid-cols-2">
          <div>
            <h3 className="mb-2 font-semibold text-neutral-300">As an inline SVG</h3>
            <p>
              Paste the SVG code directly into your HTML between page sections.
              Use <code className="rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-violet-400">width=&quot;100%&quot;</code> and{' '}
              <code className="rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-violet-400">preserveAspectRatio=&quot;none&quot;</code>{' '}
              for full-width section dividers that stretch responsively.
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-neutral-300">As a CSS background</h3>
            <p>
              Use the &quot;Copy CSS&quot; button to get a data-URI encoded background-image.
              Apply it to a div positioned between sections. Set{' '}
              <code className="rounded bg-neutral-800 px-1.5 py-0.5 text-xs text-violet-400">background-size: 100% auto</code>{' '}
              for responsive scaling.
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-neutral-300">Layered waves</h3>
            <p>
              Increase the layer count for depth. Each layer renders with slightly different
              opacity and color offset, creating a natural parallax-like depth effect
              perfect for hero sections and page transitions.
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-semibold text-neutral-300">Blob shapes</h3>
            <p>
              Switch to Blob mode for organic shapes useful as background decorations,
              image masks, or abstract design elements. Adjust complexity for smoother
              or more angular results.
            </p>
          </div>
        </div>
      </section>

      <Toast message={toast.message} visible={toast.visible} />
    </div>
  );
}

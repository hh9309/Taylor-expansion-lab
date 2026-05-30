/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { Target, HelpCircle, Eye, AlertCircle, Compass } from 'lucide-react';
import { animate } from 'motion/react';
import { MathFunctionPreset, ActiveModule } from '../types';
import {
  evaluateTaylorPolynomial,
  generateCurvePoints,
  generateTaylorCurvePoints,
  WAVEFORM_PRESETS,
  WaveformId,
  Point
} from '../utils/mathEngine';

interface MathPlotterProps {
  activeModule: ActiveModule;
  preset: MathFunctionPreset;
  degree: number;
  expansionCenter: number;
  setExpansionCenter: (x0: number) => void;
  zoomLevel: number;
  showFourier: boolean;
  fourierTerms: number;
  selectedWaveformId: WaveformId;
  setSelectedWaveformId: (id: WaveformId) => void;
  radarSweeping: boolean;
}

export const MathPlotter: React.FC<MathPlotterProps> = ({
  activeModule,
  preset,
  degree,
  expansionCenter,
  setExpansionCenter,
  zoomLevel,
  showFourier,
  fourierTerms,
  selectedWaveformId,
  setSelectedWaveformId,
  radarSweeping,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const radarRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingCenter, setIsDraggingCenter] = useState(false);
  const [showDerivative, setShowDerivative] = useState(false);

  // SVG viewport dimensions
  const width = 600;
  const height = 400;

  // Animated camera state
  const [animatedZoom, setAnimatedZoom] = useState(zoomLevel);
  const centerX = activeModule === 'linearization' ? expansionCenter : 0;
  const fX0 = preset.evaluate(expansionCenter);
  const centerY = isNaN(fX0) || !isFinite(fX0) ? 0 : fX0;

  const [animatedCenterX, setAnimatedCenterX] = useState(centerX);
  const [animatedCenterY, setAnimatedCenterY] = useState(centerY);

  // Drive zoom spring animation
  useEffect(() => {
    const controls = animate(animatedZoom, zoomLevel, {
      type: 'spring',
      stiffness: 90,
      damping: 20,
      onUpdate: (latest) => setAnimatedZoom(latest),
    });
    return () => controls.stop();
  }, [zoomLevel]);

  // Drive center panning spring animation, but bypass while dragging to keep dragging responsive
  useEffect(() => {
    if (isDraggingCenter) {
      setAnimatedCenterX(centerX);
      setAnimatedCenterY(centerY);
      return;
    }
    const controlsX = animate(animatedCenterX, centerX, {
      type: 'spring',
      stiffness: 90,
      damping: 20,
      onUpdate: (latest) => setAnimatedCenterX(latest),
    });
    const controlsY = animate(animatedCenterY, centerY, {
      type: 'spring',
      stiffness: 90,
      damping: 20,
      onUpdate: (latest) => setAnimatedCenterY(latest),
    });
    return () => {
      controlsX.stop();
      controlsY.stop();
    };
  }, [centerX, centerY, isDraggingCenter]);

  // Compute coordinate ranges based on animated zoom level
  const originalXRange = preset.xRange;
  const mathSpanX = (originalXRange[1] - originalXRange[0]) / animatedZoom;
  const minX = animatedCenterX - mathSpanX / 2;
  const maxX = animatedCenterX + mathSpanX / 2;

  // Smart vertical centering around expansion point function value
  const originalYRange = preset.yRange;
  const mathSpanY = (originalYRange[1] - originalYRange[0]) / animatedZoom;
  const minY = animatedCenterY - mathSpanY / 2;
  const maxY = animatedCenterY + mathSpanY / 2;

  // Translate math coordinates to SVG coordinates
  const mapX = (x: number) => ((x - minX) / (maxX - minX)) * width;
  const mapY = (y: number) => height - ((y - minY) / (maxY - minY)) * height;

  // Translate SVG coordinates to math coordinates
  const unmapX = (px: number) => minX + (px / width) * (maxX - minX);

  // Keep latest mapping values in a mutable ref to optimize high-frequency drag listener
  const dragValuesRef = useRef({ minX, maxX, originalXRange, width, setExpansionCenter, svgRef });
  useEffect(() => {
    dragValuesRef.current = { minX, maxX, originalXRange, width, setExpansionCenter, svgRef };
  });

  // High-performance direct DOM RAF sweeping loop
  useEffect(() => {
    let animationFrameId: number;
    let angle = 0;

    const updateFrame = () => {
      angle = (angle + 1.2) % 360;
      if (radarRef.current) {
        radarRef.current.style.transform = `rotate(${angle}deg)`;
      }
      animationFrameId = requestAnimationFrame(updateFrame);
    };

    if (activeModule === 'convergence' && radarSweeping) {
      animationFrameId = requestAnimationFrame(updateFrame);
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [activeModule, radarSweeping]);

  // Generate original and Taylor curve points
  const fEvaluate = activeModule === 'morph' 
    ? WAVEFORM_PRESETS[selectedWaveformId].evaluate
    : preset.evaluate;

  const taylorEvaluate = (x: number) => {
    if (activeModule === 'morph') {
      return WAVEFORM_PRESETS[selectedWaveformId].getTaylorEvaluate(x, degree, expansionCenter);
    }
    return evaluateTaylorPolynomial(preset, degree, expansionCenter, x);
  };

  const fourierEvaluate = (x: number) => {
    if (activeModule === 'morph') {
      return WAVEFORM_PRESETS[selectedWaveformId].fourierEvaluate(x, fourierTerms);
    }
    return preset.fourierEvaluate(x, fourierTerms);
  };

  // Numerical central differences helper for derivative f'(x)
  const derivativeEvaluate = (x: number): number => {
    const h = 0.001;
    const yPlus = fEvaluate(x + h);
    const yMinus = fEvaluate(x - h);
    if (isNaN(yPlus) || isNaN(yMinus) || !isFinite(yPlus) || !isFinite(yMinus)) {
      return NaN;
    }
    return (yPlus - yMinus) / (2 * h);
  };

  // Build grid ticks
  const generateGridTicks = () => {
    const ticks: number[] = [];
    const step = mathSpanX / 8;
    // Round to reasonable intervals
    const niceStep = parseFloat(step.toPrecision(1));
    if (niceStep === 0) return { ticks: [], step: 0 };
    
    const startTick = Math.ceil(minX / niceStep) * niceStep;
    for (let x = startTick; x <= maxX; x += niceStep) {
      ticks.push(x);
    }
    return { ticks, step: niceStep };
  };

  const tickData = generateGridTicks();

  // Drag expansion center x0
  const handleMouseDown = () => {
    setIsDraggingCenter(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const { minX: curMinX, maxX: curMaxX, originalXRange: curXRange, width: curWidth, setExpansionCenter: curSetX0, svgRef: curSvgRef } = dragValuesRef.current;
      if (!isDraggingCenter || !curSvgRef.current) return;
      
      const rect = curSvgRef.current.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      const clickedMathX = curMinX + (relativeX / rect.width) * (curMaxX - curMinX);
      
      // Clamp within reasonable limits for the selected preset
      const clampedX = Math.max(curXRange[0] + 0.1, Math.min(curXRange[1] - 0.1, clickedMathX));
      curSetX0(parseFloat(clampedX.toFixed(3)));
    };

    const handleMouseUp = () => {
      setIsDraggingCenter(false);
    };

    if (isDraggingCenter) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingCenter]);

  // Generate SVG paths
  const getSvgPathFromArray = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return '';
    return points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`)
      .join(' ');
  };

  // Smooth steps for plotting curves
  const samplingCount = 180;
  const fPoints: Point[] = [];
  const taylorPoints: Point[] = [];
  const fourierPoints: Point[] = [];
  const derivativePoints: Point[] = [];

  const xStep = (maxX - minX) / (samplingCount - 1);
  for (let i = 0; i < samplingCount; i++) {
    const x = minX + i * xStep;
    // Main original function
    const yVal = fEvaluate(x);
    if (!isNaN(yVal) && isFinite(yVal)) {
      fPoints.push({ x, y: yVal });
    }
    // Taylor approximation
    const yTay = taylorEvaluate(x);
    if (!isNaN(yTay) && isFinite(yTay) && Math.abs(yTay) < 100) {
      taylorPoints.push({ x, y: yTay });
    }
    // Fourier comparison (for Morph mode or overlay)
    if (showFourier || activeModule === 'morph') {
      const yFour = fourierEvaluate(x);
      if (!isNaN(yFour) && isFinite(yFour)) {
        fourierPoints.push({ x, y: yFour });
      }
    }
    // Derivative overlay plot of the selected function
    if (showDerivative && activeModule !== 'morph') {
      const yDer = derivativeEvaluate(x);
      if (!isNaN(yDer) && isFinite(yDer) && Math.abs(yDer) < 100) {
        derivativePoints.push({ x, y: yDer });
      }
    }
  }

  const fPath = getSvgPathFromArray(fPoints);
  const taylorPath = getSvgPathFromArray(taylorPoints);
  const fourierPath = getSvgPathFromArray(fourierPoints);
  const derivativePath = getSvgPathFromArray(derivativePoints);

  const dfX0 = derivativeEvaluate(expansionCenter);

  // Generate error shaded polygon (between original f and Taylor)
  const getErrorPolygonPoints = () => {
    if (fPoints.length === 0 || taylorPoints.length === 0) return '';
    // Find shared x range
    const fMap = new Map(fPoints.map(p => [p.x.toFixed(4), p.y]));
    const polyCoords: string[] = [];
    
    // We only shade within a safe boundary
    const overlapPoints = taylorPoints.filter(tp => {
      const k = tp.x.toFixed(4);
      return fMap.has(k) && Math.abs(tp.y - (fMap.get(k) || 0)) < 15;
    });

    if (overlapPoints.length < 2) return '';

    // Forward path: Taylor points
    const forward = overlapPoints.map(p => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`);
    // Backward path: Original points
    const backward = overlapPoints
      .slice()
      .reverse()
      .map(p => {
        const oy = fMap.get(p.x.toFixed(4)) || 0;
        return `${mapX(p.x).toFixed(1)},${mapY(oy).toFixed(1)}`;
      });

    return [...forward, ...backward].join(' ');
  };

  const errorPolygonPoints = getErrorPolygonPoints();

  // Helper inside the Convergence Explorer to calculate convergence radius
  // R = distance to nearest singularity
  const getConvergenceRadius = () => {
    if (preset.singularities.length === 0) return Infinity;
    // distance = sqrt((x_s - x0)^2 + y_s^2)
    return Math.min(
      ...preset.singularities.map(sing =>
        Math.sqrt(Math.pow(sing.x - expansionCenter, 2) + Math.pow(sing.y, 2))
      )
    );
  };

  const R = getConvergenceRadius();
  const radiusPx = isFinite(R) ? (R / (maxX - minX)) * width : 0;

  // Component rendering
  return (
    <div id="math-display-container" className="flex flex-col bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm relative">
      {/* Upper info panel */}
      <div className="flex justify-between items-center px-5 py-3.5 bg-slate-50 border-b border-slate-200 text-slate-600 font-mono text-xs select-none">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
          <span className="font-semibold text-slate-700">
            {activeModule === 'morph' ? `级数蜕变: ${WAVEFORM_PRESETS[selectedWaveformId].name}` : `当前函数: ${preset.name}`}
          </span>
        </div>
        <div className="flex items-center gap-3 text-slate-500 font-medium">
          {activeModule !== 'morph' && (
            <button
              onClick={() => setShowDerivative(!showDerivative)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider transition-all duration-150 flex items-center gap-1 border shadow-sm cursor-pointer select-none ${
                showDerivative
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-250 shadow-emerald-50'
                  : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
              title="叠加显示一阶导数 f'(x) 曲线 (Overlay f'(x) curve)"
            >
              <Eye size={11} className={showDerivative ? 'text-emerald-600 animate-pulse' : 'text-slate-400'} />
              <span>导数 f'(x)</span>
            </button>
          )}
          <span>x₀ = {expansionCenter.toFixed(2)}</span>
          <span>阶数 N = {degree}</span>
          <span>缩放 = {animatedZoom >= 10 ? Math.round(animatedZoom) : animatedZoom.toFixed(1)}x</span>
        </div>
      </div>

      {/* Main SVG Container */}
      <div className="relative flex-1 min-h-[360px] md:min-h-[400px] flex items-center justify-center bg-slate-50/50 p-2 border-b border-slate-150">
        {/* Plot Legend Overlay */}
        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur border border-slate-200 rounded-xl px-2.5 py-1.5 text-[9px] font-sans flex flex-col gap-1 pointer-events-none select-none shadow-sm z-15">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-400 inline-block rounded-full"></span>
            <span className="text-slate-600 font-bold">原函数 f(x)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-indigo-600 inline-block rounded-full"></span>
            <span className="text-slate-600 font-bold">泰勒极数 P_N(x)</span>
          </div>
          {(showFourier || activeModule === 'morph') && (
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#fbbf24] inline-block rounded-full"></span>
              <span className="text-slate-600 font-bold">傅里叶级数 S_N(x)</span>
            </div>
          )}
          {showDerivative && activeModule !== 'morph' && (
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-emerald-600 inline-block"></span>
              <span className="text-emerald-700 font-extrabold">导数 f'(x)</span>
            </div>
          )}
        </div>

        {/* Radar boundary ambient backdrop (Convergence plane) */}
        {activeModule === 'convergence' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
            <div className="w-80 h-80 rounded-full border border-dashed border-indigo-200 pulse-bg relative flex items-center justify-center">
              <div className="w-56 h-56 rounded-full border border-slate-200 flex items-center justify-center">
                <div className="w-32 h-32 rounded-full border border-slate-200/50"></div>
              </div>
            </div>
          </div>
        )}

        {/* 2D Complex plane Sweep Radar (Convergence view) */}
        {activeModule === 'convergence' && radarSweeping && (
          <div 
            ref={radarRef}
            className="absolute bg-gradient-to-tr from-indigo-900/0 via-indigo-950/0 to-indigo-500/10 w-[400px] h-[400px] rounded-full pointer-events-none leading-none origin-center"
            style={{ 
              top: 'calc(50% - 200px)', 
              left: 'calc(50% - 200px)',
              transform: 'rotate(0deg)'
            }}
          />
        )}

        <svg
          id="visualizer-svg"
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full cursor-crosshair select-none"
        >
          {/* Subtle Grid Lines */}
          <g id="grid-lines" className="stroke-slate-200 stroke-[1px]">
            {/* Horizontal Grid Ticks */}
            {Array.from({ length: 9 }).map((_, i) => {
              const yVal = minY + (i / 8) * (maxY - minY);
              const py = mapY(yVal);
              return (
                <line
                  key={`horiz-${i}`}
                  x1={0}
                  y1={py}
                  x2={width}
                  y2={py}
                  strokeDasharray={Math.abs(yVal) < 0.01 ? '0' : '2, 4'}
                  stroke={Math.abs(yVal) < 0.01 ? '#94a3b8' : undefined}
                />
              );
            })}
            {/* Vertical Grid Ticks */}
            {tickData?.ticks?.map((xVal, i) => {
              const px = mapX(xVal);
              return (
                <line
                  key={`vert-${i}`}
                  x1={px}
                  y1={0}
                  x2={px}
                  y2={height}
                  strokeDasharray={Math.abs(xVal) < 0.01 ? '0' : '2, 4'}
                  stroke={Math.abs(xVal) < 0.01 ? '#94a3b8' : undefined}
                />
              );
            })}
          </g>

          {/* Convergence Boundary "Energy Field Zone" (收敛域结界) */}
          {activeModule === 'convergence' && isFinite(R) && (
            <g id="convergence-radius">
              {/* Convergence limits on the real-axis */}
              <rect
                x={mapX(expansionCenter - R)}
                y={0}
                width={mapX(expansionCenter + R) - mapX(expansionCenter - R)}
                height={height}
                fill="url(#convergence-glow-real)"
                className="opacity-15"
              />
              {/* Safe limits boundaries */}
              <line
                x1={mapX(expansionCenter - R)}
                y1={0}
                x2={mapX(expansionCenter - R)}
                y2={height}
                stroke="#4f46e5"
                strokeWidth="2"
                strokeDasharray="4,4"
              />
              <line
                x1={mapX(expansionCenter + R)}
                y1={0}
                x2={mapX(expansionCenter + R)}
                y2={height}
                stroke="#4f46e5"
                strokeWidth="2"
                strokeDasharray="4,4"
              />
              {/* Limit Label indicators */}
              <text
                x={mapX(expansionCenter - R) + 10}
                y={30}
                fill="#4f46e5"
                fontSize="10"
                fontFamily="monospace"
                className="font-bold tracking-tight"
              >
                LIFT BOUND: {(expansionCenter - R).toFixed(2)}
              </text>
              <text
                x={mapX(expansionCenter + R) - 100}
                y={30}
                fill="#4f46e5"
                fontSize="10"
                fontFamily="monospace"
                className="font-bold tracking-tight"
              >
                RGT BOUND: {(expansionCenter + R).toFixed(2)}
              </text>
            </g>
          )}

          {/* Grids Value Ticks Text Labels */}
          <g id="grid-labels" className="fill-slate-400 font-mono text-[9px] select-none" pointerEvents="none">
            {/* Draw Y-axis ticks labels */}
            {Array.from({ length: 5 }).map((_, i) => {
              const yVal = minY + (i / 4) * (maxY - minY);
              const py = mapY(yVal);
              if (py < 20 || py > height - 10) return null;
              return (
                <text key={`ylabel-${i}`} x={8} y={py + 3} textAnchor="start" className="font-semibold">
                  {yVal.toFixed(1)}
                </text>
              );
            })}
            {/* Draw X-axis nice ticks labels */}
            {tickData?.ticks?.map((xVal, i) => {
              const px = mapX(xVal);
              if (px < 15 || px > width - 15) return null;
              return (
                <text key={`xlabel-${i}`} x={px} y={height - 8} textAnchor="middle" className="font-semibold">
                  {xVal.toFixed(1)}
                </text>
              );
            })}
          </g>

          {/* Waveform selection selector overlays for Morph Mode */}
          {activeModule === 'morph' && (
            <foreignObject x="15" y="15" width="220" height="120" className="pointer-events-auto">
              <div id="morph-waveform-picker" className="bg-white/95 backdrop-blur border border-slate-200 rounded-xl p-2.5 flex flex-col gap-1 shadow-md text-slate-850">
                <span className="font-sans text-[10px] font-bold text-slate-400 mb-1 tracking-wider uppercase">级数比较基底波形:</span>
                {(['square', 'triangle', 'sawtooth'] as WaveformId[]).map((id) => (
                  <button
                    key={id}
                    id={`wave-btn-${id}`}
                    onClick={() => setSelectedWaveformId(id)}
                    className={`text-left text-xs px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
                      selectedWaveformId === id
                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-100 font-bold'
                        : 'hover:bg-slate-50 text-slate-500'
                    }`}
                  >
                    <span>{WAVEFORM_PRESETS[id].name}</span>
                    <span className="text-[9px] font-mono opacity-80 text-right">
                      {id === 'square' ? '直代曲退化' : id === 'triangle' ? '拐角尖锐' : '不对称梯度'}
                    </span>
                  </button>
                ))}
              </div>
            </foreignObject>
          )}

          {/* Dynamic Error Field Shading for builder or error field mode (量化泰勒余项) */}
          {(activeModule === 'builder' || activeModule === 'error_field') && errorPolygonPoints && (
            <polygon
              id="error-corridor-shading"
              points={errorPolygonPoints}
              fill="url(#error-glow)"
              className="transition-all duration-300 pointer-events-none"
            />
          )}

          {/* Error Heat ribbon at the bottom of the graph for Error Field Engine */}
          {activeModule === 'error_field' && (
            <foreignObject x="0" y={height - 25} width={width} height="12">
              <div className="px-3 w-full h-full flex items-center justify-between">
                <div className="w-full h-2 rounded bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-600 relative overflow-hidden flex items-center">
                  {/* Dynamic tracking needle for current expansion error */}
                  <span className="text-[8px] text-white/95 font-mono uppercase tracking-wider pl-2 font-bold drop-shadow-sm">
                    误差能量场: 绿色(极高精度) → 橙红(阶数不足)
                  </span>
                </div>
              </div>
            </foreignObject>
          )}

          {/* SVG Definitions for Gradients */}
          <defs>
            {/* Glow for convergence border */}
            <linearGradient id="convergence-glow-real" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.0" />
              <stop offset="25%" stopColor="#4f46e5" stopOpacity="0.08" />
              <stop offset="50%" stopColor="#6366f1" stopOpacity="0.15" />
              <stop offset="75%" stopColor="#4f46e5" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.0" />
            </linearGradient>

            {/* Shaded error corridor glow fill */}
            <linearGradient id="error-glow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.08" />
              <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Fourier Approximation Curve (Global周期基底) */}
          {(showFourier || activeModule === 'morph') && fourierPath && (
            <path
              id="fourier-series-curve"
              d={fourierPath}
              fill="none"
              stroke="#fbbf24" /* gold/orange */
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="opacity-90 animate-pulse"
              strokeDasharray={activeModule === 'morph' ? '0' : '2, 3'}
            />
          )}

          {/* Derivative Curve f'(x) */}
          {showDerivative && activeModule !== 'morph' && derivativePath && (
            <path
              id="derivative-function-curve"
              d={derivativePath}
              fill="none"
              stroke="#059669" /* emerald green */
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4, 4"
              className="opacity-80 transition-all duration-300"
            />
          )}

          {/* Target original function Curve f(x) */}
          {fPath && (
            <path
              id="original-function-curve"
              d={fPath}
              fill="none"
              stroke="#94a3b8" /* slate grey */
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="opacity-50 transition-all duration-300"
            />
          )}

          {/* Taylor Approximation Curve P_n(x) (Local多项式修剪) */}
          {taylorPath && (
            <path
              id="taylor-polynomial-curve"
              d={taylorPath}
              fill="none"
              stroke="#4f46e5" /* indigo Sleek */
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="opacity-100 shadow-md drop-shadow-[0_2px_10px_rgba(79,70,229,0.25)] transition-all duration-300"
            />
          )}

          {/* Tangent line for Local Linearization Lab (以直代曲) */}
          {activeModule === 'linearization' && (
            <g id="tangent-helpers">
              {/* Show error zoom focal box */}
              <circle
                cx={mapX(expansionCenter)}
                cy={mapY(fX0)}
                r={40 / animatedZoom + 6}
                fill="none"
                stroke="#4f46e5"
                strokeWidth="1.5"
                strokeDasharray="4, 4"
                className="opacity-70 animate-pulse"
              />
            </g>
          )}

          {/* Complex plane singularities (poles) display (奇点捕获雷达) */}
          {activeModule === 'convergence' &&
            preset.singularities.map((sing, idx) => {
              const isComplex = Math.abs(sing.y) > 0.01;
              const px = mapX(sing.x);
              const py = mapY(sing.y);
              
              // Only draw if within visual bounds
              if (px < 0 || px > width || py < 0 || py > height) return null;

              return (
                <g key={`singularity-${idx}`} id={`singularity-pin-${idx}`} className="group cursor-help">
                  {/* Danger aura */}
                  <circle
                    cx={px}
                    cy={py}
                    r="12"
                    fill="#f43f5e"
                    fillOpacity="0.15"
                    className="animate-ping"
                  />
                  {/* Outer ring */}
                  <circle
                    cx={px}
                    cy={py}
                    r="6"
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="2"
                  />
                  {/* Focal center dot */}
                  <circle cx={px} cy={py} r="2.5" fill="#f43f5e" />
                  
                  {/* Complex Singular connection lines */}
                  {isComplex && (
                    <line
                      x1={px}
                      y1={mapY(0)}
                      x2={px}
                      y2={py}
                      stroke="#f43f5e"
                      strokeWidth="1"
                      strokeDasharray="3,3"
                      className="opacity-60"
                    />
                  )}

                  {/* Danger Pin Tag labels */}
                  <rect
                    x={px - 58}
                    y={py - 25}
                    width="116"
                    height="16"
                    rx="3"
                    fill="#f43f5e"
                    className="opacity-95 shadow-md shadow-stone-900"
                  />
                  <text
                    x={px}
                    y={py - 14}
                    fill="#ffffff"
                    fontSize="8"
                    fontFamily="monospace"
                    textAnchor="middle"
                    className="font-medium"
                  >
                    {sing.label}
                  </text>
                </g>
              );
            })}

          {/* Visualizing relationship between derivative coordinate, tangent slope, and function value */}
          {showDerivative && activeModule !== 'morph' && !isNaN(dfX0) && isFinite(dfX0) && (
            <g id="derivative-expansion-point-indicator" className="pointer-events-none">
              {/* Vertical connector line from f(x0) to f'(x0) */}
              {!isNaN(fX0) && isFinite(fX0) && (
                <line
                  x1={mapX(expansionCenter)}
                  y1={mapY(fX0)}
                  x2={mapX(expansionCenter)}
                  y2={mapY(dfX0)}
                  stroke="#10b981"
                  strokeWidth="1.5"
                  strokeDasharray="4, 4"
                  className="opacity-70"
                />
              )}
              {/* Dot on the derivative curve */}
              <circle
                cx={mapX(expansionCenter)}
                cy={mapY(dfX0)}
                r="6"
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth="2"
              />
              {/* Numeric indicator label beside the dot */}
              <g transform={`translate(${mapX(expansionCenter) + 8}, ${mapY(dfX0) - 8})`}>
                <rect
                  x="0"
                  y="-10"
                  width="102"
                  height="16"
                  rx="3"
                  fill="#059669"
                  className="opacity-95 shadow-sm"
                />
                <text
                  x="8"
                  y="1"
                  fill="#ffffff"
                  fontSize="8"
                  fontFamily="monospace"
                  className="font-bold cursor-help"
                >
                  斜率 f'(x₀) = {dfX0.toFixed(3)}
                </text>
              </g>
            </g>
          )}

          {/* Draggable Point Anchor: x0 Expansion Center (展开基准点) */}
          {!isNaN(fX0) && isFinite(fX0) && (
            <g
              id="draggable-expansion-center"
              transform={`translate(${mapX(expansionCenter)}, ${mapY(fX0)})`}
              className="cursor-ew-resize group"
              onMouseDown={handleMouseDown}
            >
              {/* Outer drag aura helper */}
              <circle
                r="18"
                fill="#4f46e5"
                fillOpacity={isDraggingCenter ? 0.35 : 0.12}
                className="transition-all duration-200 group-hover:scale-125"
              />
              {/* Stroke core anchor */}
              <circle
                r="6"
                fill="#4f46e5"
                stroke="#ffffff"
                strokeWidth="2.5"
                className="shadow-md shadow-slate-350"
              />
              <path
                d="M -3 0 L 3 0 M 0 -3 L 0 3"
                stroke="#ffffff"
                strokeWidth="1"
              />
              
              {/* Anchor numeric tag tooltip banner */}
              <g className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200">
                <rect
                  x="-35"
                  y="-26"
                  width="70"
                  height="16"
                  rx="4"
                  fill="#4f46e5"
                  className="shadow-md shadow-slate-200"
                />
                <text
                  y="-15"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="8"
                  fontFamily="monospace"
                  className="font-bold"
                >
                  X₀ = {expansionCenter.toFixed(2)}
                </text>
              </g>
            </g>
          )}
        </svg>

        {/* Drag Helper Tip Toast */}
        <div className="absolute bottom-10 left-4 bg-indigo-50 border border-indigo-100 backdrop-blur rounded-xl px-3 py-1.5 text-[10px] text-indigo-700 font-mono flex items-center gap-1.5 pointer-events-none select-none shadow-sm">
          <Target size={11} className="text-indigo-600 animate-pulse" />
          <span>拖拽紫色锚点，微调泰勒展开中心 <b>x₀</b></span>
        </div>
      </div>

      {/* Dynamic quantitative feedback footer with visual calibration */}
      <div className={`px-5 py-4 bg-slate-50 border-t border-slate-200 text-slate-500 text-xs font-mono grid grid-cols-2 ${showDerivative && activeModule !== 'morph' ? 'md:grid-cols-5' : 'md:grid-cols-4'} gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 text-center`}>
        <div>
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">目标点值 f(x₀)</span>
          <span className="text-slate-800 font-bold text-sm">
            {!isNaN(fX0) && isFinite(fX0) ? fX0.toFixed(4) : '无定义'}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">泰勒估计 P_N(x₀)</span>
          <span className="text-indigo-600 font-semibold text-sm">
            {!isNaN(fX0) && isFinite(fX0) ? evaluateTaylorPolynomial(preset, degree, expansionCenter, expansionCenter).toFixed(4) : '无定义'}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">微分局部误差 Δ=0.1</span>
          <span className={`${Math.abs(preset.evaluate(expansionCenter + 0.1) - evaluateTaylorPolynomial(preset, degree, expansionCenter, expansionCenter + 0.1)) < 0.05 ? 'text-emerald-600 font-bold' : 'text-rose-500 font-bold'} text-sm`}>
            {(() => {
              const dx = 0.1;
              const fVal = preset.evaluate(expansionCenter + dx);
              const tVal = evaluateTaylorPolynomial(preset, degree, expansionCenter, expansionCenter + dx);
              return Math.abs(fVal - tVal).toExponential(2);
            })()}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-0.5">收敛极限半径 R</span>
          <span className="text-indigo-600 font-bold text-sm">
            {isFinite(R) ? `±${R.toFixed(3)}` : '∞ (无限收敛)'}
          </span>
        </div>
        {showDerivative && activeModule !== 'morph' && (
          <div className="pt-2 md:pt-0 md:pl-4">
            <span className="text-[10px] text-emerald-600 font-bold uppercase block mb-0.5">一阶导数 f'(x₀) (斜率)</span>
            <span className="text-emerald-650 font-extrabold text-sm block">
              {!isNaN(dfX0) && isFinite(dfX0) ? dfX0.toFixed(4) : '无定义'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

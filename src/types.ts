/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type FunctionId = 'sin' | 'cos' | 'exp' | 'ln' | 'geom' | 'arctan';

export interface MathFunctionPreset {
  id: FunctionId;
  name: string; // e.g. "正弦函数"
  texSymbol: string; // e.g. "sin(x)"
  formula: string; // e.g. "f(x) = \\sin(x)"
  evaluate: (x: number) => number;
  // Get Taylor term coefficient at degree k, expanded around x0
  // P(x) = \sum_{k=0}^n c_k * (x - x_0)^k
  // where c_k = f^(k)(x_0) / k!
  getTaylorCoefficient: (k: number, x0: number) => number;
  getTaylorTermString: (k: number, x0: number) => string;
  // Singularities in the complex plane (real, imag) for convergence explorer
  singularities: { x: number; y: number; label: string }[];
  defaultX0: number;
  xRange: [number, number];
  yRange: [number, number];
  // Fourier components for Series Morph Studio
  // Returns [a_0, a_1, b_1, a_2, b_2, ...] representation or custom evaluator for k terms
  fourierEvaluate: (x: number, terms: number) => number;
  description: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  recommendedAction?: {
    type: 'set_function' | 'set_degree' | 'set_x0' | 'set_zoom' | 'switch_module';
    payload: any;
    label: string;
  };
}

export interface IntuitionNode {
  id: string;
  label: string; // e.g. "以直代曲"
  description: string; // e.g. "局部看曲线就是直线"
  unlocked: boolean;
  category: 'core' | 'error' | 'boundary' | 'frequency';
}

export type ActiveModule = 'builder' | 'linearization' | 'error_field' | 'morph' | 'convergence';

export interface AppState {
  activeModule: ActiveModule;
  selectedFunctionId: FunctionId;
  degree: number;
  expansionCenter: number;
  zoomLevel: number;
  errorFieldScale: number;
  showFourier: boolean;
  fourierTerms: number;
  singularityRadarSweep: boolean;
  radarAngle: number;
}

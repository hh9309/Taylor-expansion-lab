/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MathFunctionPreset, FunctionId } from '../types';

// Helper for factorial
export function factorial(n: number): number {
  if (n <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export const MATH_PRESETS: Record<FunctionId, MathFunctionPreset> = {
  sin: {
    id: 'sin',
    name: '正弦函数',
    texSymbol: 'sin(x)',
    formula: 'f(x) = \\sin(x)',
    evaluate: (x) => Math.sin(x),
    defaultX0: 0,
    xRange: [-6, 6],
    yRange: [-2, 2],
    singularities: [], // No singularities (converges everywhere)
    getTaylorCoefficient: (k, x0) => {
      // k-th derivative of sin(x) is sin(x + k*pi/2)
      const deriv = Math.sin(x0 + (k * Math.PI) / 2);
      return deriv / factorial(k);
    },
    getTaylorTermString: (k, x0) => {
      if (k === 0) {
        const val = Math.sin(x0);
        return val === 0 ? '' : val.toFixed(2);
      }
      const val = Math.sin(x0 + (k * Math.PI) / 2) / factorial(k);
      if (Math.abs(val) < 1e-5) return '';
      const coeffStr = val > 0 ? `+ ${val.toFixed(3)}` : `- ${Math.abs(val).toFixed(3)}`;
      const termStr = x0 === 0 ? `x^{${k}}` : `(x - ${x0.toFixed(1)})^{${k}}`;
      return `${coeffStr}${termStr}`;
    },
    fourierEvaluate: (x, terms) => {
      // For comparing periodic functions, we simulate a smooth wave sin(x)
      return Math.sin(x);
    },
    description: '一个典型的光滑周期函数。其泰勒级数在整个实数轴上均收敛（收敛半径 R = ∞），阶数越高，贴合范围越广。',
  },
  cos: {
    id: 'cos',
    name: '余弦函数',
    texSymbol: 'cos(x)',
    formula: 'f(x) = \\cos(x)',
    evaluate: (x) => Math.cos(x),
    defaultX0: 0,
    xRange: [-6, 6],
    yRange: [-2, 2],
    singularities: [],
    getTaylorCoefficient: (k, x0) => {
      const deriv = Math.cos(x0 + (k * Math.PI) / 2);
      return deriv / factorial(k);
    },
    getTaylorTermString: (k, x0) => {
      if (k === 0) {
        const val = Math.cos(x0);
        return val === 0 ? '' : val.toFixed(2);
      }
      const val = Math.cos(x0 + (k * Math.PI) / 2) / factorial(k);
      if (Math.abs(val) < 1e-5) return '';
      const coeffStr = val > 0 ? `+ ${val.toFixed(3)}` : `- ${Math.abs(val).toFixed(3)}`;
      const termStr = x0 === 0 ? `x^{${k}}` : `(x - ${x0.toFixed(1)})^{${k}}`;
      return `${coeffStr}${termStr}`;
    },
    fourierEvaluate: (x, terms) => {
      return Math.cos(x);
    },
    description: '与正弦函数类似，余弦函数也是全域光滑的，收敛半径为无限大。它在展开点附近具有完美的偶对称局部特性。',
  },
  exp: {
    id: 'exp',
    name: '指数函数',
    texSymbol: 'e^x',
    formula: 'f(x) = e^x',
    evaluate: (x) => Math.exp(x),
    defaultX0: 0,
    xRange: [-4, 4],
    yRange: [-1, 10],
    singularities: [],
    getTaylorCoefficient: (k, x0) => {
      return Math.exp(x0) / factorial(k);
    },
    getTaylorTermString: (k, x0) => {
      const val = Math.exp(x0) / factorial(k);
      const coeffStr = k === 0 ? val.toFixed(2) : `+ ${val.toFixed(3)}`;
      const termStr = k === 0 ? '' : x0 === 0 ? `x^{${k}}` : `(x - ${x0.toFixed(1)})^{${k}}`;
      return `${coeffStr}${termStr}`;
    },
    fourierEvaluate: (x, terms) => {
      // exp is non-periodic, so for fourier comparison we wrap it inside [-PI, PI] periodically
      const wrappedX = ((x + Math.PI) % (2 * Math.PI)) - Math.PI;
      // Evaluate actual Fourier series of exp(x) on [-PI, PI]
      // a_0 = sinh(pi)/pi
      // a_n = 2*sinh(pi)/pi * (-1)^n / (1+n^2)
      // b_n = 2*sinh(pi)/pi * (-1)^(n+1) * n / (1+n^2)
      const sinhPi = Math.sinh(Math.PI);
      const factor = sinhPi / Math.PI;
      let sum = factor;
      for (let n = 1; n <= terms; n++) {
        const sign = n % 2 === 0 ? 1 : -1;
        const an = (2 * factor * sign) / (1 + n * n);
        const bn = (2 * factor * -sign * n) / (1 + n * n);
        sum += an * Math.cos(n * wrappedX) + bn * Math.sin(n * wrappedX);
      }
      return sum;
    },
    description: '增长极速的非线性代表。每一阶导数都相等（f^(k) = e^x），其泰勒项构成了一个完美递推序列，全域收敛。',
  },
  ln: {
    id: 'ln',
    name: '对数函数 (1+x)',
    texSymbol: 'ln(1+x)',
    formula: 'f(x) = \\ln(1+x)',
    evaluate: (x) => (x > -1 ? Math.log(1 + x) : NaN),
    defaultX0: 0,
    xRange: [-0.99, 3],
    yRange: [-3, 2],
    singularities: [
      { x: -1, y: 0, label: '奇点 x = -1 (无定义)' }
    ],
    getTaylorCoefficient: (k, x0) => {
      if (k === 0) {
        return Math.log(1 + x0);
      }
      // f^(k)(x0) = (-1)^(k-1) * (k-1)! * (1+x0)^(-k)
      // c_k = (-1)^(k-1) / (k * (1+x0)^k)
      const sign = k % 2 === 1 ? 1 : -1;
      return sign / (k * Math.pow(1 + x0, k));
    },
    getTaylorTermString: (k, x0) => {
      if (k === 0) {
        const val = Math.log(1 + x0);
        return isNaN(val) ? '' : val.toFixed(2);
      }
      const val = (k % 2 === 1 ? 1 : -1) / (k * Math.pow(1 + x0, k));
      const signStr = val > 0 ? '+ ' : '- ';
      const absValStr = Math.abs(val).toFixed(3);
      const termStr = x0 === 0 ? `x^{${k}}` : `(x - ${x0.toFixed(1)})^{${k}}`;
      return `${signStr}${absValStr}${termStr}`;
    },
    fourierEvaluate: (x, terms) => {
      // Mirror log mapped to periodic
      const wrappedX = ((x + Math.PI) % (2 * Math.PI)) - Math.PI;
      const val = wrappedX > -0.99 ? Math.log(1 + Math.min(wrappedX, 3)) : -2;
      return val;
    },
    description: '在 x = -1 处有一个真实的数学奇点（ln(0) 无定义）。这导致了其泰勒级数的收敛半径被死死限制在 R = 1 加上展开点到奇点的距离。在零点展开时，收敛域为 (-1, 1]。',
  },
  geom: {
    id: 'geom',
    name: '几何级数原函数',
    texSymbol: '1/(1-x)',
    formula: 'f(x) = \\frac{1}{1-x}',
    evaluate: (x) => (Math.abs(x - 1) < 1e-9 ? NaN : 1 / (1 - x)),
    defaultX0: 0,
    xRange: [-2.5, 2.5],
    yRange: [-5, 8],
    singularities: [
      { x: 1, y: 0, label: '奇点 x = 1 (两极爆炸)' }
    ],
    getTaylorCoefficient: (k, x0) => {
      // f^(k)(x0) = k! / (1-x0)^(k+1)
      // c_k = 1 / (1-x0)^(k+1)
      return 1 / Math.pow(1 - x0, k + 1);
    },
    getTaylorTermString: (k, x0) => {
      const val = 1 / Math.pow(1 - x0, k + 1);
      const signStr = val > 0 ? '+ ' : '- ';
      const absValStr = Math.abs(val).toFixed(2);
      const termStr = k === 0 ? '' : x0 === 0 ? `x^{${k}}` : `(x - ${x0.toFixed(1)})^{${k}}`;
      return k === 0 ? absValStr : `${signStr}${absValStr}${termStr}`;
    },
    fourierEvaluate: (x, terms) => {
      const wrappedX = ((x + Math.PI) % (2 * Math.PI)) - Math.PI;
      return Math.abs(wrappedX - 1) < 0.1 ? 0 : 1 / (1 - Math.min(wrappedX, 0.9));
    },
    description: '经典的代数奇点。在 x = 1 处有一根无穷大渐近线（极点）。在 x0 = 0 展开时，收敛半径 R = 1。一旦超出收敛域 (-1, 1)，多项式就会彻底向无穷方向狂奔崩溃。',
  },
  arctan: {
    id: 'arctan',
    name: '反正切函数',
    texSymbol: 'arctan(x)',
    formula: 'f(x) = \\arctan(x)',
    evaluate: (x) => Math.atan(x),
    defaultX0: 0,
    xRange: [-4, 4],
    yRange: [-2, 2],
    singularities: [
      { x: 0, y: 1, label: '虚数奇点 z = i' },
      { x: 0, y: -1, label: '虚数奇点 z = -i' }
    ],
    getTaylorCoefficient: (k, x0) => {
      // Expanded around x0 = 0 only for simplicity and ideal textbook representation
      if (x0 !== 0) {
        // If x0 != 0, we can use numerical evaluation for stability in other views
        return getNumericalTaylorCoeff(Math.atan, k, x0);
      }
      if (k % 2 === 0) return 0;
      const sign = ((k - 1) / 2) % 2 === 0 ? 1 : -1;
      return sign / k;
    },
    getTaylorTermString: (k, x0) => {
      if (x0 !== 0) {
        const coeff = getNumericalTaylorCoeff(Math.atan, k, x0);
        if (Math.abs(coeff) < 1e-4) return '';
        const sign = coeff > 0 ? '+ ' : '- ';
        return `${sign}${Math.abs(coeff).toFixed(3)}(x - ${x0.toFixed(1)})^{${k}}`;
      }
      if (k % 2 === 0) return '';
      const sign = ((k - 1) / 2) % 2 === 0 ? '+ ' : '- ';
      const index = k;
      if (index === 1) return 'x';
      return `${sign}\\frac{x^{${index}}}{${index}}`;
    },
    fourierEvaluate: (x, terms) => {
      return Math.atan(x);
    },
    description: '最神秘、最奇妙的例子！反正切函数在整个实数轴上都无比光滑、没有任何拐点或间断。然而它在零点展开的泰勒多项式却在 x = ±1 处崩溃分叉！这是因为复平面中隐形的虚数奇点 z = ±i (在分母 1+z²=0 处) 限制了其实数的收敛半径。',
  },
};

// Numerical central differences helper as standard fallback
function getNumericalTaylorCoeff(f: (x: number) => number, k: number, x0: number): number {
  if (k === 0) return f(x0);
  // High-precision finite differences
  const h = 0.05;
  if (k === 1) return (f(x0 + h) - f(x0 - h)) / (2 * h);
  if (k === 2) return (f(x0 + h) - 2 * f(x0) + f(x0 - h)) / (h * h);
  if (k === 3) return (f(x0 + 2 * h) - 2 * f(x0 + h) + 2 * f(x0 - h) - f(x0 - 2 * h)) / (2 * h * h * h);
  if (k === 4) return (f(x0 + 2 * h) - 4 * f(x0 + h) + 6 * f(x0) - 4 * f(x0 - h) + f(x0 - 2 * h)) / (h * h * h * h);
  
  // High degrees can degrade numerically, we fall back to pre-calculated Taylor formulas 
  // around zero if x0 is very small or approximate with small delta for larger x0
  let sum = 0;
  // Apply generalized finite difference coefficients
  const numPoints = k + 1;
  const halfPoints = Math.floor(k / 2);
  const step = 0.04;
  for (let i = 0; i <= k; i++) {
    const termX = x0 + (i - k / 2) * step;
    // binomial combinations for derivatives
    const combination = binomialCoeff(k, i);
    const sign = (k - i) % 2 === 0 ? 1 : -1;
    sum += sign * combination * f(termX);
  }
  return sum / (Math.pow(step, k) * factorial(k));
}

function binomialCoeff(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) {
    r = (r * (n - i + 1)) / i;
  }
  return r;
}

// Compute Taylor polynomial sum at x:
// P_n(x) = \sum_{k=0}^n c_k * (x - x0)^k
export function evaluateTaylorPolynomial(
  preset: MathFunctionPreset,
  n: number,
  x0: number,
  x: number
): number {
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    const ck = preset.getTaylorCoefficient(k, x0);
    sum += ck * Math.pow(x - x0, k);
  }
  return sum;
}

// Generate coordinate points for plotting curves
export interface Point {
  x: number;
  y: number;
}

export function generateCurvePoints(
  evaluate: (x: number) => number,
  xRange: [number, number],
  numPoints: number = 200
): Point[] {
  const points: Point[] = [];
  const [minX, maxX] = xRange;
  const step = (maxX - minX) / (numPoints - 1);
  for (let i = 0; i < numPoints; i++) {
    const x = minX + i * step;
    const y = evaluate(x);
    if (!isNaN(y) && isFinite(y)) {
      points.push({ x, y });
    }
  }
  return points;
}

export function generateTaylorCurvePoints(
  preset: MathFunctionPreset,
  n: number,
  x0: number,
  xRange: [number, number],
  numPoints: number = 200
): Point[] {
  const points: Point[] = [];
  const [minX, maxX] = xRange;
  const step = (maxX - minX) / (numPoints - 1);
  for (let i = 0; i < numPoints; i++) {
    const x = minX + i * step;
    const y = evaluateTaylorPolynomial(preset, n, x0, x);
    if (!isNaN(y) && isFinite(y)) {
      points.push({ x, y });
    }
  }
  return points;
}

// Waveforms for comparing with Fourier
export type WaveformId = 'square' | 'triangle' | 'sawtooth';

export interface WaveformData {
  id: WaveformId;
  name: string;
  evaluate: (x: number) => number;
  fourierEvaluate: (x: number, terms: number) => number;
  getTaylorEvaluate: (x: number, n: number, x0: number) => number;
  description: string;
}

export const WAVEFORM_PRESETS: Record<WaveformId, WaveformData> = {
  square: {
    id: 'square',
    name: '对称方波 (Discontinuous)',
    evaluate: (x) => {
      // Period 2*PI, values +1 and -1
      const normalized = ((x + Math.PI) % (2 * Math.PI)) - Math.PI;
      return normalized >= 0 ? 1 : -1;
    },
    fourierEvaluate: (x, terms) => {
      // SF_N(x) = (4/pi) * \sum_{k=1,3,5,...}^{2*terms-1} sin(k*x)/k
      let sum = 0;
      for (let i = 0; i < terms; i++) {
        const k = 2 * i + 1;
        sum += Math.sin(k * x) / k;
      }
      return (4 / Math.PI) * sum;
    },
    getTaylorEvaluate: (x, n, x0) => {
      // Discontinuous: derivatives are 0 everywhere except singularities, Taylor polynomial around x0 is constant!
      // This is a superb lesson!
      const centerVal = x0 >= 0 ? 1 : -1;
      return centerVal;
    },
    description: '方波在不连续点不可导，在光滑点导数恒为 0。泰勒多项式在任何局部点展开均退化为一条水平直线，对突变的边缘束手无策；相反，傅里叶级数由正弦基底叠加，可完美拟合全局跳跃（但有经典的吉布斯震荡波纹）。',
  },
  triangle: {
    id: 'triangle',
    name: '对称三角波 (C0 Continuous)',
    evaluate: (x) => {
      // Period 2*PI, values range [-1, 1]
      const normalized = ((x + Math.PI) % (2 * Math.PI)) - Math.PI;
      // Absolute value mapped
      return 1 - (2 * Math.abs(normalized)) / Math.PI;
    },
    fourierEvaluate: (x, terms) => {
      // SF_N(x) = (8/pi^2) * \sum_{i=0}^{terms} (-1)^i * cos((2i+1)x) / (2i+1)^2
      let sum = 0;
      for (let i = 0; i < terms; i++) {
        const k = 2 * i + 1;
        const sign = i % 2 === 0 ? 1 : -1;
        sum += (sign * Math.cos(k * x)) / (k * k);
      }
      return (8 / (Math.PI * Math.PI)) * sum;
    },
    getTaylorEvaluate: (x, n, x0) => {
      // Standard linear Taylor near expansion center. Since first derivative is constant (-2/pi or 2/pi)
      // and high order derivatives are 0, Taylor polynomial of degree >= 1 is exactly a straight line.
      // It cannot 'bend' around corners!
      const normalizedX0 = ((x0 + Math.PI) % (2 * Math.PI)) - Math.PI;
      const val0 = 1 - (2 * Math.abs(normalizedX0)) / Math.PI;
      const slope = normalizedX0 >= 0 ? -2 / Math.PI : 2 / Math.PI;
      
      if (n === 0) return val0;
      return val0 + slope * (x - x0);
    },
    description: '三角波连续但“拐角处”不可导。泰勒级数（无论阶数多高）一旦越过最近的那个拐角点，就立刻背道而驰直线上天，根本无法拐弯。而傅里叶级数利用全局弦波在边缘完美过渡，完美揭示了多谐正弦合成宏观折线的奥秘。',
  },
  sawtooth: {
    id: 'sawtooth',
    name: '锯齿波 (Asymmetric)',
    evaluate: (x) => {
      // Period 2*PI, values range [-1, 1], goes from -1 to 1 linearly in [-PI, PI]
      const normalized = ((x + Math.PI) % (2 * Math.PI)) - Math.PI;
      return normalized / Math.PI;
    },
    fourierEvaluate: (x, terms) => {
      // SF_N(x) = (2/pi) * \sum_{k=1}^N (-1)^{k+1} * sin(k*x)/k
      let sum = 0;
      for (let k = 1; k <= terms; k++) {
        const sign = k % 2 === 1 ? 1 : -1;
        sum += (sign * Math.sin(k * x)) / k;
      }
      return (2 / Math.PI) * sum;
    },
    getTaylorEvaluate: (x, n, x0) => {
      // Linear slope of 1/pi globally except at boundary jumps where it is discontinuous
      const normalizedX0 = ((x0 + Math.PI) % (2 * Math.PI)) - Math.PI;
      const val0 = normalizedX0 / Math.PI;
      const slope = 1 / Math.PI;
      if (n === 0) return val0;
      return val0 + slope * (x - x0);
    },
    description: '锯齿波具有非对称倾斜结构与单侧瞬时下落。傅里叶级数可以很好地跟踪它的梯度以及高频毛刺，而泰勒近似只能抓住当前线性段的斜率，面临跳跃点时完全失去连接。',
  },
};

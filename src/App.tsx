/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Sparkles,
  Zap,
  ZoomIn,
  Flame,
  Binary,
  Compass,
  LineChart,
  HelpCircle,
  TrendingUp,
  Activity,
  Layers,
  BookOpen,
  X
} from 'lucide-react';
import { MathPlotter } from './components/MathPlotter';
import { CopilotPanel } from './components/CopilotPanel';
import { IntuitionMap } from './components/IntuitionMap';
import { MATH_PRESETS, WAVEFORM_PRESETS } from './utils/mathEngine';
import { ActiveModule, FunctionId, IntuitionNode, ChatMessage } from './types';

export default function App() {
  // App visual states
  const [activeModule, setActiveModule] = useState<ActiveModule>('builder');
  const [selectedFunctionId, setSelectedFunctionId] = useState<FunctionId>('sin');
  const [degree, setDegree] = useState<number>(3);
  const [expansionCenter, setExpansionCenter] = useState<number>(0.0);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showFourier, setShowFourier] = useState<boolean>(false);
  const [fourierTerms, setFourierTerms] = useState<number>(4);
  const [selectedWaveformId, setSelectedWaveformId] = useState<'square' | 'triangle' | 'sawtooth'>('square');

  // Convergence boundary explorer radar simulation states
  const [radarSweeping, setRadarSweeping] = useState(false);

  // Guide Slices states
  const [showKnowledgeGuide, setShowKnowledgeGuide] = useState<boolean>(false);
  const [showLabGuide, setShowLabGuide] = useState<boolean>(false);

  // Initial Dialogue states
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '你好！我是 Taylor Vision AI 领航员。这里的每一个实验模块都展现了微积分中极漂亮的哲学底蕴：我们如何利用一个极度局部的点（微分信息），层层推演，修正缺陷，从而复刻出整个非线性的世界。你可以随时通过底栏展开中心或阶数，或询问我有关“以直代曲”、“隐形奇点”等数学奥秘。',
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // Concept Intuition nodes
  const [intuitionNodes, setIntuitionNodes] = useState<IntuitionNode[]>([
    {
      id: 'local',
      label: '以直代曲 (Local Linearization)',
      description: '当你无限逼近非线性函数微观局部，它看上去与切线终究没有分别。这是微分大厦的最核心基石，也是一阶泰勒近似。',
      category: 'core',
      unlocked: true, // Unlocked automatically as it is the starting lab
    },
    {
      id: 'residue',
      label: '误差修正能量场 (Taylor Residue)',
      description: '高阶多项式每一项是其前阶无法补偿的修正项，增加多项式就是高频能量将余数误差不断“碾平”和往外驱逐的外推过程。',
      category: 'error',
      unlocked: false,
    },
    {
      id: 'boundary',
      label: '复平面幽灵奇点 (Complex singularities)',
      description: '一个在实数轴上无比平滑没有奇点的反正切函数，其级数收敛却死守 [-1, 1]，秘密由于复数空间虚数轴 z=±i 的破裂。',
      category: 'boundary',
      unlocked: false,
    },
    {
      id: 'frequency',
      label: '局部导数外推 vs 全局正弦基 (Taylor vs Fourier)',
      description: '泰勒通过定点的高阶导数从局部极限往外撑开；傅里叶利用全局正弦基在频域合谐。两者是局部和全局解法的完美对称。',
      category: 'frequency',
      unlocked: false,
    },
  ]);

  // Unlock standard nod in intuition chart
  const handleUnlockNode = (nodeId: string) => {
    setIntuitionNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, unlocked: true } : n))
    );
  };

  // When changing modules, auto unlock related learning nodes to support immediate interaction feedback
  useEffect(() => {
    if (activeModule === 'linearization') {
      handleUnlockNode('local');
    } else if (activeModule === 'error_field') {
      handleUnlockNode('residue');
    } else if (activeModule === 'convergence') {
      handleUnlockNode('boundary');
      setRadarSweeping(true);
    } else if (activeModule === 'morph') {
      handleUnlockNode('frequency');
    }
  }, [activeModule]);



  // Multi-modal Action Trigger (Sync Directive-Render)
  const handleApplyAction = (action: { type: string; payload: any; label: string }) => {
    if (action.type === 'set_function') {
      setSelectedFunctionId(action.payload as FunctionId);
    } else if (action.type === 'set_degree') {
      const deg = parseInt(action.payload, 10);
      if (!isNaN(deg)) setDegree(Math.max(0, Math.min(12, deg)));
    } else if (action.type === 'set_x0') {
      const x0 = parseFloat(action.payload);
      if (!isNaN(x0)) setExpansionCenter(x0);
    } else if (action.type === 'set_zoom') {
      const zm = parseFloat(action.payload);
      if (!isNaN(zm)) setZoomLevel(Math.max(1, Math.min(500, zm)));
    } else if (action.type === 'switch_module') {
      setActiveModule(action.payload as ActiveModule);
    }
  };

  const currentPreset = MATH_PRESETS[selectedFunctionId];

  // Auto reset expansion center when switching functions to prevent out of bounds
  const handleFunctionIdChange = (id: FunctionId) => {
    setSelectedFunctionId(id);
    setExpansionCenter(MATH_PRESETS[id].defaultX0);
    // Auto reset zoom is elegant unless in linear lab
    if (activeModule !== 'linearization') {
      setZoomLevel(1);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-none antialiased">
      {/* Dynamic Header */}
      <header id="app-main-header" className="px-8 py-4 bg-white border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-sm select-none">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-lg italic">T</div>
              <h1 className="font-display font-semibold uppercase tracking-tight text-slate-800 text-xl leading-none">
                Taylor Vision
              </h1>
            </div>
            
            <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-2.5 py-0.5 font-bold leading-none">
              v2.4.0 • 局部逼近思想 AI 可靠实验室
            </span>

            {/* Slices Group: 精炼设计 */}
            <div className="flex items-center gap-1.5 sm:ml-2">
              <button
                onClick={() => { setShowKnowledgeGuide(true); setShowLabGuide(false); }}
                className={`px-3 py-1 bg-white border rounded-full text-[10px] font-bold tracking-wider uppercase transition-all duration-200 cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 ${
                  showKnowledgeGuide
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50 shadow-indigo-100'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-bold'
                }`}
              >
                <BookOpen size={11} className="text-indigo-600" />
                知识导引
              </button>
              <button
                onClick={() => { setShowLabGuide(true); setShowKnowledgeGuide(false); }}
                className={`px-3 py-1 bg-white border rounded-full text-[10px] font-bold tracking-wider uppercase transition-all duration-200 cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95 ${
                  showLabGuide
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50 shadow-indigo-100'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-bold'
                }`}
              >
                <Compass size={11} className="text-indigo-600" />
                实验指南
              </button>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            用微小的局部极细信息（高阶微分），纠偏修正，重构整个非线性的全域世界。
          </p>
        </div>

        {/* Dashboard quick statistics cards */}
        <div className="flex items-center gap-6 font-mono text-[10px] text-slate-400 bg-slate-100 p-2.5 rounded-xl border border-slate-200">
          <div className="text-center px-2">
            <span className="block text-[8px] text-slate-400 font-semibold uppercase tracking-wider">系统级阶 limit</span>
            <span className="font-semibold text-slate-800 text-xs">12-ORDER MAX</span>
          </div>
          <div className="text-center px-2 border-l border-slate-200">
            <span className="block text-[8px] text-slate-400 font-semibold uppercase tracking-wider">极小局部精度</span>
            <span className="font-semibold text-indigo-600 text-xs">99.999% FITTED</span>
          </div>
          <div className="text-center px-2 border-l border-slate-200">
            <span className="block text-[8px] text-slate-400 font-semibold uppercase tracking-wider">AI 中枢决策</span>
            <span className="font-semibold text-cyan-600 text-xs">ACTIVE CONCURRENT</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Left Side: Dynamic Parameters Controllers & AI Chat Panel */}
        <section className="lg:col-span-4 flex flex-col gap-6" id="dashboard-left-sidebar">
          
          {/* Universal Math parameters setup controller container */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sliders className="text-indigo-600" size={15} />
              <h3 id="panel-control-title" className="font-display font-bold text-slate-700 text-xs tracking-wider uppercase">
                参数拟合调节器
              </h3>
            </div>

            {/* Step 1: Function selector */}
            <div className="flex flex-col gap-2">
              <label className="text-[10px] uppercase font-mono text-slate-500 font-bold flex items-center justify-between">
                <span>1. 选择解析模型 f(x)</span>
                <span className="text-slate-400 font-normal">Tex: {currentPreset.texSymbol}</span>
              </label>
              <select
                id="function-preset-selector"
                value={selectedFunctionId}
                onChange={(e) => handleFunctionIdChange(e.target.value as FunctionId)}
                className="w-full text-xs font-sans border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-indigo-500 bg-slate-50/50 text-slate-800 cursor-pointer font-medium"
              >
                {Object.values(MATH_PRESETS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.formula})
                  </option>
                ))}
              </select>
            </div>

            {/* Step 2: Slider level adjustment (for N degree) */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-[10px] uppercase font-mono text-slate-500 font-bold">
                <span>2. 泰勒多项式最高阶数 (N)</span>
                <span className="bg-indigo-600 text-white font-bold px-2.5 py-0.5 rounded-lg text-[9px] font-mono shadow-sm shadow-indigo-100">
                  {degree}阶
                </span>
              </div>
              <input
                id="degree-slider-input"
                type="range"
                min="0"
                max="12"
                value={degree}
                onChange={(e) => setDegree(parseInt(e.target.value, 10))}
                className="w-full accent-indigo-600 h-1.5 bg-slate-100 rounded-lg cursor-ew-resize py-1"
              />
              <span className="text-[10px] text-slate-400 font-sans mt-0.5 block leading-normal leading-relaxed">
                阶数增加时，高阶项作为 “修正项” 不断修剪、微调原有多项式的走向，挤压并收缩误差区。
              </span>
            </div>

            {/* Step 3: Slider zoom level (differential magnification) - Show on linearization lab specifically or generally */}
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
              <div className="flex justify-between items-center text-[10px] uppercase font-mono text-slate-500 font-bold">
                <span>3. 局部微观放大量 (Zoom)</span>
                <span className="bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded text-[9px] font-mono">
                  {zoomLevel}倍
                </span>
              </div>
              <input
                id="zoom-slider-input"
                type="range"
                min="1"
                max={activeModule === 'linearization' ? '500' : '50'}
                value={zoomLevel}
                onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
                className="w-full accent-indigo-600 h-1.5 bg-slate-100 rounded-lg cursor-ew-resize py-1"
              />
              <span className="text-[10px] text-slate-400 font-sans mt-0.5 block leading-normal">
                {activeModule === 'linearization' 
                  ? '无限放大。当你放大至500倍，观察非线性函数是否终将退化为直线？体验微分学底蕴“以直代曲”。'
                  : '放大局部，观察极微细节。'
                }
              </span>
            </div>
          </div>

          {/* AI Advisor Dialogue panel */}
          <CopilotPanel
            messages={messages}
            setMessages={setMessages}
            activeModule={activeModule}
            selectedFunctionId={selectedFunctionId}
            degree={degree}
            expansionCenter={expansionCenter}
            zoomLevel={zoomLevel}
            fourierTerms={fourierTerms}
            onApplyAction={handleApplyAction}
            unlockNode={handleUnlockNode}
          />
        </section>

        {/* Right Side: Modules Switcher Tabs & Math Graph Canvas */}
        <section className="lg:col-span-8 flex flex-col gap-6" id="dashboard-right-contents">
          
          {/* Main Module Tabs selector card */}
          <div id="module-tabs-switcher" className="grid grid-cols-2 md:grid-cols-5 gap-2.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200">
            {[
              { id: 'builder', label: '动态构建器', icon: Sliders, detail: '一阶一修剪' },
              { id: 'linearization', label: '线性实验室', icon: ZoomIn, detail: '以直代曲' },
              { id: 'error_field', label: '误差场引擎', icon: Activity, detail: '量化级数余项' },
              { id: 'morph', label: '蜕变演化坊', icon: Layers, detail: 'Taylor vs Fourier' },
              { id: 'convergence', label: '收敛探索边界', icon: Flame, detail: '虚数奇点 Capture' },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.id}
                  id={`module-tab-${mod.id}`}
                  onClick={() => setActiveModule(mod.id as ActiveModule)}
                  className={`px-3 py-2.5 rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all text-center border cursor-pointer ${
                    activeModule === mod.id
                      ? 'bg-white text-indigo-600 border-slate-200 shadow-sm font-semibold'
                      : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800'
                  }`}
                >
                  <Icon size={14} className={activeModule === mod.id ? 'text-indigo-600 animate-pulse' : 'text-slate-400'} />
                  <div className="flex flex-col">
                    <span className="text-[11px] font-sans font-bold tracking-wider block">{mod.label}</span>
                    <span className="text-[9px] font-mono text-slate-400 hidden md:block mt-0.5">{mod.detail}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Module specific description introduction bar */}
          <div className="bg-indigo-50 border border-indigo-100/65 rounded-2xl px-5 py-4 text-slate-700 text-xs flex items-start gap-3 shadow-md shadow-indigo-50/50">
            <span className="bg-indigo-100 text-indigo-800 font-mono font-bold text-[9px] uppercase px-2 py-1 rounded-lg leading-none mt-0.5 whitespace-nowrap">
              本模块主攻
            </span>
            <p className="leading-relaxed text-slate-600 font-sans">
              <strong>
                {activeModule === 'builder' && '1. 动态构建器（Taylor Builder）：增加阶数 N 时，新加的多项式由于包含更高阶微分修剪因子，将产生新折线，将边缘原有的红褐色误差重合区向外推进逼退。'}
                {activeModule === 'linearization' && '2. 局部线性化实验室：聚焦以直代曲。点击或拖拽底栏放大到50倍甚至500倍。你会惊讶地发现，任何弯曲的非线性函数，只要足够局部看去，最后都退化为了一条直线切线。'}
                {activeModule === 'error_field' && '3. 误差余项能量场：将泰勒的高阶积分余项量化为图形上色彩层。在阶数较低时，离开中心越远空间误差能越深。随着阶数累加，深色的高误差区会像云雾散去一样向左右两极急剧收缩。'}
                {activeModule === 'morph' && '4. 级数蜕变演化坊：同屏深度审视 Taylor (利用定点的全阶精细导数微观外推) 与 Fourier (累积全局正弦周期基分频弦合)。了解光滑性断裂与不连续性的不同极值哲学。'}
                {activeModule === 'convergence' && '5. 收敛域极限探测器：神奇的地方在于，为什么反正切函数，其级数在 x=±1 外面发散？点击奇点捕获雷达，透视看不见的复变数隐形极点对半径的限流监控。'}
              </strong>
            </p>
          </div>

          {/* High-Performance Math Visualizer Component */}
          <MathPlotter
            activeModule={activeModule}
            preset={currentPreset}
            degree={degree}
            expansionCenter={expansionCenter}
            setExpansionCenter={setExpansionCenter}
            zoomLevel={zoomLevel}
            showFourier={showFourier}
            fourierTerms={fourierTerms}
            selectedWaveformId={selectedWaveformId}
            setSelectedWaveformId={setSelectedWaveformId}
            radarSweeping={radarSweeping}
          />

          {/* Side functional controllers for dedicated views */}
          {activeModule === 'morph' && (
            <div id="morph-fourier-terms-controller" className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-sm">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase text-indigo-600 font-bold tracking-wider">傅里叶合成谐波 N 阶</span>
                <p className="text-xs text-slate-500 font-sans font-medium">傅里叶级数使用周期性三角谐波叠加得到整段拟合。项数 N 代表谐波分频总数。</p>
              </div>
              <div className="flex items-center gap-4 w-full md:w-auto">
                <input
                  id="fourier-terms-slider"
                  type="range"
                  min="1"
                  max="40"
                  value={fourierTerms}
                  onChange={(e) => setFourierTerms(parseInt(e.target.value, 10))}
                  className="w-full md:w-48 accent-indigo-600 cursor-pointer"
                />
                <span className="bg-indigo-50 text-indigo-700 font-mono font-bold px-2.5 py-1 rounded-lg text-xs whitespace-nowrap">
                  {fourierTerms} 个弦波基
                </span>
              </div>
            </div>
          )}

          {/* Dynamic real-time detailed text explanation for current selected preset */}
          <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-sm">
            <h4 id="math-philosophy-subtitle" className="font-sans font-bold text-slate-800 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Compass size={13} className="text-indigo-600 animate-spin" style={{ animationDuration: '6s' }} />
              <span>当前函数之数学与哲学深意</span>
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed font-sans font-medium">
              {currentPreset.description}
            </p>
          </div>

          {/* Historical Evolution Intuition pillars Chart */}
          <IntuitionMap nodes={intuitionNodes} />

        </section>

      </main>

      {/* Aesthetic Footer */}
      <footer className="mt-auto px-6 py-4 bg-white border-t border-slate-200 text-center font-mono text-[10px] text-slate-400">
        <p>© 2026 Taylor Vision. Inspired by the supreme local convergence of Calculus.</p>
      </footer>

      {/* 知识导引 Modal - 精炼设计 */}
      {showKnowledgeGuide && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col animate-fade-in">
            {/* Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-indigo-650 to-indigo-600 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <BookOpen size={16} className="text-amber-300 animate-pulse" />
                <h3 className="font-sans font-bold text-sm tracking-tight">
                  泰勒级数（Taylor Series）• 核心概念深度导引
                </h3>
              </div>
              <button 
                onClick={() => setShowKnowledgeGuide(false)}
                className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-5 max-h-[65vh] text-slate-700 leading-relaxed text-xs font-semibold">
              <p className="border-b border-slate-100 pb-3 text-slate-500 font-normal">
                泰勒展开是高等数学乃至物理、天文、计算机科学中最深刻的代数思想之一。它不仅是一个近似计算工具，更代表了一种极具深意的哲学观。通过在此处的无限加深学习，我们可以完整体悟以下思想：
              </p>

              <section className="space-y-1.5 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <h4 className="font-sans font-bold text-slate-900 text-[13px] flex items-center gap-1.5 text-indigo-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 font-semibold"></span>
                  1. 泰勒级数的核心宇宙观 (Core Philosophy of Taylor Series)
                </h4>
                <p className="pl-3 text-slate-650 font-normal">
                  世间万物的全域复杂运动，在其微分意义下都是由每一个瞬时的微纳力量拼贴而成的。泰勒多项式正是利用函数在某一个坐标点 {"x₀"} 处的全部阶数导数（函数值、斜率、弯曲度、变曲率等），以此处的数据残像外推出整个非线性函数的世界。这展示了一种极致的信息宿命论：<strong>局部的信息里，早已映射并暗含了全局的命运。</strong> 
                </p>
                <p className="pl-3 text-slate-500 text-[11px] font-normal italic">
                  例如，在物理世界中，若我们知道了某颗星体在初始一瞬间的位置、瞬时速度、加速度、加加速度（Jerk），理论上我们便能推算出在引力场约束下其未来很长一段距离的运动轨迹。级数以精确的幂次累加折射了运动的高维惯性。
                </p>
              </section>

              <section className="space-y-1.5 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <h4 className="font-sans font-bold text-slate-900 text-[13px] flex items-center gap-1.5 text-indigo-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 font-semibold"></span>
                  2. 一阶逼近：以直代曲的极限美学 (Local Linearization and Tangent Approximation)
                </h4>
                <p className="pl-3 text-slate-650 font-normal">
                  一阶泰勒展开 <code className="bg-indigo-50/80 px-1.5 py-0.5 rounded text-indigo-700 font-mono">{"P₁(x) = f(x₀) + f'(x₀)(x - x₀)"}</code> 也是几何上的局部切线方程。这告诉我们，在无限微小的极限尺度下，光滑的几何割裂和颤动的曲率起伏都将完美退化为平滑坦荡的切线段。这是微积分大厦的第一块基石。
                </p>
                <p className="pl-3 text-slate-500 text-[11px] font-normal">
                  微分几何所提倡的线性近似（Linear Approximation），旨在使非线性系统在微小控制扰动中简化。无论是登月路线的雷达微调，还是复杂经济学边际效应模型的速算，皆由这块基石奠定基础。在这个实验室的“局部线性化”模块中，你将会直接目睹放大 500 倍后，即使再复杂的指数正弦波动也将变为完美直线的奇幻视觉。
                </p>
              </section>

              <section className="space-y-1.5 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <h4 className="font-sans font-bold text-slate-900 text-[13px] flex items-center gap-1.5 text-indigo-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 font-semibold"></span>
                  3. 高阶逼近：曲率修整与残差能量外推 (Curvature Correction and Residual Polynomial Expansion)
                </h4>
                <p className="pl-3 text-slate-650 font-normal">
                  为了克服单一直线在外推时的迅速失真，我们需要引入高次项。级数引入的每一阶次多项式项 <code className="bg-indigo-50/80 px-1.5 py-0.5 rounded text-indigo-700 font-mono">{"[f⁽ⁿ⁾(x₀) / n!] * (x - x₀)ⁿ"}</code>，都是在对过去所有阶数所累积的误差残差，在其切点处提供一份高精度的曲率折返微调。这让级数像潮水般的防护能量场一样，不断消阻误差。
                </p>
                <p className="pl-3 text-slate-500 text-[11px] font-normal">
                  阶数愈高，拟合多项式的阶弯矩愈能完美地与原曲线在更大的辐射范围内维持一致。在计算超越函数（如三角函数、双曲函数）的数值芯片级硬件加速中，8至12阶泰勒展开式常用来实现高吞吐的数字信号处理器和高动态渲染引擎，以极微弱的硅片面积与能耗代价计算超越实数。
                </p>
              </section>

              <section className="space-y-1.5 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <h4 className="font-sans font-bold text-slate-900 text-[13px] flex items-center gap-1.5 text-indigo-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 font-semibold"></span>
                  4. 拉格朗日余项：定量化误差的计算安全垫 (Lagrange Remainder Bound Analytics)
                </h4>
                <p className="pl-3 text-slate-650 font-normal">
                  逼近是有明确数学边界的，并非盲目猜测。拉格朗日余项由公式 <code className="bg-indigo-50/80 px-1.5 py-0.5 rounded text-indigo-700 font-mono">{"R_N(x) = [f⁽ᴺ⁺¹⁾(ξ) / (N+1)!] * (x-x₀)ᴺ⁺¹"}</code> 限定。由于我们只能对多项式采用有限阶数进行截断，余项定理为航空级物理精度计算、微处理器函数硬件指令集（如 GPU、CPU 计算正弦、反正切等超越函数）提供了完美的信任状和误差上限标准。
                </p>
                <p className="pl-3 text-slate-500 text-[11px] font-normal">
                  这保证了通过对有限项多项式求和所得到的浮点数值，其对于真实光滑曲线的偏移在绝对物理限度以下。有了拉格朗日边界，现代数值计算才拥有了数学意义上的理论信心担保，也是数值逼近与实分析的核心柱石。
                </p>
              </section>

              <section className="space-y-1.5 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <h4 className="font-sans font-bold text-slate-900 text-[13px] flex items-center gap-1.5 text-indigo-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 font-semibold"></span>
                  5. 收敛边界与复平面幽灵奇点 (The Secret of Complex Singularities and Limits to Convergence)
                </h4>
                <p className="pl-3 text-slate-650 font-normal">
                  反正切函数 <code className="bg-indigo-50/80 px-1.5 py-0.5 rounded text-indigo-700 font-mono">{"arctan(x)"}</code> 在整个实数轴上都高保真光滑，没有任何奇异点或渐近线。为什么它在零点展开的泰勒级数却只在收敛区间 <code className="bg-indigo-50/80 px-1.5 py-0.5 rounded text-indigo-700 font-mono">{"[-1, 1]"}</code> 发散？
                </p>
                <p className="pl-3 text-slate-650 font-normal">
                  微积分中最深刻的秘密在于：如果我们把目光投射到复空间，该函数在复数轴上的奇点偶对 <code className="bg-indigo-50/80 px-1.5 py-0.5 rounded text-indigo-700 font-mono">{"z = ±i"}</code> 处发生了解析破损。复数空间的幽灵奇点，像一堵无法逾越的隐形高墙，在复平面的复半径上围堵了整个级数在实数域的射程！只要原点到奇点的距离是一，实数域轴上也只能获得一个长度为一的局城安全收敛圈。
                </p>
              </section>

              <section className="space-y-1.5 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <h4 className="font-sans font-bold text-slate-900 text-[13px] flex items-center gap-1.5 text-indigo-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 font-semibold"></span>
                  6. 解析性陷阱：光滑并非代表可以被重新解析 (The Deep Trap of Non-Analytic Smoothness)
                </h4>
                <p className="pl-3 text-slate-650 font-normal">
                  并不是任意无限阶可微的光滑函数，都可以借助其导数泰勒展开。经典的反例是钟状脉冲非解析函数在原点处的表现，其在原点所有阶导数的数值均为恒零。
                </p>
                <p className="pl-3 text-slate-650 font-normal">
                  这导致它的泰勒级数只能输出一根死寂的零电平轴直线，完全吐露不出真实函数的任何陡度起伏！这在数学上被称为<strong>非解析的光滑函数 Trap （Non-Analytic Smooth Defect）</strong>。这深刻启示了我们：表面上看上去无限温柔的局域局部极光滑，并不代表在整体尺度中可以通过在一点的极限微分残余，倒推出全部的宿命世界。这在泛函分析中揭开了非局部极化与数学物理的新篇章。
                </p>
              </section>
            </div>
            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-150 flex justify-end">
              <button
                onClick={() => setShowKnowledgeGuide(false)}
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm cursor-pointer"
              >
                确认并开始探索
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 实验指南 Modal - 精炼设计 */}
      {showLabGuide && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col animate-fade-in">
            {/* Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-indigo-650 to-indigo-600 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Compass size={16} className="text-amber-300 animate-spin" style={{ animationDuration: '4s' }} />
                <h3 className="font-sans font-bold text-sm tracking-tight">
                  极客微积分实验指南 • 一键参数同步实验室
                </h3>
              </div>
              <button 
                onClick={() => setShowLabGuide(false)}
                className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            {/* Content & Interactive actions */}
            <div className="p-6 overflow-y-auto space-y-4 max-h-[65vh]">
              <p className="text-slate-500 text-xs font-normal border-b border-slate-100 pb-2">
                点击下方预设的 6 大经典微积分实验，可快速将当前的交互实验室参数一键部署至精心挑选的最佳观测视角，在专门设置的物理坐标边界与阶数中极速体悟高数奥秘：
              </p>

              {/* Lab Card 1 */}
              <div className="border border-slate-150 rounded-2xl p-4 hover:border-indigo-150 shadow-sm hover:shadow transition-all bg-slate-50/40 flex flex-col justify-between sm:flex-row sm:items-center gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-indigo-600 font-bold">实验 1 • 以直代曲极限微观</span>
                  <h4 className="text-xs font-bold text-slate-800">对数 ln(1 + x) 在局部直观契合</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed font-normal">
                    部署函数至自然对数，将逼近阶数折叠于最低的 1 阶极低值。将视野缩放极速放大至偏离度极高的中枢（3x），深度领悟一阶切线在极微观尺度中如何完美无瑕地代替光滑弯曲、消解割裂。
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedFunctionId('ln');
                    setDegree(1);
                    setExpansionCenter(0.0);
                    setZoomLevel(3);
                    setActiveModule('linearization');
                    setShowLabGuide(false);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  一键部署
                </button>
              </div>

              {/* Lab Card 2 */}
              <div className="border border-slate-150 rounded-2xl p-4 hover:border-indigo-150 shadow-sm hover:shadow transition-all bg-slate-50/40 flex flex-col justify-between sm:flex-row sm:items-center gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-indigo-600 font-bold">实验 2 • 复平面虚奇点与收敛限流</span>
                  <h4 className="text-xs font-bold text-slate-800">反正切 arctan(x) 的幽灵破裂</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed font-normal">
                    部署高次（10阶）反正切，开启波束极限定点收敛雷达，观测即便在实平面看起来完美无限延伸和平滑的光滑曲线，由于复平面奇限波阻扼，泰勒多项式也死死卡在区间内剧烈发散。
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedFunctionId('arctan');
                    setDegree(10);
                    setExpansionCenter(0.0);
                    setZoomLevel(1);
                    setActiveModule('convergence');
                    setShowLabGuide(false);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  一键部署
                </button>
              </div>

              {/* Lab Card 3 */}
              <div className="border border-slate-150 rounded-2xl p-4 hover:border-indigo-150 shadow-sm hover:shadow transition-all bg-slate-50/40 flex flex-col justify-between sm:flex-row sm:items-center gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-indigo-600 font-bold">实验 3 • 爆炸增长之全域收敛重构</span>
                  <h4 className="text-xs font-bold text-slate-800">指数超越函数 eˣ 的极速高阶逼近</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed font-normal">
                    部署指数回归曲线并拉升阶数至 8 阶。观测在原点展开时，纯幂级数的单项正向惯性累积如何以前所未有的极简速度，在看似难以攀爬的极陡峭高点（e⁴ ≈ 55.6）实现几乎毫无缝隙的全域贴紧。
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedFunctionId('exp');
                    setDegree(8);
                    setExpansionCenter(0.0);
                    setZoomLevel(1);
                    setActiveModule('builder');
                    setShowLabGuide(false);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  一键部署
                </button>
              </div>

              {/* Lab Card 4 */}
              <div className="border border-slate-150 rounded-2xl p-4 hover:border-indigo-150 shadow-sm hover:shadow transition-all bg-slate-50/40 flex flex-col justify-between sm:flex-row sm:items-center gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-indigo-600 font-bold">实验 4 • 误差能量消解波谷视景</span>
                  <h4 className="text-xs font-bold text-slate-800">正弦函数 sin(x) 的误差场高阶扩散</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed font-normal">
                    切换到误差消长能场，阶数定于 5 阶展开。你将直观目睹误差余项作为动态色彩在平面如何像雾一样散开。最深处的绿色高保真地带稳固扎根，同时把红黄色的高能残差逼向原点两端。
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedFunctionId('sin');
                    setDegree(5);
                    setExpansionCenter(0.0);
                    setZoomLevel(2);
                    setActiveModule('error_field');
                    setShowLabGuide(false);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  一键部署
                </button>
              </div>

              {/* Lab Card 5 */}
              <div className="border border-slate-150 rounded-2xl p-4 hover:border-indigo-150 shadow-sm hover:shadow transition-all bg-slate-50/40 flex flex-col justify-between sm:flex-row sm:items-center gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-indigo-600 font-bold">实验 5 • 展开中心平移的坐标自由度</span>
                  <h4 className="text-xs font-bold text-slate-800">代数极点阻隔下 1/(1-x) 的局部平移拟合</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed font-normal">
                    由于 x=1 是几何学上的绝对极点阻隔，函数此处理论发散。若在 x₀=-1.0 进行重置展开，收敛半径会瞬时变为 2 （即为中心到唯一极点的最短欧氏距离）。一键探究自主变换展开重心如何改变级数的全部气运。
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedFunctionId('geom');
                    setDegree(6);
                    setExpansionCenter(-1.0);
                    setZoomLevel(1);
                    setActiveModule('builder');
                    setShowLabGuide(false);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  一键部署
                </button>
              </div>

              {/* Lab Card 6 */}
              <div className="border border-slate-150 rounded-2xl p-4 hover:border-indigo-150 shadow-sm hover:shadow transition-all bg-slate-50/40 flex flex-col justify-between sm:flex-row sm:items-center gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-indigo-600 font-bold">实验 6 • 傅里叶全局多谐与定点微分差异</span>
                  <h4 className="text-xs font-bold text-slate-850 bg-amber-50/70 border border-amber-100/50 rounded px-1.5 py-0.5 inline-block text-[11px]">极高频弦波合成方波之吉布斯震荡</h4>
                  <p className="text-slate-500 text-[11px] leading-relaxed mt-1 font-normal">
                    开启纯频发生器，对撞不连续方波。将合成谐数拉满至 16。领会相比泰勒局部微分的过度敏感而发散，傅里叶周期调和正弦波如何分摊误差能量，并在阶跃处留下经典的无法消解的自激边缘过冲。
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveModule('morph');
                    setSelectedWaveformId('square');
                    setFourierTerms(16);
                    setShowLabGuide(false);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  一键部署
                </button>
              </div>
            </div>
            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-150 flex justify-end">
              <button
                onClick={() => setShowLabGuide(false)}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-300 transition-colors cursor-pointer"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, RefreshCw, AlertCircle, PlayCircle, HelpCircle, ArrowRight, Settings, Eye, EyeOff, Check } from 'lucide-react';
import { ChatMessage, ActiveModule, FunctionId } from '../types';

interface CopilotPanelProps {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  activeModule: ActiveModule;
  selectedFunctionId: FunctionId;
  degree: number;
  expansionCenter: number;
  zoomLevel: number;
  fourierTerms: number;
  onApplyAction: (action: { type: string; payload: any; label: string }) => void;
  unlockNode: (id: string) => void;
}

const SHIFT_PROBES = [
  {
    q: '为什么反正切函数在x=±1之外分裂？',
    id: 'probe-1',
  },
  {
    q: '为什么泰勒是“局部逼近”，而傅里叶是“全局合成”？',
    id: 'probe-2',
  },
  {
    q: '什么是‘以直代曲’的直观感受？',
    id: 'probe-3',
  },
];

// 1. Client-side fetch utilities for Gemini REST API
async function getGeminiResponse(
  apiKey: string,
  baseUrl: string,
  model: string,
  prompt: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  systemInstruction: string
): Promise<string> {
  const cleanBaseUrl = baseUrl.replace(/\/$/, '');
  
  // Build standard Gemini REST URL
  const isDefaultGoogle = cleanBaseUrl.includes('googleapis.com');
  const url = isDefaultGoogle 
    ? `${cleanBaseUrl}/v1beta/models/${model}:generateContent?key=${apiKey}`
    : `${cleanBaseUrl}/v1beta/models/${model}:generateContent?key=${apiKey}`;

  // Format message history to Gemini contents structure
  const contents = history.map(h => ({
    role: h.role === 'user' ? 'user' : 'model',
    parts: [{ text: h.text }]
  }));

  // Append new user message
  contents.push({
    role: 'user',
    parts: [{ text: prompt }]
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents,
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    const message = errorJson?.error?.message || `HTTP 错误 ${response.status}: ${response.statusText}`;
    throw new Error(message);
  }

  const result = await response.json();
  const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini 模型返回了空内容。');
  }
  return text;
}

// 2. Client-side fetch utilities for DeepSeek / OpenAI compatible API
async function getDeepSeekResponse(
  apiKey: string,
  baseUrl: string,
  model: string,
  prompt: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  systemInstruction: string
): Promise<string> {
  const cleanBaseUrl = baseUrl.replace(/\/$/, '');
  const url = `${cleanBaseUrl}/chat/completions`;

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.map(h => ({
      role: h.role === 'user' ? 'user' : 'assistant',
      content: h.text
    })),
    { role: 'user', content: prompt }
  ];

  const isReasoner = model.toLowerCase().includes('reasoner') || model.toLowerCase().includes('r1');
  
  const body: any = {
    model: model,
    messages: messages,
    temperature: 0.7,
  };

  // Skip JSON response schema constraint for R1/Reasoner models to ensure compatibility with deepseek servers
  if (!isReasoner) {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    let message = `HTTP 错误 ${response.status}`;
    try {
      const errorJson = JSON.parse(errorText);
      message = errorJson?.error?.message || errorJson?.msg || message;
    } catch {
      if (errorText) message = errorText.substring(0, 150);
    }
    throw new Error(message);
  }

  const result = await response.json();
  const text = result?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('DeepSeek 模型返回了空内容。');
  }
  return text;
}

// Helper to reliably parse model responses containing JSON configurations
function cleanAndParseJSON(text: string): any {
  let cleaned = text.trim();
  
  // Match triple backticks markdown block format
  const jsonMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    cleaned = jsonMatch[1].trim();
  }
  
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    // Attempt block boundaries substring fallback
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
      } catch (innerErr) {
        console.error('Failed to parse brace enclosed JSON:', innerErr);
      }
    }
    console.error('JSON Extraction failed:', e, text);
    // Non-JSON fallback format
    return {
      analysisText: text,
    };
  }
}

export const CopilotPanel: React.FC<CopilotPanelProps> = ({
  messages,
  setMessages,
  activeModule,
  selectedFunctionId,
  degree,
  expansionCenter,
  zoomLevel,
  fourierTerms,
  onApplyAction,
  unlockNode,
}) => {
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Model & Key Configurations - Saved in LocalStorage for direct client invocations (GitHub Pages optimized)
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('taylor_copilot_api_key') || '');
  const [selectedModel, setSelectedModel] = useState<'gemini' | 'deepseek'>(
    () => (localStorage.getItem('taylor_copilot_model') as 'gemini' | 'deepseek') || 'gemini'
  );
  const [apiBaseUrl, setApiBaseUrl] = useState(() => localStorage.getItem('taylor_copilot_base_url') || '');
  const [modelName, setModelName] = useState(() => {
    const cached = localStorage.getItem('taylor_copilot_model_name');
    if (!cached || cached === 'gemini-3.5-flash' || cached === 'gemini-2.5-flash' || cached === 'gemini-1.5-flash' || cached === 'deepseek-reasoner' || cached === 'deepseek-chat') {
      return 'deepseek-v4-flash';
    }
    return cached;
  });

  // UI Setup States
  const [showSettings, setShowSettings] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(apiKey);
  const [tempBaseUrl, setTempBaseUrl] = useState(apiBaseUrl);
  const [tempModelName, setTempModelName] = useState(modelName);
  const [showKeyText, setShowKeyText] = useState(false);

  // Synchronize temp variables when settings panel changes
  useEffect(() => {
    if (showSettings) {
      setTempApiKey(apiKey);
      setTempBaseUrl(apiBaseUrl || (selectedModel === 'gemini' ? 'https://generativelanguage.googleapis.com' : 'https://api.deepseek.com'));
      setTempModelName(modelName || (selectedModel === 'gemini' ? 'deepseek-v4-flash' : 'deepseek-v4-pro'));
    }
  }, [showSettings, apiKey, apiBaseUrl, modelName, selectedModel]);

  const handleProviderChange = (provider: 'gemini' | 'deepseek') => {
    setSelectedModel(provider);
    if (provider === 'gemini') {
      setTempBaseUrl('https://generativelanguage.googleapis.com');
      setTempModelName('deepseek-v4-flash');
    } else {
      setTempBaseUrl('https://api.deepseek.com');
      setTempModelName('deepseek-v4-pro');
    }
  };

  const handleSaveSettings = () => {
    setApiKey(tempApiKey);
    setApiBaseUrl(tempBaseUrl);
    setModelName(tempModelName);
    
    localStorage.setItem('taylor_copilot_api_key', tempApiKey);
    localStorage.setItem('taylor_copilot_model', selectedModel);
    localStorage.setItem('taylor_copilot_base_url', tempBaseUrl);
    localStorage.setItem('taylor_copilot_model_name', tempModelName);
    
    setShowSettings(false);
  };

  // Auto-scroll on new questions
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;
    if (!apiKey) {
      setShowSettings(true);
      return;
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    try {
      const visualState = {
        activeModule,
        selectedFunctionId,
        degree,
        expansionCenter,
        zoomLevel,
        fourierTerms,
      };

      const contextPrompt = `
[用户当前探究状态]
- 实验模块: ${visualState.activeModule || '未指定'}
- 选中函数: ${visualState.selectedFunctionId || '未知'}
- 级数项数 N: ${visualState.degree ?? '未知'}
- 展开圆点 x0: ${visualState.expansionCenter ?? 0}
- 图形放大率: ${visualState.zoomLevel ?? 1}x

[用户输入]
${textToSend}
      `;

      const systemInstruction = `
你是一位精通微积分学与复分析的数学学术导师。你正在参与名为 "Taylor Vision" 的泰勒级数动态逼近可视化平台辅导工作。
你的核心任务是消除对机械应试公式的死记硬背，引导用户领悟 “利用局部微电极信息（导数系列），重构宏观全域世界” 的几何逼近美学。

用户的直觉发展图谱包含4个主要地标，当他们的发问触及或理解了以下概念，你可以通过 returned JSON 指示触发点亮（写入 'newUnlockedNodeId'）：
- 'local' (解锁‘以直代曲’实验室核心: 微观无限放大下函数无限贴近切线)
- 'residue' (解锁‘误差能量场’: 了解高阶泰勒项作为修正因子如何使得余项向两边收紧)
- 'boundary' (解锁‘收敛生命线’: 探究实数轴泰勒级数崩溃原因竟然是复平面中隐形奇点 capture 导致的收敛半径限流)
- 'frequency' (解锁‘级数形态演化’: 局部导数极限展开 vs 傅里叶全局弦波频域拟合)

推荐同步行为：
如果你讲解时认为可以结合实操，比如建议“让我们切到反正切函数看奇点”、“把阶数增加到10阶看收敛变化”或“放大50倍”，
请在 recommendedAction 填充它，以便应用前端能“多模态指令-渲染同评”自动微调图形！
recommendedAction 可选类型:
- 'set_function' (payload 值: 'sin', 'cos', 'exp', 'ln', 'geom', 'arctan')
- 'set_degree' (payload 值: 0 到 12 的整数 string)
- 'set_x0' (payload 值: 展开中心的 float 数值 string)
- 'set_zoom' (payload 值: 缩放倍数的 float 数值 string)
- 'switch_module' (payload 值: 'builder', 'linearization', 'error_field', 'morph', 'convergence')

语言要求：极简、淡雅、学术、富有人文温润色彩的简体中文。避免无聊的场面话，250字内句句打中数学本质。

请严格返回符合以下 JSON 格式的字符串：
{
  "analysisText": "老师的数学直觉讲解...",
  "newUnlockedNodeId": "local" 或 null,
  "recommendedAction": { "type": "switch_module", "payload": "linearization", "label": "切换至「以直代曲」进行微观探析" } 或 null
}
`;

      const chatHistory = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      let apiResponseText = '';

      // Protect against unsupported model names, ensuring only 'deepseek-v4-pro' or 'deepseek-v4-flash' is passed to API
      let targetModelName = modelName || 'deepseek-v4-flash';
      if (targetModelName !== 'deepseek-v4-pro' && targetModelName !== 'deepseek-v4-flash') {
        const lowerModel = targetModelName.toLowerCase();
        if (lowerModel.includes('reasoner') || lowerModel.includes('pro') || lowerModel.includes('r1')) {
          targetModelName = 'deepseek-v4-pro';
        } else {
          targetModelName = 'deepseek-v4-flash';
        }
      }

      if (selectedModel === 'gemini') {
        apiResponseText = await getGeminiResponse(
          apiKey,
          apiBaseUrl || 'https://generativelanguage.googleapis.com',
          targetModelName,
          contextPrompt,
          chatHistory,
          systemInstruction
        );
      } else {
        apiResponseText = await getDeepSeekResponse(
          apiKey,
          apiBaseUrl || 'https://api.deepseek.com',
          targetModelName,
          contextPrompt,
          chatHistory,
          systemInstruction
        );
      }

      const data = cleanAndParseJSON(apiResponseText);

      if (data && data.analysisText) {
        // Handle node unlocking
        if (data.newUnlockedNodeId) {
          unlockNode(data.newUnlockedNodeId);
        }

        const aiMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: data.analysisText,
          timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
          recommendedAction: data.recommendedAction,
        };
        setMessages((prev) => [...prev, aiMsg]);
      } else {
        throw new Error('解析大模型返回的内容发生未知结构异常。');
      }
    } catch (err: any) {
      console.error(err);
      const errMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: `AI 领航员目前网络中继异常：${err.message || '连接错误'}\n\n建议点击右上角 ⚙️ 图标，确保您的大模型 API Key 填写完好，且网络能通顺访问所设服务地址。`,
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="ai-copilot-panel" className="bg-white border border-slate-200 rounded-3xl flex flex-col h-[525px] md:h-full overflow-hidden shadow-sm">
      {/* Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-indigo-650 to-indigo-600 text-white flex items-center justify-between select-none">
        <div className="flex items-center gap-2">
          <Sparkles className="text-amber-300 fill-amber-300 animate-pulse" size={16} />
          <span className="font-sans font-bold text-sm tracking-tight">
            AI Insight Copilot（智能探索领航员）
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] bg-indigo-800 text-indigo-100 font-mono px-2 py-0.5 rounded tracking-wide uppercase">
            {selectedModel === 'gemini' ? 'Gemini' : 'DeepSeek'}
          </span>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-1 hover:bg-white/10 rounded-lg transition-colors cursor-pointer text-indigo-100 hover:text-white"
            title="API & 模型设置"
          >
            <Settings size={16} className={`transition-transform duration-300 ${showSettings ? 'rotate-90' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Core Body */}
      {showSettings ? (
        /* Settings panel view */
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-slate-50/50 custom-scrollbar">
          <div className="space-y-1 border-b border-slate-200 pb-3">
            <h4 className="text-xs font-bold text-slate-850 flex items-center gap-1">
              <span>⚙️ AI 导航代理与密钥配置</span>
            </h4>
            <p className="text-[10px] text-slate-500 leading-relaxed">
              请配置您的专属 API-Key 以在浏览器中直连调用模型。密钥直接保存于本地 LocalStorage中，100% 隐私安全。
            </p>
          </div>

          {/* Provider Selection */}
          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-600 block">1. 选择引擎厂商</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleProviderChange('gemini')}
                className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  selectedModel === 'gemini'
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Sparkles size={13} className={selectedModel === 'gemini' ? 'text-indigo-600' : 'text-slate-400'} />
                Google Gemini
              </button>
              <button
                type="button"
                onClick={() => handleProviderChange('deepseek')}
                className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  selectedModel === 'deepseek'
                    ? 'bg-violet-50 border-violet-200 text-violet-700 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <RefreshCw size={12} className={selectedModel === 'deepseek' ? 'text-violet-600' : 'text-slate-400'} />
                DeepSeek R1
              </button>
            </div>
          </div>

          {/* API Key Input */}
          <div className="space-y-1 text-left">
            <div className="flex justify-between items-center">
              <label className="text-[10.5px] font-bold text-slate-600 block">
                2. 手工输入 API-Key
              </label>
              <a
                href={selectedModel === 'gemini' ? 'https://aistudio.google.com/' : 'https://platform.deepseek.com/'}
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-indigo-600 hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                如何获取 Key？
              </a>
            </div>
            <div className="relative">
              <input
                type={showKeyText ? 'text' : 'password'}
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder={selectedModel === 'gemini' ? '输入 Gemini API Key' : '输入 DeepSeek API Key'}
                className="w-full text-xs border border-slate-300 rounded-xl pl-3.5 pr-10 py-2.5 focus:outline-none focus:border-indigo-500 text-slate-850 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKeyText(!showKeyText)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showKeyText ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Model Name Selector */}
          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-600 block">3. 选择大模型版本 (Model)</label>
            <select
              value={
                ['deepseek-v4-flash', 'deepseek-v4-pro'].includes(tempModelName)
                  ? tempModelName
                  : 'custom'
              }
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'custom') {
                  setTempModelName('');
                } else {
                  setTempModelName(val);
                }
              }}
              className="w-full text-xs border border-slate-400 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-550 bg-white text-slate-800 font-medium"
            >
              {selectedModel === 'gemini' ? (
                <>
                  <option value="deepseek-v4-flash">deepseek-v4-flash (默认/首选速配)</option>
                  <option value="deepseek-v4-pro">deepseek-v4-pro (高级推理专家)</option>
                </>
              ) : (
                <>
                  <option value="deepseek-v4-pro">deepseek-v4-pro (DeepSeek R1 推理/推荐)</option>
                  <option value="deepseek-v4-flash">deepseek-v4-flash (DeepSeek 极速流)</option>
                </>
              )}
              <option value="custom">✍️ 手动指定自定义模型代号</option>
            </select>
          </div>

          {/* Custom entry if none preset chosen */}
          {!['deepseek-v4-flash', 'deepseek-v4-pro'].includes(tempModelName) && (
            <div className="space-y-1">
              <label className="text-[10.5px] font-bold text-slate-600 block">自定义具体模型代号 (Custom Model Name)</label>
              <input
                type="text"
                value={tempModelName}
                onChange={(e) => setTempModelName(e.target.value)}
                placeholder="例如 gpt-4o, claude-3-5-sonnet"
                className="w-full text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-indigo-500 text-slate-850 font-mono font-medium"
              />
            </div>
          )}

          {/* Proxy Base URL */}
          <div className="space-y-1">
            <label className="text-[10.5px] font-bold text-slate-600 block">
              接口服务器地址 API Base URL
            </label>
            <input
              type="text"
              value={tempBaseUrl}
              onChange={(e) => setTempBaseUrl(e.target.value)}
              placeholder={selectedModel === 'gemini' ? 'https://generativelanguage.googleapis.com' : 'https://api.deepseek.com'}
              className="w-full text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-indigo-500 text-slate-850 font-mono text-xs"
            />
            <p className="text-[9px] text-slate-400">
              若在限制地区，可在此填写自定义的反向代理服务器 API 接口映射地址。
            </p>
          </div>

          {/* Buttons Area */}
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="flex-1 py-2 bg-slate-150 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-all cursor-pointer text-center"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={!tempApiKey.trim()}
              className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
            >
              <Check size={14} />
              确认大模型选择
            </button>
          </div>
        </div>
      ) : !apiKey ? (
        /* Empty API key block - blocks chat calls to fulfill safe GitHub Pages execution constraint */
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-slate-50/40 select-none">
          <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-4 animate-pulse">
            <Sparkles size={24} className="text-indigo-600 fill-indigo-200" />
          </div>
          <h4 className="font-sans font-bold text-slate-800 text-sm mb-2">
            激活 AI 直联探索领航员
          </h4>
          <p className="text-xs text-slate-500 max-w-[280px] leading-relaxed mb-5 font-medium">
            项目已针对 GitHub Pages 静态流优化，需要在您的浏览器端提供专属 API-Key 才能调用远程大模型，不经过中转，安全放心。
          </p>
          <button
            onClick={() => setShowSettings(true)}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Settings size={14} className="animate-spin-slow" />
            <span>输入 API-Key 绑定模型</span>
          </button>
        </div>
      ) : (
        /* Messenger logs list */
        <>
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 custom-scrollbar" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-stone-400 select-none">
                <HelpCircle size={32} className="text-stone-300/80 mb-3" />
                <h4 className="font-sans font-bold text-stone-700 text-xs mb-1">
                  开启你的泰勒微观重构对话
                </h4>
                <p className="text-[11px] max-w-[200px] leading-relaxed">
                  向 AI 提问有关极小局部、泰勒余项、收敛圆或傅里叶的数学本质。下方探针也可一键切入。
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 text-[10px] text-stone-400 mb-1 font-mono">
                    <span>{msg.role === 'user' ? '研究员 (你)' : 'AI 领航员'}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                  </div>
                  
                  <div
                    id={`msg-txt-${msg.id}`}
                    className={`text-xs leading-relaxed max-w-[90%] px-4 py-3 rounded-2xl border ${
                      msg.role === 'user'
                        ? 'bg-slate-50 text-slate-800 border-slate-200 rounded-tr-none'
                        : 'bg-indigo-50/60 text-slate-800 border-indigo-100/80 rounded-tl-none font-sans font-medium'
                    }`}
                  >
                    <div className="space-y-1.5 whitespace-pre-wrap">{msg.text}</div>
                  </div>

                  {/* recommended action button */}
                  {msg.recommendedAction && (
                    <div
                      id={`action-banner-${msg.id}`}
                      className="mt-2 w-[85%] bg-indigo-50/80 border border-indigo-150 rounded-xl p-3 flex flex-col gap-2 shadow-sm relative overflow-hidden"
                    >
                      <div className="absolute right-2 top-2">
                        <PlayCircle className="text-indigo-600 animate-pulse" size={14} />
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-indigo-700 font-bold uppercase tracking-wider">
                        <span>AI 同频遥控导演卡</span>
                      </div>
                      <p className="text-[11px] text-slate-650 leading-normal">
                        AI 建议微调可视化图形到：
                        <strong className="text-indigo-905 block mt-0.5 font-sans font-bold">
                          {msg.recommendedAction.label || msg.recommendedAction.type}
                        </strong>
                      </p>
                      <button
                        onClick={() => onApplyAction(msg.recommendedAction!)}
                        className="mt-1 flex items-center justify-center gap-1.5 text-[11px] bg-indigo-600 text-white font-bold py-1.5 px-3 rounded-lg hover:bg-indigo-700 active:scale-95 transition-all w-full cursor-pointer shadow-sm border border-indigo-650"
                      >
                        <span>部署同步配置</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}

            {/* loading indicator */}
            {loading && (
              <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-150 rounded-xl w-[120px]">
                <RefreshCw className="text-indigo-600 animate-spin" size={14} />
                <span className="text-[10px] text-slate-500 font-mono">领航员运算中...</span>
              </div>
            )}
          </div>

          {/* Suggest question probes */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-150 flex flex-nowrap gap-2 overflow-x-auto custom-scrollbar select-none">
            {SHIFT_PROBES.map((prob) => (
              <button
                key={prob.id}
                onClick={() => handleSend(prob.q)}
                disabled={loading}
                className="flex-shrink-0 text-[10px] bg-white border border-slate-200 text-slate-600 rounded-full px-3 py-1 hover:border-indigo-600 hover:text-indigo-700 transition-colors cursor-pointer text-left font-sans font-medium"
              >
                {prob.q}
              </button>
            ))}
          </div>

          {/* Input text box */}
          <div className="p-3.5 bg-white border-t border-slate-200 flex gap-2">
            <input
              id="ai-copilot-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend(inputText)}
              placeholder="探讨微积分的奇妙直觉..."
              disabled={loading}
              className="flex-1 text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 disabled:bg-slate-50 text-slate-850 font-sans"
            />
            <button
              id="ai-copilot-send"
              onClick={() => handleSend(inputText)}
              disabled={!inputText.trim() || loading}
              className="bg-indigo-650 border border-indigo-600 text-white rounded-xl px-4 py-2.5 hover:bg-indigo-700 hover:text-white transition-all duration-200 flex items-center justify-center flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
            >
              <Send size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  );
};

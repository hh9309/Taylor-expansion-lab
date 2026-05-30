/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Compass, ShieldCheck, Lock, Binary, LineChart, Flame } from 'lucide-react';
import { IntuitionNode } from '../types';

interface IntuitionMapProps {
  nodes: IntuitionNode[];
}

export const IntuitionMap: React.FC<IntuitionMapProps> = ({ nodes }) => {
  return (
    <div id="intuition-map-panel" className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4 border-b border-slate-150 pb-3">
        <Compass className="text-indigo-600" size={18} />
        <h3 id="evolution-graph-title" className="font-sans font-bold text-slate-800 text-sm tracking-tight">
          数学思想“直觉进化图谱”
        </h3>
        <span className="ml-auto bg-indigo-50 border border-indigo-100/60 font-mono text-[9px] text-indigo-700 px-2 py-0.5 rounded-lg uppercase tracking-wider font-bold">
          探索解密进度: {nodes.filter((n) => n.unlocked).length} / {nodes.length}
        </span>
      </div>

      <p className="text-xs text-slate-500 mb-5 leading-relaxed">
        微积分最深刻的奥秘不仅仅是运算，而在于<strong>“用局部微观信息折射、描摹并重构宏观世界”</strong>。随着你切换模块与 AI 智能对话，下方图谱将逐渐点亮，开启你的微积分数学直觉。
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {nodes.map((node) => {
          const Icon =
            node.category === 'core'
              ? LineChart
              : node.category === 'error'
              ? ShieldCheck
              : node.category === 'boundary'
              ? Flame
              : Binary;

          return (
            <div
              key={node.id}
              className={`p-4 rounded-2xl border transition-all duration-300 relative overflow-hidden flex flex-col justify-between ${
                node.unlocked
                  ? 'bg-white border-slate-200/80 shadow-sm shadow-slate-100'
                  : 'bg-slate-50/50 border-slate-200/80 border-dashed opacity-65'
              }`}
            >
              {/* Unlock decoration background indicator */}
              {node.unlocked && (
                <div className="absolute right-0 top-0 w-12 h-12 bg-gradient-to-bl from-indigo-500/10 to-transparent pointer-events-none" />
              )}

              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                      node.unlocked ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {node.unlocked ? <Icon size={14} /> : <Lock size={12} />}
                  </div>
                  <span
                    className={`font-sans text-xs font-bold ${
                      node.unlocked ? 'text-slate-800' : 'text-slate-400 font-medium'
                    }`}
                  >
                    {node.label}
                  </span>
                  
                  {node.unlocked ? (
                    <span className="ml-auto text-[9px] bg-indigo-50 text-indigo-600 border border-indigo-150 px-1.5 py-0.2 rounded-lg font-bold">
                      ACTIVE 已点亮
                    </span>
                  ) : (
                    <span className="ml-auto text-[9px] text-slate-400 font-mono font-medium">
                      LOCKED 待解密
                    </span>
                  )}
                </div>

                <p
                  className={`text-xs leading-relaxed ${
                    node.unlocked ? 'text-slate-600 font-medium' : 'text-slate-400 font-normal italic'
                  }`}
                >
                  {node.unlocked ? node.description : '在探索对话或调整可视化图形时解密核心思想...'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

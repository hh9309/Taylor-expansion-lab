/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

// Create Gemini GenAI client using the recommended named initialization parameter
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Essential middleware
  app.use(express.json());

  // Heartbeat endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', serverTime: new Date().toISOString() });
  });

  // AI Mathematics Copilot controller
  app.post('/api/copilot', async (req, res) => {
    const { message, state, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message input is required.' });
    }

    try {
      // Structure of current applet configuration for context
      const visualState = state || {};
      const contextPrompt = `
[用户当前探究状态]
- 实验模块: ${visualState.activeModule || '未指定'}
- 选中函数: ${visualState.selectedFunctionId || '未知'}
- 级数项数 N: ${visualState.degree ?? '未知'}
- 展开圆点 x0: ${visualState.expansionCenter ?? 0}
- 图形放大率: ${visualState.zoomLevel ?? 1}x

[用户输入]
${message}
      `;

      // Setup clean system tutorial context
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
请在 recommendedAction 填充它，以便应用前端能“多模态指令-渲染同频”自动微调图形！
recommendedAction 可选类型:
- 'set_function' (payload 值: 'sin', 'cos', 'exp', 'ln', 'geom', 'arctan')
- 'set_degree' (payload 值: 0 到 12 的整数 string)
- 'set_x0' (payload 值: 展开中心的 float 数值 string)
- 'set_zoom' (payload 值: 缩放倍数的 float 数值 string)
- 'switch_module' (payload 值: 'builder', 'linearization', 'error_field', 'morph', 'convergence')

语言要求：极简、淡雅、学术、富有人文温润色彩的简体中文。避免无聊的场面话，250字内句句打中数学本质。
`;

      const contents = [
        ...(history || []).map((h: any) => ({
          role: h.role,
          parts: [{ text: h.text }],
        })),
        {
          role: 'user',
          parts: [{ text: contextPrompt }],
        },
      ];

      // Request structured generated response using standard schema with modern @google/genai parameters
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysisText: {
                type: Type.STRING,
                description: '用优美中文撰写的泰勒级数直觉剖析，200字至300字内，包含公式的几何意义',
              },
              newUnlockedNodeId: {
                type: Type.STRING,
                description: '可选被解锁的认知节点ID ("local", "residue", "boundary", "frequency")，若无关联则为空',
              },
              recommendedAction: {
                type: Type.OBJECT,
                properties: {
                  type: {
                    type: Type.STRING,
                    description: '参数修正指令: set_function | set_degree | set_x0 | set_zoom | switch_module',
                  },
                  payload: {
                    type: Type.STRING,
                    description: '行为所对应的特定数值',
                  },
                  label: {
                    type: Type.STRING,
                    description: '简短的控制命令卡片标题，比如 "切入反正切奇点剖析"',
                  },
                },
                required: ['type', 'payload', 'label'],
              },
            },
            required: ['analysisText'],
          },
        },
      });

      const responseText = response.text || '{}';
      const outputData = JSON.parse(responseText.trim());

      res.json(outputData);
    } catch (error: any) {
      console.error('Gemini copilot api error:', error);
      res.status(500).json({
        analysisText: 'AI 领航员正处于波谱振荡中，暂时无法读取数学核心。不过请继续调整底栏的阶数与中心点，体会局部多项式折射出函数的微观张力。',
        error: error.message || 'Server error',
      });
    }
  });

  // Dynamic asset routing: development (Vite middleware) vs production (static physical delivery)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Taylor Vision Server] Listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

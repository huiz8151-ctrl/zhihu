/* ===== 知识学习：演示数据 + 常量 + 数据助手 ===== */
window.KNOWLEDGE_DATA = (function () {
  // 旧版 knowledge-graph.html 的 localStorage 键，用于迁移
  var LS_KEY = "zhitu-kg-lib-v1";
  var LEGACY_KEY = "zhitu-kg-v1";
  // 画布布局常量
  var CW = 200, CH = 116, COL_GAP = 116, ROW_GAP = 154, PAD = 40;

  // 统一阶段配色（学习路径实时画布 + 学习模式共用，与阶段名一一对应）
  var PHASE_COLOR = {
    '定位': '#64748b', '基础': '#0f88eb', '机器学习': '#7c5cff',
    '大模型': '#0891b2', '项目': '#f59e0b', '实战': '#00b96b',
    '转岗': '#ef4444', '深造': '#e54d8f', '决策': '#14b8a6', '收尾': '#8b9bff'
  };

  var DEMOS = [
    {
      id: "kg-demo-1", title: "大模型学习路径", question: "我要开始学习大模型，怎么学？",
      createdAt: "2026-11-28 20:17", updatedAt: "2026-11-28 20:17", weeklyHours: 10, totalWeeks: 8,
      note: "由 3 个 Agent 基于知乎经验讨论生成，穿插 3 次用户判断。",
      phases: [
        { id: "p1", name: "基础", order: 1, color: "#0f88eb" },
        { id: "p2", name: "机器学习", order: 2, color: "#00b96b" },
        { id: "p3", name: "大模型应用", order: 3, color: "#ff9607" },
        { id: "p4", name: "实战", order: 4, color: "#7c4dff" }
      ],
      nodes: [
        { id: "n1", name: "Python 基础", phase: "p1", effort: 20, difficulty: 1, done: true,
          desc: "掌握变量、控制流、函数与常用标准库，能独立读写数据文件。",
          deliverable: "独立写一个 100 行的数据处理脚本", deps: [], resources: [
            { type: "回答", title: "零基础学 Python 应该按什么顺序？", source: "知乎 · 学习路线", likes: "3.1K", url: "https://www.zhihu.com" },
            { type: "专栏", title: "Python 入门避坑清单", source: "知乎专栏", likes: "1.2K", url: "https://www.zhihu.com" } ] },
        { id: "n2", name: "数据与最小数学", phase: "p1", effort: 16, difficulty: 2,
          desc: "理解向量、矩阵与概率，够用即可，不必深入证明。", deliverable: "能解释什么是 embedding 与高维空间", deps: [], resources: [
            { type: "回答", title: "学 AI 需要多少数学基础？", source: "知乎 · 数学", likes: "2.4K", url: "https://www.zhihu.com" } ] },
        { id: "n3", name: "机器学习基础", phase: "p2", effort: 30, difficulty: 3,
          desc: "建立训练、验证、评估的直觉，理解过拟合与泛化。", deliverable: "用一个小数据集完成一次训练与评估", deps: ["n1", "n2"], resources: [
            { type: "收藏夹", title: "机器学习入门资料精选", source: "知乎", likes: "4.5K", url: "https://www.zhihu.com" } ] },
        { id: "n4", name: "深度学习与神经网络", phase: "p2", effort: 28, difficulty: 3,
          desc: "看懂反向传播与注意力机制的工作方式。", deliverable: "能解释 Transformer 的核心结构", deps: ["n3"], resources: [
            { type: "回答", title: "如何直观理解反向传播？", source: "知乎 · 深度学习", likes: "3.8K", url: "https://www.zhihu.com" } ] },
        { id: "n5", name: "大模型原理与 API", phase: "p3", effort: 24, difficulty: 2,
          desc: "从调用 API 到理解模型能力边界、上下文与成本。", deliverable: "封装一个可复用的模型调用模块", deps: ["n4"], resources: [
            { type: "文章", title: "大模型 API 选型与成本对比", source: "知乎 · 大模型", likes: "1.9K", url: "https://www.zhihu.com" } ] },
        { id: "n6", name: "Agent 与工作流", phase: "p3", effort: 20, difficulty: 3,
          desc: "把模型调用串成可执行任务流，理解工具调用与规划。", deliverable: "搭一个能调用工具的简单 Agent", deps: ["n5"], resources: [
            { type: "回答", title: "从调 API 到真正理解 Agent 差了什么？", source: "知乎 · Agent", likes: "2.1K", url: "https://www.zhihu.com" } ] },
        { id: "n7", name: "提示词与检索增强(RAG)", phase: "p3", effort: 22, difficulty: 3,
          desc: "掌握 embedding、向量检索与评估，理解 RAG 的易错环节。", deliverable: "跑通一个最小可用的检索问答流程", deps: ["n5"], resources: [
            { type: "回答", title: "RAG 项目最容易忽略哪一步？", source: "知乎 · RAG", likes: "1.6K", url: "https://www.zhihu.com" } ] },
        { id: "n8", name: "RAG 实战项目", phase: "p4", effort: 40, difficulty: 4,
          desc: "用真实资料做问答，记录设计取舍与评估结果，形成作品集。", deliverable: "一个有评估指标的完整 RAG 项目 + 复盘文档", deps: ["n6", "n7"], resources: [
            { type: "文章", title: "如何把 RAG 项目写成作品集？", source: "知乎 · 项目实践", likes: "2.8K", url: "https://www.zhihu.com" } ] }
      ]
    },
    {
      id: "kg-demo-2", title: "前端转行路线图", question: "零基础 3 个月转行前端，怎么学？",
      createdAt: "2026-11-27 15:40", updatedAt: "2026-11-27 15:40", weeklyHours: 12, totalWeeks: 12,
      note: "由 3 个 Agent 基于知乎经验讨论生成，穿插 2 次用户判断。",
      phases: [
        { id: "p1", name: "基础", order: 1, color: "#0f88eb" },
        { id: "p2", name: "框架", order: 2, color: "#00b96b" },
        { id: "p3", name: "项目", order: 3, color: "#ff9607" }
      ],
      nodes: [
        { id: "n1", name: "HTML 与 CSS", phase: "p1", effort: 20, difficulty: 1, done: true,
          desc: "语义化布局、弹性盒与响应式，能还原常见页面稿。", deliverable: "还原一个 3 页的静态官网", deps: [], resources: [
            { type: "回答", title: "前端基础怎么学不绕弯？", source: "知乎 · 前端", likes: "2.9K", url: "https://www.zhihu.com" } ] },
        { id: "n2", name: "JavaScript 核心", phase: "p1", effort: 40, difficulty: 3, done: false,
          desc: "变量、函数、DOM、事件与异步，能写交互逻辑。", deliverable: "完成一个 todo 应用 + 调一个公开 API", deps: ["n1"], resources: [] },
        { id: "n3", name: "React 与组件化", phase: "p2", effort: 45, difficulty: 3, done: false,
          desc: "状态、props、hooks 与路由，理解组件拆分。", deliverable: "把 todo 应用用 React 重构", deps: ["n2"], resources: [] },
        { id: "n4", name: "工程化与工具链", phase: "p2", effort: 20, difficulty: 2, done: false,
          desc: "构建工具、包管理与部署，理解交付链路。", deliverable: "自动构建并部署到一个静态站点", deps: ["n2"], resources: [] },
        { id: "n5", name: "作品集项目", phase: "p3", effort: 55, difficulty: 4, done: false,
          desc: "综合项目，走完设计→开发→部署→复盘的完整闭环。", deliverable: "一个可展示的完整项目 + 技术复盘文档", deps: ["n3", "n4"], resources: [
            { type: "文章", title: "前端作品集应该放什么？", source: "知乎 · 项目", likes: "1.7K", url: "https://www.zhihu.com" } ] }
      ]
    },
    {
      id: "kg-demo-3", title: "数据科学入门路线图", question: "想转数据科学，零基础怎么规划？",
      createdAt: "2026-11-26 10:05", updatedAt: "2026-11-26 10:05", weeklyHours: 8, totalWeeks: 16,
      note: "由 3 个 Agent 基于知乎经验讨论生成。",
      phases: [
        { id: "p1", name: "统计与工具", order: 1, color: "#0f88eb" },
        { id: "p2", name: "建模", order: 2, color: "#00b96b" },
        { id: "p3", name: "实战", order: 3, color: "#ff9607" }
      ],
      nodes: [
        { id: "n1", name: "概率统计基础", phase: "p1", effort: 30, difficulty: 2, done: false,
          desc: "掌握分布、假设检验与 A/B 测试的基本直觉。", deliverable: "完成一次 A/B 测试的统计分析", deps: [], resources: [] },
        { id: "n2", name: "Pandas 与数据清洗", phase: "p1", effort: 24, difficulty: 2, done: false,
          desc: "熟练处理缺失值、聚合与数据透视。", deliverable: "清洗一份脏数据并输出可分析表", deps: [], resources: [] },
        { id: "n3", name: "数据可视化", phase: "p1", effort: 16, difficulty: 1, done: false,
          desc: "用图表讲清一个数据故事。", deliverable: "产出 3 张能讲故事的图表", deps: ["n2"], resources: [] },
        { id: "n4", name: "回归与分类模型", phase: "p2", effort: 40, difficulty: 3, done: false,
          desc: "理解线性模型与树模型，会评估指标。", deliverable: "用一个小数据集完成建模与评估", deps: ["n1", "n2"], resources: [] },
        { id: "n5", name: "数据科学实战", phase: "p3", effort: 50, difficulty: 4, done: false,
          desc: "从取数到建模到汇报的完整项目。", deliverable: "一份有结论和可复现代码的项目报告", deps: ["n3", "n4"], resources: [] }
      ]
    }
  ];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function truncate(s) { s = String(s); return s.length > 16 ? s.slice(0, 16) + "…" : s; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function formatNow() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function loadLib() {
    function read(k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
    var o = read(LS_KEY);
    if (o && Array.isArray(o.graphs) && o.graphs.length) return o;
    var single = read(LEGACY_KEY);
    if (single && Array.isArray(single.nodes)) return { activeId: single.id, graphs: [single, clone(DEMOS[1]), clone(DEMOS[2])] };
    return { activeId: DEMOS[0].id, graphs: clone(DEMOS) };
  }

  return { LS_KEY: LS_KEY, LEGACY_KEY: LEGACY_KEY, CW: CW, CH: CH, COL_GAP: COL_GAP, ROW_GAP: ROW_GAP, PAD: PAD, DEMOS: DEMOS, PHASE_COLOR: PHASE_COLOR, clone: clone, truncate: truncate, pad: pad, formatNow: formatNow, esc: esc, loadLib: loadLib };
})();
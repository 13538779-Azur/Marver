/**
 * uiText —— 全站文字的唯一出口
 * 三层：菜单（一级组名 / 二级项名）→ 页面（标题 + 描述）→ 页内局部文案
 * 规则：任何界面文字只从这里取，不在组件里硬编码
 */
export const uiText = {
  /* ── 一级组名 ── */
  menu: {
    run: "运行中心",
    config: "业务配置",
    asset: "资产重构",
    other: "其他设置",
  },

  /* ── 二级项名 ── */
  nav: {
    sampleProcess: "前测研究",
    workOrder: "工单配置",
    labelParams: "阈值设置",
    labelEditor: "标签编辑",
    arch: "基础事实",
    board: "任务看板",
    sync: "数据同步",
    frontendCombo: "前端组合", // 预留
    titleSettings: "标题设置", // 预留
  },

  /* ── 页面标题与描述（一页一条） ── */
  pages: {
    sampleProcess: { title: "前测研究", describe: "" },
    workOrder: { title: "工单配置", describe: "" },
    labelParams: { title: "阈值设置", describe: "" },
    labelEditor: { title: "标签编辑", describe: "" },
    arch: { title: "基础事实", describe: "" },
    board: { title: "任务看板", describe: "" },
    sync: { title: "数据同步", describe: "" },
    frontendCombo: { title: "前端组合", describe: "" },
    titleSettings: { title: "标题设置", describe: "" },
  },

  /* ── 页内局部文案 ── */
  board: {
    plan: "任务规划",
    intent: "任务要求",
    active: "当前标的",
    git: "Git 记录",
  },
  tabs: {
    tree: "项目架构",
    list: "资产清单",
    board: "任务看板",
  },
} as const;

/**
 * uiText —— 全站文字的唯一出口
 * 本文件由「标题设置」页面写入，结构由后端模板固定，请勿手改结构
 * 三层：菜单（一级组名 / 二级项名）→ 页面（标题 + 副标题 + 备注）→ 页内局部文案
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
    processing: "运行中心",
    workflow: "流程编排",
    labelParams: "阈值设置",
    labelEditor: "标签编辑",
    arch: "现状盘点",
    board: "任务看板",
    sync: "数据同步",
    frontendCombo: "运行台账",
    titleSettings: "标题设置",
  },

  /* ── 页面标题、副标题与备注（一页一条） ── */
  pages: {
    trackLog: {
      title: "运行问题台账",
      describe: "贴报错或写一句；业务失败看 runs",
      placeholder: "粘贴 bash 报错，或写一句链上问题",
      submit: "记一条",
      refresh: "刷新",
      empty: "还没有记录",
      countSuffix: "条",
    },
    processing: { title: "运行中心", subtitle: "", subtitle2: "", subtitle3: "", describe: "不让每一步进黑盒子" },
    workflow: { title: "流程编排", subtitle: "", subtitle2: "", subtitle3: "", describe: "自定义业务流程" },
    labelParams: { title: "阈值设置", subtitle: "", subtitle2: "", subtitle3: "", describe: "" },
    labelEditor: { title: "标签编辑", subtitle: "", subtitle2: "", subtitle3: "", describe: "" },
    arch: { title: "现状盘点", subtitle: "", subtitle2: "", subtitle3: "", describe: "磁盘事实的唯一视图" },
    board: { title: "重构看板", subtitle: "", subtitle2: "", subtitle3: "", describe: "资产重构的过程管理看板" },
    sync: { title: "数据同步", subtitle: "", subtitle2: "", subtitle3: "", describe: "源数据的同步" },
    frontendCombo: { title: "运行追踪", subtitle: "", subtitle2: "", subtitle3: "", describe: "系统运行状态及错误日志" },
    titleSettings: { title: "标题设置", subtitle: "", subtitle2: "", subtitle3: "", describe: "全局菜单页面标题文字" },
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

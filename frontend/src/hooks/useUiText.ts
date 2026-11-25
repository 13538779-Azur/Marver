/**
 * hooks/useUiText.ts —— 全站文字的唯一出口（取代 layouts/uiText.ts 这份静态文件）。
 *
 * 结构由后端模板固定：menu（一级组名）→ nav（二级项名）→ pages（页面标题/副标题/备注）→ board / tabs（页内局部文案）
 *
 * 用法
 *   读取：const text = useUiText();
 *   局部改：const { update } = useUiText(); update(t => ({ ...t, nav: { ...t.nav, sync: "新名字" } }))
 *   保存：const { save, dirty } = useUiText(); await save()
 *
 * 设计
 *   模块级 cache + 订阅：任何一处 update 立刻通知所有订阅者，页面与预览同一帧更新。
 *   读取走 serviceUiText.fetch；保存走 serviceUiText.save（后端按固定模板重渲染）。
 *   种子值只在首次拉取返回前使用；拉取失败保留种子，不白屏。
 */
import { useEffect, useState } from "react";
import { serviceUiText, type UiTextPayload } from "@/services/serviceUiText";

export type { UiTextPayload };

/** 种子值：uiText.ts 的现状副本。拉取成功后由服务端版本覆盖。 */
const SEED: UiTextPayload = {
  menu: { run: "运行中心", config: "标签设定", asset: "资产重构", other: "其他设置" },
  nav: {
    processing: "运行中心",
    workflow: "流程编排",
    labelDefine: "标签定义",
    labelEdit: "标签编辑",
    arch: "现状盘点",
    board: "任务看板",
    sync: "数据同步",
    trackLog: "运行台账",
    titleSettings: "标题设置",
  },
  pages: {
    processing: { title: "运行中心", subtitle: "", subtitle2: "", subtitle3: "", describe: "不让每一步进黑盒子" },
    workflow: { title: "流程编排", subtitle: "", subtitle2: "", subtitle3: "", describe: "自定义业务流程" },
    labelDefine: { title: "标签定义", subtitle: "", subtitle2: "", subtitle3: "", describe: "基础标签阈值设置" },
    labelEdit: { title: "标签编辑", subtitle: "", subtitle2: "", subtitle3: "", describe: "复合标签组装" },
    arch: { title: "现状盘点", subtitle: "", subtitle2: "", subtitle3: "", describe: "磁盘事实的唯一视图" },
    board: { title: "重构看板", subtitle: "", subtitle2: "", subtitle3: "", describe: "资产重构的过程管理看板" },
    sync: { title: "数据同步", subtitle: "", subtitle2: "", subtitle3: "", describe: "源数据的同步" },
    trackLog: { title: "运行追踪", subtitle: "", subtitle2: "", subtitle3: "", describe: "系统运行状态及错误日志上传" },
    titleSettings: { title: "标题设置", subtitle: "", subtitle2: "", subtitle3: "", describe: "全局菜单页面标题文字" },
    editor: { title: "流程编排", subtitle: "", subtitle2: "", subtitle3: "", describe: "自定义业务流程" },
  },
  board: { plan: "任务规划", intent: "任务要求", active: "当前标的" },
  tabs: {},
};

/** 静态兜底：只给不需要响应式的地方（如 SubTitle 的默认词）用 */
export const uiTextSeed: UiTextPayload = SEED;

let cache: UiTextPayload = SEED;
let loaded = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach(l => l());
}

let loading: Promise<void> | null = null;

function ensureLoaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (loading) return loading;
  loading = serviceUiText
    .fetch()
    .then((t: UiTextPayload) => {
      cache = merge(SEED, t);
      loaded = true;
      notify();
    })
    .catch(() => {
      /* 拉取失败保留种子，不打断渲染 */
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** 服务端可能缺段，按段浅合并，保证结构完整 */
function merge(base: UiTextPayload, patch: UiTextPayload): UiTextPayload {
  return {
    menu: { ...base.menu, ...(patch.menu || {}) },
    nav: { ...base.nav, ...(patch.nav || {}) },
    pages: { ...base.pages, ...(patch.pages || {}) },
    board: { ...base.board, ...(patch.board || {}) },
    tabs: { ...base.tabs, ...(patch.tabs || {}) },
  } as UiTextPayload;
}

export function useUiText(): UiTextPayload & {
  update: (fn: (t: UiTextPayload) => UiTextPayload) => void;
  save: () => Promise<{ status: string; msg?: string }>;
  dirty: boolean;
} {
  const [snap, setSnap] = useState<UiTextPayload>(cache);

  useEffect(() => {
    const l = () => setSnap(cache);
    listeners.add(l);
    void ensureLoaded();
    return () => {
      listeners.delete(l);
    };
  }, []);

  const update = (fn: (t: UiTextPayload) => UiTextPayload) => {
    cache = merge(cache, fn(cache));
    loaded = false;           // 本地已改，进入 dirty
    notify();
  };

  const save = async () => {
    const r = await serviceUiText.save(cache);
    if (r?.status === "success") {
      loaded = true;
      notify();
    }
    return r;
  };

  return { ...snap, update, save, dirty: !loaded };
}

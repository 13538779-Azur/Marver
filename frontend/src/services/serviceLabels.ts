/**
 * src/services/serviceLabels.ts —— 标签域的取数 / 写入。页面与 hook 只从这里拿数据。
 *
 * 只做
 *   URL、方法、payload 组装、外层 {status,msg,payload} 解包、错误消息归一化。
 * 不做
 *   视图模型（那是 pages 的 graphToLadder）、状态、样式、令牌。
 *
 * 约定
 *   成功返回数据本身（已解包），失败抛 Error(msg)，调用方只管 try/catch。
 */
const PATH_PARAMS = "/api/config/label_params/latest";
const PATH_PARAMS_SAVE = "/api/config/label_params";
const PATH_GRAPH = "/api/labels/graph";

/* ── 传输层：一个入口，两种方法 ─────────────────────────── */

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    throw new Error(`返回不是 JSON（HTTP ${res.status}）`);
  }
  if (!res.ok) throw new Error(body?.msg || `HTTP ${res.status}`);
  if (body?.status !== "success") throw new Error(body?.msg || "接口返回失败");
  return body as any;
}

const get = (url: string) => request<unknown>(url);

const post = (url: string, payload: unknown) =>
  request<unknown>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payload }),
  });

/** 解信封：payload + 顶层的 def_version */
function unwrap<T>(body: any): { defVersion: string | null; payload: T } {
  return { defVersion: body?.def_version ?? null, payload: (body?.payload ?? {}) as T };
}

/* ── 数据形状（后端 graph()/defs() 的镜像，供页面建视图模型） ── */

export interface LabelTier {
  tier: string;
  seq: number;
  slot: number | null;
  boundary: number;
  display: string;
  enabled: boolean;
}

export interface LabelRail {
  name: string;
  kind: string;
  tiers: LabelTier[];
}

/** 槽位（后端 SLOTS 的镜像，字段以实际返回为准） */
export interface LabelSlot {
  slot: number;
  label: string;
}

export interface LabelGraphData {
  nodes: unknown[];
  edges: unknown[];
  rails: LabelRail[];
  slots: LabelSlot[];
  graph_excluded: string[];
  problems: string[];
}

/** 一个档位行：阈值 / 启用，页面实际读写的就这四个字段 */
export interface LabelParamRow {
  key: string;
  display_name?: string;
  param_num?: number | null;
  enabled?: number;
}

export interface LabelParamGroup {
  name?: string;
  key?: string;
  display_name?: string;
  rows?: LabelParamRow[];
}

export interface LabelParamItem {
  key: string;
  display_name?: string;
  /** 标签分组：语义待定（rail 还是目录），先按现状保留字段名 */
  group?: string;
  /** 规则树：形状由后端定，这里不承诺 */
  rule?: unknown;
}

export interface LabelParamsData {
  groups: LabelParamGroup[];
  labels: LabelParamItem[];
}

/* ── 三个入口 ─────────────────────────────────────────── */

/** 定义域参数（12 组 / 112 档 + 已有标签），附带 def_version */
export async function getLabelParams(): Promise<
  LabelParamsData & { defVersion: string | null }
> {
  const { defVersion, payload } = unwrap<LabelParamsData>(await get(PATH_PARAMS));
  return { ...payload, defVersion };
}

/** 定义域视图（rails / slots / graph_excluded + nodes / edges） */
export async function getLabelGraph(): Promise<LabelGraphData> {
  const { payload } = unwrap<LabelGraphData>(await get(`${PATH_GRAPH}?t=${Date.now()}`));
  return payload;
}

/** 保存标签定义（整份回写 groups + labels） */
export async function saveLabelParams(data: {
  groups: LabelParamGroup[];
  labels: LabelParamItem[];
}): Promise<{ defVersion: string | null }> {
  const { defVersion } = unwrap<void>(await post(PATH_PARAMS_SAVE, data));
  return { defVersion };
}

/**
 * src/services/serviceLabels.ts —— 标签域的取数 / 写入。页面与 hook 只从这里拿数据。
 *
 * 只做
 *   URL、方法、payload 组装、外层 {status,msg,payload} 解包、错误消息归一化。
 * 不做
 *   视图模型（那是 pages/label_def/graphToLadder）、槽位与画布口径、状态、样式、令牌。
 *
 * 约定
 *   成功返回数据本身（已解包），失败抛 Error(msg)，调用方只管 try/catch。
 *   形状是后端 label_defs / api_labels 的镜像；后端不给的字段这里不许出现。
 */
const PATH_PARAMS = "/api/config/label_params/latest";
const PATH_PARAMS_SAVE = "/api/labels/params";
const PATH_GRAPH = "/api/labels/graph";
const PATH_CONVERT_TURNOVER = "/api/labels/convert/turnover";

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

/* ── 数据形状（后端 graph() 的镜像，供页面建视图模型） ── */

/** 一个档位：定义域事实，无槽位（槽位由 graphToLadder.slotOf 算） */
export interface LabelTier {
  tier: string;
  seq: number;
  boundary: number | null;
  display: string | null;
  enabled: boolean;
}

export interface LabelRail {
  name: string;
  /** 业务族：price / volume / kline / boolean */
  kind: string;
  /** 组的中文名（来自定义文件 display_name），列头显示用 */
  display_name: string | null;
  /** 族内排序（来自定义文件 order） */
  order: number | null;
  /** 档位形状（画布口径）：both / up_only / fact */
  side: string;
  in_graph: boolean;
  monotone: boolean;
  tiers: LabelTier[];
}

export interface LabelGraphData {
  nodes: unknown[];
  edges: unknown[];
  rails: LabelRail[];
  /** 不进图的 rail（percent 类），由后端显式列出 */
  graph_excluded: string[];
  /** 族口径：中文名 + 顺序 */
  families: Record<string, { display_name?: string; order?: number }>;
  /** 已保存标签的展示名与分级（api_labels 顺带给的） */
  labels: Record<string, { display: string | null; grade: number }>;
  problems: { where: string; msg: string }[];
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
  /** 子组 key（subgroups[].key）；无则直挂在族下 */
  subgroup?: string;
  /** 业务族 */
  kind?: string;
  /** 档位形状：both / up_only / fact */
  side?: string;
  in_graph?: boolean;
  monotone?: boolean;
  /** 族内排序 */
  order?: number;
  key?: string;
  display_name?: string;
  rows?: LabelParamRow[];
}

export interface SubgroupEntry {
  key: string;
  /** 所属业务族：price / kline / volume / boolean */
  family: string;
  display_name?: string;
  order?: number;
  /** 子组内的 rail 名；多于一个即并排展示（如 kline_ratio） */
  rails: string[];
}

export interface LabelParamItem {
  key: string;
  display_name?: string;
  /** 标签分组：语义待定，先按现状保留字段名 */
  group?: string;
  /** 用户自定义组（人名/业务上的组）；与定义域的 group / subgroup / family 无关 */
  user_group?: string;
  /** 规则树：形状由后端定，这里不承诺 */
  rule?: unknown;
}

export interface LabelParamsData {
  groups: LabelParamGroup[];
  /** 用户组注册表（与定义域的 groups 无关） */
  user_groups?: string[];
  labels: LabelParamItem[];
  /** 子组清单：族 → 子组 → rail 列表（含尚无成员的子组） */
  subgroups: SubgroupEntry[];
  /** 族的口径：中文名 + 顺序（定义文件 payload.families） */
  families: Record<string, { display_name?: string; order?: number }>;
}

/* ── 三个入口 ─────────────────────────────────────────── */

/** 定义域参数（12 组 / 112 档 + 已有标签），附带 def_version */
export async function getLabelParams(): Promise<
  LabelParamsData & { defVersion: string | null }
> {
  const { defVersion, payload } = unwrap<LabelParamsData>(await get(PATH_PARAMS));
  return { ...payload, defVersion };
}

/** 定义域视图（rails / graph_excluded + nodes / edges），槽位不在这里 */
/** 占比三组的合计约束：后端算「每列放不下的档」，前端只负责置灰 */
export async function getRatioBlocked(
  selections: Record<string, string[]>,
): Promise<{ rest: Record<string, number>; blocked: Record<string, string[]> }> {
  const { payload } = unwrap<{ rest: Record<string, number>; blocked: Record<string, string[]> }>(
    await post("/api/labels/convert/ratio_blocked", { selections }),
  );
  return payload;
}

export async function getLabelGraph(): Promise<LabelGraphData> {
  const { payload } = unwrap<LabelGraphData>(await get(`${PATH_GRAPH}?t=${Date.now()}`));
  return payload;
}

/** 换手率两式互算：权威在 algorithm/labels/utils/volume_convert.py，前端不持有公式。
 *  同 (from,to,值) 只请求一次（编辑同格反复改动时命中缓存）。 */
const TURNOVER_CACHE = new Map<string, number | null>();

export async function convertTurnover(
  from: "turnover_dod" | "turnover_ma5",
  to: "turnover_dod" | "turnover_ma5",
  value: number | null,
): Promise<number | null> {
  if (value === null) return null;
  const src = from === "turnover_dod" ? "dod" : "ma";
  const dst = to === "turnover_dod" ? "dod" : "ma";
  const key = `${src}:${dst}:${value}`;
  if (TURNOVER_CACHE.has(key)) return TURNOVER_CACHE.get(key) ?? null;
  const body = await get(`${PATH_CONVERT_TURNOVER}?src=${src}&dst=${dst}&v=${value}`);
  const out = (body as any)?.payload?.value ?? null;
  TURNOVER_CACHE.set(key, out);
  return out;
}

/** 保存标签定义；labels 缺省表示"只改 groups，标签保持现状" */
export async function saveLabelParams(data: {
  groups: LabelParamGroup[];
  labels?: LabelParamItem[];
  /** 分组注册表：随标签一起提交，保证 json 与下拉一致 */
  user_groups?: string[];
  /** 要显式移除的旧组名（改名 / 删组用；后端在并集之后剔除） */
  userGroupsRemove?: string[];
}): Promise<{ defVersion: string | null }> {
  const { userGroupsRemove, ...rest } = data;
  const body: Record<string, unknown> = { ...rest };
  if (userGroupsRemove && userGroupsRemove.length) body.user_groups_remove = userGroupsRemove;
  const { defVersion } = unwrap<void>(await post(PATH_PARAMS_SAVE, body));
  return { defVersion };
}

/** 只保存用户组注册表（分组层自己的保存，与标签保存无关） */
export async function saveUserGroups(names: string[]): Promise<{ defVersion: string | null }> {
  const { defVersion } = unwrap<void>(await post(PATH_PARAMS_SAVE, { user_groups: names }));
  return { defVersion };
}

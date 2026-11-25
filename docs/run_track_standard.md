# Marver 系统运行标准配置

一句话：**「正常」不是一种感觉，是九项判据全绿。** 只要有一项判为 ✗，就说明该归口出了问题，不再靠翻日志猜。

## 一、三层归口（不许交叉）

| 层 | 管什么 | 产物 | 谁写 |
|---|---|---|---|
| `runs/` | 业务结果：算子失败、缺数据、图纸不通（含前端触发） | `data/runs/**` | 程序 |
| `run_track` | 系统侧：请求时序、系统异常台账、运行配置基线 | `data/run_track/{log.log,error.jsonl,runtime.json}` | 程序 + 人（唯一人工入口＝前端台账页 / `add`） |
| `doctor` | **判据本身**：此刻这套系统算不算正常 | `runtime.json` 的 `health` 段 | 人执行，程序算 |

判断顺序固定：先 `doctor` 定「系统是否正常」；系统绿了再谈业务失败；业务失败一律去看 `runs`，不写台账。

## 二、九项判据

`python -m infra.support.run_track doctor`

| # | 判据 | 通过条件 | 不通的含义 | 归口 |
|---|---|---|---|---|
| 1 | `py` | 解释器可运行 | 环境坏 | system |
| 2 | `entry` | 入口/端口/前端命令三项齐全 | 启动约定漂了 | system |
| 3 | `api.port` | 8899 可 connect | 后端没起 | system |
| 4 | `api.openapi` | `/openapi.json` 返回 paths > 0 | 路由注册失败（典型：ImportError） | system |
| 5 | `api.routes` | 线上路径数 ≥ 快照路径数 | 代码里加了路由但没生效，或快照过期 | config |
| 6 | `api.track` | `GET /api/log` 返回 `status:success` | 台账接口挂了（典型：注解解析 422） | system |
| 7 | `web.port` | 5173 可 connect | 前端 dev 没起 | system |
| 8 | `params` | `params_config.json` 存在且 groups>0 | 参数快照没导，算子会缺输入 | config |
| 9 | `tables` | 快照里 `tables` 非空 | DB 连不上 / 查询解析不到表 | config |

输出末尾给 `HEALTH: PASS|FAIL` 与「归口：system, config」——**归口决定谁去修，不决定谁去记**。

## 三、错误入口（按能不能被机器看到分类）

| 错误源 | 自动入台账 | 入口 |
|---|---|---|
| Python 崩溃（`python -m`） | ✅ | `sys.excepthook` / `threading.excepthook` |
| tsc / 构建失败 | ✅（分层批量） | `ingest --file` 或 `run -- <cmd>`，按 `error TSxxxx` 分组 |
| Vite dev（解析/插件） | ✅ | `vite.config.ts` 内联插件包 `logger.error`，连同 `opts.error.stack` 上报 |
| API 5xx 打到前端 | ✅ | `http.ts` 统一出口 → `POST /api/log` |
| **前端运行时异常**（白屏、组件炸） | ❌ 待接 | 下一步：`window.onerror` + `unhandledrejection` → `POST /api/log` |
| **启动期配置错误**（端口占用、别名错、快照缺） | ❌ 不该进台账 | 走 `doctor`：这类是「配置没对齐」，不是「异常」 |

两条原则：

1. **能被机器看到的，才自动记；看不到的，人贴一条。** 不给异常分门别类打标签——人脑理不清的分类，系统再强也用不起来。
2. **同一根因只占一条。** tsc 一类按错误码分组，Vite 一类按插件分组，靠 `sig` 聚合；不逐行刷屏。

## 四、日常三条命令

```bash
# 1. 启动/改完代码先体检（全绿再干活）
python -m infra.support.run_track doctor

# 2. 配置有变动时重打基线，看漂移
python -m infra.support.run_track snapshot && python -m infra.support.run_track diff

# 3. 台账里有没有重复踩的坑
python -m infra.support.run_track top -n 5
```

`doctor --save` 会把这次的判据结果写进 `runtime.json` 的 `health` 段，和 `stable` 基线放在一起——**同一份文件里既有「配置长什么样」，也有「此刻是否健康」**，不需要再开第五个文件。

> （注：部分内容由豆包 AI 生成）
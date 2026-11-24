"""
patch_check_plan.py —— 一次性修 processing/workflow.py 的 check_plan

三处改动：
1) INIT_FIELDS 扩到源数据字段（避免把行情列误判成"上游缺字段"）
2) depend_on 允许写算子名：先看它是否在上游，再按字段名比对
3) 参数判定读节点 params（原来读的是节点对象本身，永远读不到）+ 有默认值不算未设值

跑法：cd /Users/Roni/Desktop/Marver && python3 patch_check_plan.py
"""
import py_compile
import re
import shutil
from pathlib import Path

PATH = Path("processing/workflow.py")
if not PATH.exists():
    raise SystemExit("找不到 processing/workflow.py，确认在仓库根目录执行")

src = PATH.read_text(encoding="utf-8")
shutil.copyfile(PATH, PATH.with_name("workflow.py.bak"))

report = []


def _line_start(s: str, idx: int) -> int:
    return s.rfind("\n", 0, idx) + 1


def _line_end(s: str, idx: int) -> int:
    j = s.find("\n", idx)
    return len(s) if j == -1 else j + 1


def indent_block(block: str, ind: str) -> str:
    return "\n".join(ind + ln if ln.strip() else ln for ln in block.splitlines())


# ---------- 1) INIT_FIELDS ----------
new_init = 'INIT_FIELDS = {"code", "df", "open", "high", "low", "close", "volume", "amount"}'
m = re.search(r"INIT_FIELDS\s*=\s*\{[^}]*\}", src)
if m:
    src = src[:m.start()] + new_init + src[m.end():]
    report.append("INIT_FIELDS 已扩展")
else:
    report.append("!! 未找到 INIT_FIELDS，跳过")

# ---------- 2) 参数字典：读 node.params ----------
m = re.search(r"^\s*given\s*=\s*\{\*\*base,\s*\*\*\(node_map\.get\(f\)\s*or\s*\{\}\)\}\s*$", src, re.M)
if m:
    ind = re.match(r"[ \t]*", m.group(0)).group(0)
    repl = (
        f'{ind}node = node_map.get(f) or {{}}\n'
        f'{ind}given = {{**base, **(node.get("params") or {{}})}}'
    )
    src = src[:m.start()] + repl + src[m.end():]
    report.append("参数来源改为 node.params")
else:
    report.append("!! 未找到 given = {{**base, **(node_map...)}，跳过")


# ---------- 3) 参数告警：有默认值不算未设值 ----------
m = re.search(r"^\s*if k in given:\s*$", src, re.M)
if m:
    s0 = _line_start(src, m.start())
    tail = src.find('未设值")', m.start())
    if tail != -1:
        s1 = _line_end(src, tail)
        ind = re.match(r"[ \t]*", src[s0:s1]).group(0)
        block = (
            'if given.get(k) is not None:\n'
            '    continue\n'
            'default = v.get("default") if isinstance(v, dict) else None\n'
            'if default is not None:\n'
            '    continue\n'
            'add("warn", f, "params", f"必要参数 {k} 未设值且无默认值")'
        )
        src = src[:s0] + indent_block(block, ind) + "\n" + src[s1:]
        report.append("参数告警改为「无值且无默认值」")
    else:
        report.append("!! 参数告警块找不到结尾，跳过")
else:
    report.append("!! 未找到 if k in given:，跳过")


# ---------- 4) 依赖校验：支持算子名 ----------
m = re.search(r"^\s*have: set\[str\] = set\(\)\s*$", src, re.M)
if m:
    s0 = _line_start(src, m.start())
    tail = src.find("上游缺字段", m.start())
    if tail != -1:
        s1 = _line_end(src, tail)
        # 函数体缩进：从 def check_plan 下一行取
        fn = src.find("def check_plan")
        body_line = src.find("\n", fn) + 1
        body_ind = re.match(r"[ \t]*", src[body_line:]).group(0)

        block = '''def _is_node_key(x):
    return bool((meta.get(x) or {}).get("is_node"))

def _emits(f):
    return set(((meta.get(f) or {}).get("contract") or {}).get("emit") or [])

for f in order:
    need = set(((meta.get(f) or {}).get("contract") or {}).get("depend_on") or [])
    need -= INIT_FIELDS
    ancs = ancestors(f)
    have = set()
    for a in ancs:
        have |= _emits(a)
    missing_funcs, missing_fields = [], []
    for item in sorted(need):
        if _is_node_key(item):
            if item not in ancs:
                missing_funcs.append(item)
        elif item not in have:
            missing_fields.append(item)
    if missing_funcs:
        add("error", f, "depend", f"缺少上游算子：{', '.join(missing_funcs)}")
    if missing_fields:
        add("error", f, "depend", f"上游缺字段：{', '.join(missing_fields)}")
'''
        src = src[:s0] + indent_block(block, body_ind) + src[s1:]
        report.append("依赖校验支持算子名")
    else:
        report.append("!! 依赖块找不到结尾，跳过")
else:
    report.append("!! 未找到 have: set[str] = set()，跳过")

PATH.write_text(src, encoding="utf-8")

print("--- 改动报告 ---")
for r in report:
    print(r)

py_compile.compile(str(PATH), doraise=True)
print("py_compile 通过；备份在 processing/workflow.py.bak")

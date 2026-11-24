"""
patch_depend_branch.py —— check_plan 依赖判定改三分支

现状问题：depend_on 写的是"本算子内部调用的纯函数名"（_evaluate_zone / _cum_return），
代码只用 is_node 判断，纯函数落到"字段名"分支，于是必然误报"上游缺字段"。

三分支：
  名字在 meta 且 is_node=True  → 必须在上游祖先，否则"缺少上游算子"
  名字在 meta 但 is_node=False → 纯函数，存在即通过
  名字不在 meta 也不在上游产出 → "未注册依赖"

跑法：cd /Users/Roni/Desktop/Marver && python3 patch_depend_branch.py
"""
import py_compile
import re
import shutil
from pathlib import Path

P = Path("processing/workflow.py")
if not P.exists():
    raise SystemExit("找不到 processing/workflow.py")

src = P.read_text(encoding="utf-8")
shutil.copyfile(P, P.with_suffix(".py.bak2"))

# 1) 计数器多一个 unknown
m = re.search(r"^\s*missing_funcs,\s*missing_fields\s*=\s*\[\],\s*\[\]\s*$", src, re.M)
if m:
    ind = re.match(r"[ \t]*", m.group(0)).group(0)
    src = src[:m.start()] + f"{ind}missing_funcs, missing_fields, missing_unknown = [], [], []" + src[m.end():]
    print("计数器已扩展")
else:
    print("!! 未找到 missing_funcs, missing_fields = [], []")

# 2) 分支 + 报错段整块替换
a = src.find("if _is_node_key(item):")
if a == -1:
    raise SystemExit("!! 未找到 if _is_node_key(item): —— 文件结构已变，停止")

line_a = src.rfind("\n", 0, a) + 1
ind = re.match(r"[ \t]*", src[line_a:]).group(0)

b = src.find('add("error", f, "depend", f"上游缺字段', a)
if b == -1:
    raise SystemExit("!! 未找到 上游缺字段 报错行 —— 停止")
end = src.find("\n", b) + 1

block = '''if item in meta:
    if _is_node_key(item) and item not in ancs:
        missing_funcs.append(item)
    # 纯函数（is_node=False）：存在于 registry 即视为满足
elif item not in have:
    missing_unknown.append(item)

if missing_funcs:
    add("error", f, "depend", f"缺少上游算子：{', '.join(missing_funcs)}")
if missing_unknown:
    add("error", f, "depend", f"未注册依赖：{', '.join(missing_unknown)}")
'''

def indent_block(text, i):
    return "\n".join(i + ln if ln.strip() else ln for ln in text.splitlines()) + "\n"

src = src[:line_a] + indent_block(block, ind) + src[end:]
P.write_text(src, encoding="utf-8")
py_compile.compile(str(P), doraise=True)
print("已替换依赖分支，py_compile 通过；备份 workflow.py.bak2")

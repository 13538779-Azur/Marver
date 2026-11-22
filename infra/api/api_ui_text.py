# -*- coding: utf-8 -*-
"""infra/api/api_ui_text.py —— uiText 唯一出口的读写接口

uiText.ts 是前端文字的唯一事实源。本接口只做两件事：
GET  /api/ui_text  解析源码 → JSON
POST /api/ui_text  接收 JSON → 按固定模板重渲染整份源码（原子写，留 .bak）
"""
from fastapi import APIRouter
from pathlib import Path
import re
import os
import shutil

router = APIRouter()

ROOT = Path(__file__).resolve().parents[2]
UI_TEXT = ROOT / "frontend" / "src" / "layouts" / "uiText.ts"


def _esc(v):
    return str(v).replace("\\", "\\\\").replace('"', '\\"')


def _block(src, name):
    m = re.search(r"\n  %s: \{\n(.*?)\n  \}," % name, src, re.S)
    return m.group(1) if m else ""


def _flat(block):
    return {k: v for k, v in re.findall(r'(\w+): "((?:[^"\\]|\\.)*)",', block)}


def _pages(block):
    out = {}
    for line in block.splitlines():
        m = re.match(r'\s+(\w+): \{ (.*) \},\s*$', line)
        if not m:
            continue
        k, body = m.group(1), m.group(2)
        f = dict(re.findall(r'(\w+): "((?:[^"\\]|\\.)*)"', body))
        out[k] = {key: f.get(key, "") for key in ("title", "subtitle", "subtitle2", "subtitle3", "describe")}
    return out


def read_text():
    if not UI_TEXT.exists():
        raise FileNotFoundError(str(UI_TEXT))
    src = UI_TEXT.read_text(encoding="utf-8")
    return {
        "menu": _flat(_block(src, "menu")),
        "nav": _flat(_block(src, "nav")),
        "pages": _pages(_block(src, "pages")),
        "board": _flat(_block(src, "board")),
        "tabs": _flat(_block(src, "tabs")),
    }


TEMPLATE = '''/**
 * uiText —— 全站文字的唯一出口
 * 本文件由「标题设置」页面写入，结构由后端模板固定，请勿手改结构
 * 三层：菜单（一级组名 / 二级项名）→ 页面（标题 + 副标题 + 备注）→ 页内局部文案
 */
export const uiText = {{
  /* ── 一级组名 ── */
  menu: {{
{menu}  }},

  /* ── 二级项名 ── */
  nav: {{
{nav}  }},

  /* ── 页面标题、副标题与备注（一页一条） ── */
  pages: {{
{pages}  }},

  /* ── 页内局部文案 ── */
  board: {{
{board}  }},
  tabs: {{
{tabs}  }},
}} as const;
'''


def _kv(d):
    return "".join('    %s: "%s",\n' % (k, _esc(v)) for k, v in (d or {}).items())


def render_text(t):
    pages = "".join(
        '    %s: { title: "%s", subtitle: "%s", subtitle2: "%s", subtitle3: "%s", describe: "%s" },\n'
        % (k, _esc(v.get("title", "")), _esc(v.get("subtitle", "")),
           _esc(v.get("subtitle2", "")), _esc(v.get("subtitle3", "")), _esc(v.get("describe", "")))
        for k, v in (t.get("pages") or {}).items()
    )
    return TEMPLATE.format(
        menu=_kv(t.get("menu")),
        nav=_kv(t.get("nav")),
        pages=pages,
        board=_kv(t.get("board")),
        tabs=_kv(t.get("tabs")),
    )


@router.get("/api/ui_text")
async def get_ui_text():
    try:
        return {"status": "success", "text": read_text()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/ui_text")
async def save_ui_text(body: dict):
    try:
        text = body.get("text")
        if not isinstance(text, dict):
            return {"status": "error", "msg": "缺失 text"}
        new = render_text(text)
        if UI_TEXT.exists():
            shutil.copyfile(UI_TEXT, UI_TEXT.with_suffix(".ts.bak"))
        tmp = UI_TEXT.with_suffix(".ts.tmp")
        tmp.write_text(new, encoding="utf-8")
        os.replace(tmp, UI_TEXT)
        return {"status": "success", "path": str(UI_TEXT)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

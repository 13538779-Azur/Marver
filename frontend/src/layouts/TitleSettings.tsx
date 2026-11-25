/**
 * layouts/TitleSettings.tsx —— 全站文字的唯一编辑页。
 *
 * 结构：按菜单顺序（menu.ts 的 MENU）自上而下列出，输入即所见，不做预览。
 *   一级组名 → 二级项名 → 页面标题 → 备注 → 副标题 1/2/3 → 路由（只读，仅作定位）
 *
 * 数据只有一个来源：hooks/useUiText（模块级单例 + 订阅）。
 * 改一个字：在这一页输入一次 → 点保存 → 结束。不再改任何代码文件。
 *
 * 不用管的事：没有本地草稿、没有 diff、没有右侧预览——输入框里的值就是渲染值。
 */
import { useState } from "react";
import { PageHeader } from "@/containers/PageHeader";
import { MENU } from "@/layouts/menu";
import { useUiText } from "@/hooks/useUiText";
import { TextInput, SaveButton, useToast } from "@/widgets";
import { CodeNote } from "../../main/config/typography";

const ROW = "grid grid-cols-[96px_1fr] items-center gap-3 py-1";

type PageText = { title: string; subtitle: string; subtitle2: string; subtitle3: string; describe: string };

const EMPTY: PageText = { title: "", subtitle: "", subtitle2: "", subtitle3: "", describe: "" };

export function TitleSettings() {
  const { showToast } = useToast();
  const text = useUiText();
  const [saving, setSaving] = useState(false);

  const setMenu = (key: string, val: string) =>
    text.update(t => ({ ...t, menu: { ...t.menu, [key]: val } }));

  const setNav = (key: string, val: string) =>
    text.update(t => ({ ...t, nav: { ...t.nav, [key]: val } }));

  const setPage = (key: string, field: keyof PageText, val: string) =>
    text.update(t => ({
      ...t,
      pages: { ...t.pages, [key]: { ...(t.pages[key] || EMPTY), [field]: val } },
    }));

  const save = async () => {
    setSaving(true);
    try {
      const r = await text.save();
      if (r?.status !== "success") throw new Error(r?.msg || "保存失败");
      showToast({ type: "success", title: "已保存", message: "文字已写入服务端模板" });
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e?.message || "未知错误" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <PageHeader page="titleSettings" />

      <div className="flex items-center justify-end">
        <SaveButton isDirty={text.dirty} saving={saving} onClick={save} text="保存" />
      </div>

      {MENU.map(g => (
        <section key={g.key} className="bg-card border border-border/50 rounded-lg p-4 space-y-3">
          <div className={ROW}>
            <CodeNote>一级组</CodeNote>
            <TextInput value={text.menu[g.key] || ""} onChange={v => setMenu(g.key, v)} placeholder="一级组名" />
          </div>

          {"items" in g &&
            g.items.map(it => {
              const page = text.pages[it.nav] || EMPTY;
              return (
                <div key={it.nav} className="pl-4 space-y-2 border-l border-border/40">
                  <div className={ROW}>
                    <CodeNote>菜单项</CodeNote>
                    <TextInput value={text.nav[it.nav] || ""} onChange={v => setNav(it.nav, v)} placeholder="二级项名" />
                  </div>

                  <div className={ROW}>
                    <CodeNote>页面标题</CodeNote>
                    <TextInput
                      className="type-subtitle"
                      value={page.title}
                      onChange={v => setPage(it.nav, "title", v)}
                      placeholder="页面标题"
                    />
                  </div>

                  <div className={ROW}>
                    <CodeNote>备注</CodeNote>
                    <TextInput value={page.describe} onChange={v => setPage(it.nav, "describe", v)} placeholder="页头下方一行说明" />
                  </div>

                  <div className={ROW}>
                    <CodeNote>副标题</CodeNote>
                    <div className="grid grid-cols-3 gap-2">
                      <TextInput className="type-subtitle" value={page.subtitle} onChange={v => setPage(it.nav, "subtitle", v)} placeholder="副标题 1" />
                      <TextInput className="type-subtitle" value={page.subtitle2} onChange={v => setPage(it.nav, "subtitle2", v)} placeholder="副标题 2" />
                      <TextInput className="type-subtitle" value={page.subtitle3} onChange={v => setPage(it.nav, "subtitle3", v)} placeholder="副标题 3" />
                    </div>
                  </div>

                  <div className="pt-1">
                    <CodeNote>{it.to}</CodeNote>
                  </div>
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}

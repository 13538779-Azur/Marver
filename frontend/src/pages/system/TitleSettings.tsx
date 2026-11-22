/**
 * 标题设置 —— uiText 的唯一编辑入口
 * 写入落到 frontend/src/layouts/uiText.ts（后端按固定模板重渲染）
 */
import { useEffect, useState } from "react";
import { PageHeader } from "@/containers/PageHeader";
import { uiText } from "@/layouts/uiText";
import { SubTitle, CodeNote } from "../../../main/config/typography";
import { TextInput, SaveButton, useToast } from "@/widgets";
import { serviceUiText, type UiTextPage, type UiTextPayload } from "@/services/serviceUiText";

const ROW = "grid grid-cols-[140px_1fr] items-center gap-3 py-1";

export function TitleSettings() {
  const { showToast } = useToast();
  const [text, setText] = useState<UiTextPayload | null>(null);
  const [loaded, setLoaded] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = !!text && JSON.stringify(text) !== loaded;

  useEffect(() => {
    (async () => {
      try {
        const t = await serviceUiText.fetch();
        setText(t);
        setLoaded(JSON.stringify(t));
      } catch (e: any) {
        showToast({ type: "error", title: "读取失败", message: e.message });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    if (!text) return;
    setSaving(true);
    try {
      const r = await serviceUiText.save(text);
      if (r.status !== "success") throw new Error(r.msg || "保存失败");
      setLoaded(JSON.stringify(text));
      showToast({ type: "success", title: "已写入 uiText.ts" });
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e.message });
    } finally {
      setSaving(false);
    }
  };

  const setField = (sec: "menu" | "nav", key: string, val: string) =>
    setText(t => (t ? { ...t, [sec]: { ...t[sec], [key]: val } } : t));

  const setPageField = (key: string, field: keyof UiTextPage, val: string) =>
    setText(t =>
      t ? { ...t, pages: { ...t.pages, [key]: { ...t.pages[key], [field]: val } } } : t
    );

  return (
    <div className="page">
      <PageHeader
        title={uiText.pages.titleSettings.title}
        describe={uiText.pages.titleSettings.describe}
      />

      <div className="page-bar">
        <div className="pb-1 flex items-center min-h-[36px]">
          <SaveButton isDirty={dirty} saving={saving} onClick={save} />
        </div>
      </div>

      {!text ? (
        <div className="card p-4 type-body text-muted-foreground">读取中…</div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="card p-4">
            <SubTitle className="mb-3">一级菜单</SubTitle>
            {Object.entries(text.menu).map(([k, v]) => (
              <div key={k} className={ROW}>
                <CodeNote>{k}</CodeNote>
                <TextInput className="type-subtitle" value={v} onChange={s => setField("menu", k, s)} />
              </div>
            ))}
          </div>

          <div className="card p-4">
            <SubTitle className="mb-3">二级菜单</SubTitle>
            {Object.entries(text.nav).map(([k, v]) => (
              <div key={k} className={ROW}>
                <CodeNote>{k}</CodeNote>
                <TextInput className="type-subtitle" value={v} onChange={s => setField("nav", k, s)} />
              </div>
            ))}
          </div>

          <div className="card p-4">
            <SubTitle className="mb-3">页面文案</SubTitle>
            {Object.entries(text.pages).map(([k, v]) => (
              <div
                key={k}
                className="grid grid-cols-[140px_1fr] items-start gap-3 py-2 border-b border-border/30 last:border-0"
              >
                <CodeNote className="pt-2">{k}</CodeNote>
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    <TextInput className="type-subtitle" value={v.title} onChange={s => setPageField(k, "title", s)} placeholder="页面" />
                    <TextInput value={v.describe} onChange={s => setPageField(k, "describe", s)} placeholder="备注" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <TextInput className="type-subtitle" value={v.subtitle} onChange={s => setPageField(k, "subtitle", s)} placeholder="副标题 1" />
                    <TextInput className="type-subtitle" value={v.subtitle2} onChange={s => setPageField(k, "subtitle2", s)} placeholder="副标题 2" />
                    <TextInput className="type-subtitle" value={v.subtitle3} onChange={s => setPageField(k, "subtitle3", s)} placeholder="副标题 3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

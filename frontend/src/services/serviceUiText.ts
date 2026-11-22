// frontend/src/services/serviceUiText.ts
// 只与后端打交道：读写 uiText.ts。不含前端交互状态。
const BASE_URL = "/api";

export type UiTextFlat = Record<string, string>;
export type UiTextPage = { title: string; subtitle: string; subtitle2: string; subtitle3: string; describe: string };
export type UiTextPayload = {
  menu: UiTextFlat;
  nav: UiTextFlat;
  pages: Record<string, UiTextPage>;
  board: UiTextFlat;
  tabs: UiTextFlat;
};

export const serviceUiText = {
  fetch: async (): Promise<UiTextPayload> => {
    const res = await fetch(`${BASE_URL}/ui_text?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const d = await res.json();
    if (d.status !== "success") throw new Error(d.msg || "读取失败");
    return d.text;
  },
  save: async (text: UiTextPayload) => {
    const res = await fetch(`${BASE_URL}/ui_text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
};

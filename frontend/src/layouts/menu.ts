/**
 * layouts/menu.ts —— 菜单结构的唯一来源。
 *
 * 只存结构，不存文字：组 key、项的 nav key、路由、图标。
 * 文字一律来自 useUiText()（menu[组key] / nav[项key]）。
 * Layout 与 TitleSettings 都读这里，禁止任何一处再抄一份菜单。
 *
 * 不变量：nav key 与 pages key 一一对应（同一页同名的三个字：菜单项名 / 页面标题 / 备注）。
 * 因此编辑页按下表排列时，每个项直接对应 pages[nav] 的三段文字。
 */
import { Play, Tags, FolderTree, Settings, type LucideIcon } from "lucide-react";

export type MenuItem = {
  to: string;        // 路由
  nav: string;       // nav key，同时是 pages key
};

export type MenuGroup = {
  key: string;       // menu key
  icon: LucideIcon;
  items: MenuItem[];
};

export const MENU: MenuGroup[] = [
  {
    key: "run",
    icon: Play,
    items: [
      { to: "/run/processing", nav: "processing" },
      { to: "/run/workflow", nav: "workflow" },
    ],
  },
  {
    key: "config",
    icon: Tags,
    items: [
      { to: "/labels/define", nav: "labelDefine" },
      { to: "/labels/edit", nav: "labelEdit" },
    ],
  },
  {
    key: "asset",
    icon: FolderTree,
    items: [
      { to: "/architect-tree", nav: "arch" },
      { to: "/settings/asset-rebuild", nav: "board" },
    ],
  },
  {
    key: "other",
    icon: Settings,
    items: [
      { to: "/settings/sync", nav: "sync" },
      { to: "/settings/track-log", nav: "trackLog" },
      { to: "/settings/title-settings", nav: "titleSettings" },
    ],
  },
];

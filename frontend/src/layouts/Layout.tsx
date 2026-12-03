import { Button } from "@/widgets";
import { Link, Outlet, useLocation } from "react-router-dom";

import { ChevronLeft, ChevronRight, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { cn } from "@/utils/utils";
import { GROUPS, PAGES } from "@/registry/pageRegistry";
import { MarverLogo } from "@/components/MarverLogo";

export function Layout({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const navItems = GROUPS.map(g => ({
    key: g.key,
    group: g.name,
    icon: g.icon,
    items: Object.entries(PAGES)
      .filter(([, p]) => p.group === g.key)
      .map(([key, p]) => ({ key, to: p.route, label: p.nav })),
  }));

  return (
    <div className={`flex h-screen bg-background text-foreground transition-all duration-300 ${isDark ? "dark" : ""}`}>
      <div className={cn(
        "border-r border-border/50 bg-card flex flex-col hidden md:flex transition-all duration-200 relative shrink-0",
        collapsed ? "w-sidebar-collapsed" : "w-sidebar"
      )}>
        <div className={cn("h-16 flex items-center border-b border-border/50", collapsed ? "justify-center" : "px-block")}>
          <span className="item-title flex items-center gap-text">
            <MarverLogo size={28} />
            {!collapsed && <span>Marver_V2</span>}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto py-lg px-md space-y-md">
          {navItems.map(group => (
            <div key={group.key} className="w-full">
              {!collapsed && (
                <span className="nav-primary mt-micro mb-text grid grid-cols-[18px_1fr] items-center gap-md px-text">
                  <group.icon className="w-(--icon) h-(--icon) shrink-0" />
                  <span>{group.group}</span>
                </span>
              )}

              <div className="flex flex-col space-y-micro">
                {group.items.map(item => {
                  const active = location.pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.key}
                      to={item.to}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "grid grid-cols-[18px_1fr] items-center gap-md rounded-lg text-fg-2 p-text hover transition-colors",
                        active ? "picked" : ""
                      )}
                    >
                      {!collapsed && (
                        <span className="nav-secondary col-start-2">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-md border-t border-border/50 flex items-center justify-between">
          {!collapsed && (
            <Button
              variant="ghost"
              className="rounded-lg text-fg-2 p-text hover transition-colors"
              onClick={() => setIsDark(!isDark)}
              icon={isDark ? <Sun className="w-(--icon) h-(--icon) shrink-0" /> : <Moon className="w-(--icon) h-(--icon) shrink-0" />}
              aria-label="切换明暗"
            />
          )}
          <Button
            variant="ghost"
            className="card-slot card-slot--pad hover transition-colors mx-auto"
            onClick={() => setCollapsed(!collapsed)}
            icon={collapsed ? <ChevronRight className="w-(--icon) h-(--icon) shrink-0" /> : <ChevronLeft className="w-(--icon) h-(--icon) shrink-0" />}
            aria-label="折叠或展开侧栏"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {children || <Outlet />}
      </div>
    </div>
  );
}

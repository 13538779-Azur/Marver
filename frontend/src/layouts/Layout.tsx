import { Link, Outlet, useLocation } from "react-router-dom";
import { NavPrimary, NavSecondary } from "../../main/config/typography";
import { Activity, Settings, ChevronLeft, ChevronRight, Moon, Sun, Play, Tags, FolderTree } from "lucide-react";
import { useState } from "react";
import { cn } from "@/utils/utils";
import { uiText } from "./uiText";

export function Layout({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(true);

const navItems = [
    {
      group: uiText.menu.run,
      icon: Play,
      items: [
        { to: "/run/sample_process", label: uiText.nav.sampleProcess },
        { to: "/run/work-order", label: uiText.nav.workOrder }
      ]
    },
    {
      group: uiText.menu.config,
      icon: Tags,
      items: [
        { to: "/labels/params", label: uiText.nav.labelParams },
        { to: "/labels/editor", label: uiText.nav.labelEditor }
      ]
    },
    {
      group: uiText.menu.asset,
      icon: FolderTree,
      items: [
        { to: "/architect-tree", label: uiText.nav.arch },
        { to: "/settings/asset-rebuild", label: uiText.nav.board }
      ]
    },
    {
      group: uiText.menu.other,
      icon: Settings,
      items: [
        { to: "/settings/sync", label: uiText.nav.sync },
        { to: "/settings/frontend-combo", label: uiText.nav.frontendCombo },
        { to: "/settings/title-settings", label: uiText.nav.titleSettings }
      ]
    }
  ];

  return (
    <div className={`flex h-screen bg-background text-foreground transition-all duration-300 ${isDark ? "dark" : ""}`}>
      <div className={cn(
        "border-r border-border/50 bg-card flex flex-col hidden md:flex transition-all duration-200 relative shrink-0",
        collapsed ? "w-[60px]" : "w-48"
      )}>
        <div className={cn("h-16 flex items-center border-b border-border/50", collapsed ? "justify-center" : "px-5")}>
          <span className="type-item-title flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center shrink-0">
               <Activity className="icon" />
            </div>
            {!collapsed && <span>Marver_V2</span>}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-3 space-y-3">
          {navItems.map(group => (
            <div key={group.group} className="w-full">
              {!collapsed && (
                <NavPrimary className="mt-1 mb-2 grid grid-cols-[18px_1fr] items-center gap-3 px-2">
                  <group.icon className="icon shrink-0" />
                  <span>{group.group}</span>
                </NavPrimary>
              )}
              
              <div className="flex flex-col space-y-1">
                {group.items.map(item => {
                  const active = location.pathname.startsWith(item.to);
                  return (
                    <Link 
                      key={item.label}       
                      to={item.to} 
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "grid grid-cols-[18px_1fr] items-center gap-3 py-2 px-2 card-slot hover transition-colors",
                        active 
                          ? "selected" 
                          : ""
                      )}
                    >
                      {!collapsed && (
                        <NavSecondary className="col-start-2">{item.label}</NavSecondary>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-border/50 flex items-center justify-between">
          {!collapsed && (
            <button onClick={() => setIsDark(!isDark)} className="p-2 text-muted-foreground card-slot hover transition-colors">
              {isDark ? <Sun className="icon" /> : <Moon className="icon" />}
            </button>
          )}
          <button onClick={() => setCollapsed(!collapsed)} className="p-2 text-muted-foreground card-slot hover transition-colors mx-auto">
            {collapsed ? <ChevronRight className="icon" /> : <ChevronLeft className="icon" />}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {children || <Outlet />}
      </div>
    </div>
  );
}
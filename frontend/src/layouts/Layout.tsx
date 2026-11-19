import { Link, Outlet, useLocation } from "react-router-dom";
import { SubTitle } from "../../main/config/typography";
import { Activity, Settings, ChevronLeft, ChevronRight, Moon, Sun, Play, Tags } from "lucide-react";
import { useState } from "react";
import { cn } from "@/utils/utils";
import { uiText } from "./uiText";

export function Layout({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const navItems = [
    {
      group: "运行中心",
      icon: Play,
      items: [
        { to: "/run/sample_process", label: "前测研究" },
        { to: "/run/work-order", label: "工单配置" }
      ]
    },
    {
      group: "标签管理",
      icon: Tags,
      items: [
        { to: "/labels/params", label: "阈值设置" },
        { to: "/labels/editor", label: "标签编辑" }, 
      ]
    },
    {
      group: "系统设置",
      icon: Settings,
      items: [
        { to: "/settings/sync", label: "数据导入" },
        { to: "/settings/asset-registry", label: "数据资产" },
        { to: "/settings/asset-rebuild", label: "资产重构" },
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
          <span className="font-bold text-xs text-foreground flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-blue-500 flex items-center justify-center shrink-0">
               <Activity className="w-4 h-4 text-primary-foreground" />
            </div>
            {!collapsed && <span>Marver_V2</span>}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-3 space-y-8">
          {navItems.map(group => (
            <div key={group.group} className="w-full">
              {!collapsed && (
                <SubTitle className="mb-2 flex items-center gap-3 px-2">
                  <group.icon className="w-[18px] h-[18px] text-foreground shrink-0" />
                  <span>{group.group}</span>
                </SubTitle>
              )}
              
              <div className="flex flex-col space-y-1">
                {group.items.map(item => {
                  const active = location.pathname.startsWith(item.to);
                  return (
                    <Link 
                      key={item.to} 
                      to={item.to} 
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center py-2 px-2 rounded-md text-sm transition-colors",
                        active 
                          ? "bg-primary/10 text-primary font-medium" 
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      {!collapsed && (
                        <span className="pl-[30px]">{item.label}</span>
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
            <button onClick={() => setIsDark(!isDark)} className="p-2 text-muted-foreground hover:bg-muted rounded-md transition-colors">
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}
          <button onClick={() => setCollapsed(!collapsed)} className="p-2 text-muted-foreground hover:bg-muted rounded-md transition-colors mx-auto">
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {children || <Outlet />}
      </div>
    </div>
  );
}
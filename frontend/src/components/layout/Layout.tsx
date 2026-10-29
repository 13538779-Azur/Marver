import { Link, Outlet, useLocation } from "react-router-dom";
import { Activity, Settings, Layers, ChevronLeft, ChevronRight, Moon, Sun, Play, Network } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const navItems = [
    {
      group: "运行中心",
      icon: Play,
      items: [{ to: "/sample_process", label: "前测研究" }]
    },
    {
      group: "参数配置",
      icon: Layers,
      items: [
        { to: "/params/work-order", label: "工单配置" },
        { to: "/params/global", label: "全局评价" },
        { to: "/params/behavior-tags", label: "标签管理" },
        { to: "/params/macro-tags", label: "基础评价" },
      ]
    },
    {
      group: "知识图谱",
      icon: Network,
      items: [
        { to: "/graph_test", label: "图谱测试" },
      ]
    },
    {
      group: "系统设置",
      icon: Settings,
      items: [
        { to: "/settings/sync", label: "数据导入" },
      ]
    }
  ];

  return (
    <div className={`flex h-screen bg-background text-foreground transition-all duration-300 ${isDark ? "dark" : ""}`}>
      {/* 侧边栏：宽度 192px (w-48)，折叠时收窄 */}
      <div className={cn(
        "border-r border-border/50 bg-card flex flex-col hidden md:flex transition-all duration-200 relative shrink-0",
        collapsed ? "w-[60px]" : "w-48"
      )}>
        
        {/* Logo 区域 */}
        <div className={cn("h-16 flex items-center border-b border-border/50", collapsed ? "justify-center" : "px-5")}>
          <span className="font-bold text-[16px] text-foreground flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-blue-500 flex items-center justify-center shrink-0">
               <Activity className="w-4 h-4 text-white" />
            </div>
            {!collapsed && <span>Marver_V2</span>}
          </span>
        </div>

        {/* 菜单滚动区 */}
        <div className="flex-1 overflow-y-auto py-6 px-3 space-y-8">
          {navItems.map(group => (
            <div key={group.group} className="w-full">
              
              {/* 一级菜单：左对齐，白色，字号 15px */}
              {!collapsed && (
                <h3 className="text-[15px] font-bold text-white mb-2 flex items-center gap-3 px-2">
                  <group.icon className="w-[18px] h-[18px] text-white shrink-0" />
                  <span>{group.group}</span>
                </h3>
              )}
              
              {/* 二级菜单：行距用 space-y-1 控制 */}
              <div className="flex flex-col space-y-1">
                {group.items.map(item => {
                  const active = location.pathname.startsWith(item.to);
                  return (
                    <Link 
                      key={item.to} 
                      to={item.to} 
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center py-2 px-2 rounded-md text-[14px] transition-colors",
                        active 
                          ? "bg-primary/10 text-primary font-medium" 
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      {!collapsed && (
                        /* 缩进 26px 对齐一级菜单文字 (18px图标 + 8px间距) */
                        <span className="pl-[30px]">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* 底部控制区 */}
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

      {/* 主内容区 */}
      <div className="flex-1 overflow-y-auto">
        {children || <Outlet />}
      </div>
    </div>
  );
}

import { Link, Outlet, useLocation } from "react-router-dom";
import { Activity, Settings, Layers, Star, ChevronLeft, ChevronRight, Moon, Sun } from "lucide-react";
import { useState } from "react";

export function Layout({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const navItems = [
    {
      group: "策略中心",
      icon: Star, // 一级菜单图标
      items: [
        { to: "/strategy/sample-input", label: "前测研究" }, // 二级菜单无图标
      ]
    },
    {
      group: "参数配置",
      icon: Layers,
      items: [
        { to: "/params/work-order", label: "工单配置" },
        { to: "/params/behavior-tags", label: "标签管理" },
        { to: "/params/global", label: "全局参数" },
      ]
    },
    {
      group: "系统设置",
      icon: Settings,
      items: [
        { to: "/settings", label: "系统设置" },
      ]
    }
  ];

  return (
    <div className={`flex h-screen bg-background text-foreground transition-all duration-300 ${isDark ? "dark" : ""}`}>
      {/* 侧边栏 */}
      <div className={`${collapsed ? "w-[70px]" : "w-[240px]"} border-r border-border/50 bg-card flex flex-col hidden md:flex transition-all duration-300 relative`}>
        
        {/* Logo 区域 (基准: 16px) */}
        <div className={`h-16 flex items-center border-b border-border/50 ${collapsed ? "justify-center" : "px-6"}`}>
          <span className="font-bold text-[16px] text-foreground flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-blue-500 flex items-center justify-center shrink-0">
               <Activity className="w-4 h-4 text-white" />
            </div>
            {!collapsed && <span>Marver_V2</span>}
          </span>
        </div>

        {/* 菜单区域 */}
        <div className="flex-1 overflow-y-auto py-6 px-3 space-y-8">
          {navItems.map(group => (
            <div key={group.group}>
              {!collapsed && (
                <h3 className="text-[18px] font-bold text-white mb-3 tracking-wide flex items-center justify-center gap-2">
                  {/* 图标在一级菜单文字之前 */}
                  <group.icon className="w-4 h-4 text-white" />
                  {group.group}
                </h3>
              )}
              <div className="space-y-1">
                {group.items.map(item => {
                  const active = location.pathname.startsWith(item.to);
                  return (
                    <Link 
                      key={item.to} 
                      to={item.to} 
                      title={collapsed ? item.label : undefined}
                      className={`flex items-center justify-center py-2.5 rounded-md text-[16px] transition-colors ${
                        active 
                          ? "bg-primary/10 text-primary font-medium" 
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      } ${collapsed ? "justify-center" : ""}`}
                    >
                      {/* 二级菜单去掉图标，只保留文字 */}
                      {!collapsed && (
                        <div className="flex items-center gap-2">
                           {/* 占位符：宽度 16px 高度 16px，与图标一致，gap-2 保持间距一致 */}
                           <div className="w-4 h-4 opacity-0 shrink-0" /> 
                           <span>{item.label}</span>
                        </div>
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

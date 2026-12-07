/**
 * Strategies.tsx —— 策略中心（占位）
 *
 * role: 策略中心页面入口，当前只占位，等业务定义后填内容
 * not_do: 不含业务逻辑、不发请求
 * surface: Strategies —— 由 registry/pageRegistry.ts 的 PAGES.Strategies 挂载
 */
import { Page } from "@/containers/Page";

export function Strategies() {
  return (
    <Page page="Strategies">
      <div className="sans-note">待开发</div>
    </Page>
  );
}

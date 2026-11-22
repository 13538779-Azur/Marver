/**
 * 前端组合（占位）—— 组件画布的正式入口，画布本体待建
 */
import { PageHeader } from "@/containers/PageHeader";
import { uiText } from "@/layouts/uiText";

export function FrontendCombo() {
  return (
    <div className="page">
      <PageHeader
        title={uiText.pages.frontendCombo.title}
        describe={uiText.pages.frontendCombo.describe}
      />
      <div className="card p-4 text-muted-foreground type-body">待建</div>
    </div>
  );
}

/**
 * hooks/containers/ — 通用逻辑容器（契约文件，非模块）
 *
 * 收：无业务名词的生命周期模式 —— useEditingLifecycle、useSaveFlow、useToast(迁居后)
 * 不收：业务 hooks（useAssets、useGitLogs…）→ 住 hooks/ 顶层
 * 不收：任何 UI（哪怕一行 JSX）→ 住 widgets/
 *
 * 命名：use<Pattern>.ts；Pattern = 任何页面都能认领的通用行为，禁止业务名词
 *
 * 用例（首户落地后改为真 import，由 tsc 看守不过时）：
 *   const { isEditing, begin, apply, cancel } = useEditingLifecycle({ onSave })
 */
export {};

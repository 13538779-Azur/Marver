# 页面: /run/workflow   文件目录: pages/work_flow/WorkFlow.ts
# 布局: .page → PageHeader(uiText.pages.workflow) → PlanBar → 画布区(flex-1) → CheckReport
  
 `<PageHeader>`  
（PageHeader的标准行距）
 `<下拉（选择工单）>`          `<存储工单>` `<静态校验>`   (标准按钮一行，带反馈) 
（显示）已选择的工单
———————————（标准分隔线）—————————————
       ———————————————————————————
     ｜                                                                                              ｜
可 ｜                                                                                              ｜节
选 ｜                                                                                              ｜点
节 ｜                                 DAG画布                                              ｜参
点 ｜                                                                                              ｜数
     ｜                                                                                              ｜
     ｜                                                                                              ｜
      ———————————————————————————
 ———————————（标准分隔线）—————————————    
  `<静态测试反馈区>`  
                                                                                               
# 其他：
Dag画布：
- 使用标准圆角令牌
- 能否让增加的节点显示正常大小（现在默认值太大）
- 左侧Drawer，鼠标悬停展开；右侧点击节点展开（不用改）
- 其他不用修改
组件: PlanBar(plans/planName/dirty/saving/checking/counts + 5 回调)

不要: 硬编码色值 / 原生 select / 页面内 fetch（除 hook）

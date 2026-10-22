### 重整 Strategies 目录：干掉 common/pipeline，新建 params/contracts
### 将 params_control 移入 params，adapter_qlib 移入 contracts，主流程移入根目录
### 修复所有内部 import 路径，并将 evaluate_basic 内联

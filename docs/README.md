# arch —— 架构规则层

**规则 > 用例。规则可以优化，但不能缺失，也不能反复调整。**

## 目录

```
arch/
├─ schema/           规则（机器可读，唯一事实源）
│  ├─ category.schema.yaml    三轴分类
│  ├─ id.schema.yaml          id 生成规则
│  ├─ operator.schema.yaml    算子契约字段
│  ├─ function.schema.yaml    通用函数契约字段
│  └─ groups.yaml             分组登记表
├─ rules/
│  └─ rules.yaml              规则登记表（未定稿也要登记，status: pending）
└─ tools/
   ├─ contract_id.py          id 生成唯一实现
   └─ validate.py             自动校验
```

## 三条不可动的规矩

1. **id 由系统分配**：`n + sha1(函数名)[:10]`。人不得手写；文件出现 `id` / `owner_file` / `node_key` 一律判"多余"。
2. **契约无分支**：契约里不得出现条件表达；可选性用 `required: false`，规则用 `rules.ref` 引用。
3. **规则可优化不可缺失**：未定稿的规则必须在 `rules.yaml` 登记为 `pending`，校验器会告警，不允许沉默。

## 五种 kind

| kind | 输出 | 分支 | decision |
|---|---|---|---|
| calculate | 派生字段 | 禁止 | 禁 |
| operate | 动作结果 | 仅守卫 | 禁 |
| verify | decision | 允许 | 必填 |
| evaluate | 分值/等级 | 禁止 | 禁 |
| classify | 标签 | 禁止 | 禁 |

## 校验层级

- L0 schema 自检
- L1 实例 ↔ schema（读 `__contract__`）
- L2 id 派生与唯一性
- L3 规则引用可解析（pending 告警）

错误语言固定四类：**缺失 / 多余 / 冲突 / 越界**。

## 运行

```bash
python3 arch/tools/validate.py
```

## 契约块位置

不另设 yaml 边车。契约直接写进实现文件：

```python
__contract__ = { ... }        # 纯字面量，可被 AST 读取
@declarer(__contract__)       # 装饰器绑定，导入即分配 id
def your_function_name(context, params): ...
```

模板文件以 `_` 开头且装饰器保持注释，校验器自动跳过，永不登记。

> （注：部分内容由豆包 AI 生成）
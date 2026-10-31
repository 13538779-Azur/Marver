import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import pandas as pd
import namidb
from Infra.core import loader

# 引入各步骤算子 (注意 D1 还在 R3 里)
from Factory.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
from Factory.R3_Logic_Branches.V_Reversal.step02_find_d1 import step02_find_d1
from Factory.R2_Mark_Anchors.step05_find_d5 import step05_find_d5

code = '600721'
print(f"=== 1. 正在计算 {code} 的锚点 ===")

# 拉取数据
df = loader.query(f"SELECT 日期, 最高, 最低, 收盘, MA60, 换手率TR FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
df['日期'] = pd.to_datetime(df['日期'])
df = df.reset_index(drop=True)

# 构造 context
context = {'df': df, 'features': {}}

# 跑 step01
context['features'].update(step01_find_d0(context, {})['features'])
# 跑 step02
context['features'].update(step02_find_d1(context, {})['features'])
# 跑 step05
context['features'].update(step05_find_d5(context, {})['features'])

print(f"D0: {context['features'].get('d0_date')} | D1: {context['features'].get('d1_date')} | D5: {context['features'].get('d5_date')}")
print(f"大类: {context['features'].get('main_class')}")

print(f"\n=== 2. 写入 NamiDB 并进行图查询 ===")
db = namidb.Client('memory://demo')

# 1. 创建股票节点
db.cypher(f"CREATE (s:Stock {{code: '{code}', main_class: '{context['features'].get('main_class')}'}})")

# 2. 创建锚点节点并建立关系
def create_anchor_node(anchor_type, date_key):
    date_val = context['features'].get(date_key)
    if date_val:
        db.cypher(f"""
            MATCH (s:Stock {{code: '{code}'}})
            CREATE (d:{anchor_type} {{date: '{date_val}'}})
            CREATE (s)-[:HAS_{anchor_type.upper()}]->(d)
        """)

create_anchor_node("D0", "d0_date")
create_anchor_node("D1", "d1_date")
create_anchor_node("D5", "d5_date")

# 3. 查询图谱
result = db.cypher(f"""
    MATCH (s:Stock {{code: '{code}'}})-[r]->(d)
    RETURN s.code AS stock, type(r) AS relation, d.date AS date
""")

# 4. 打印结果
print("图谱查询结果：")
for row in result.rows():
    print(f"  {row['stock']} --[{row['relation']}]--> {row['date']}")

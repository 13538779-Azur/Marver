### SampleInput.tsx 动态加载工单列表
### 1. 新增 State:
const [workOrderList, setWorkOrderList] = useState<any[]>([]);
const [strategyId, setStrategyId] = useState("");

### 2. 新增 useEffect 拉取列表:
fetch("/api/work_orders").then(...) 

### 3. 替换 select 渲染:
              <select 
                value={strategyId} 
                onChange={(e) => setStrategyId(e.target.value)}
                className="text-[14px] font-semibold text-primary bg-transparent border-none focus:outline-none h-7"
              >
                {workOrderList.map(order => (
                  <option key={order.name} value={order.name}>{order.name}</option>
                ))}
              </select>
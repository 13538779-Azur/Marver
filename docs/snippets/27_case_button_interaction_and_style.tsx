### SampleInput.tsx 优化收藏按钮逻辑与输入框底部线条
1. 新增 isCollected 状态并在 useEffect 中查询。
2. handleSaveCase 支持根据状态发 POST 或 DELETE。
3. 按钮颜色随状态切换。
4. 输入框底部统一改为 border-border/50 细线。

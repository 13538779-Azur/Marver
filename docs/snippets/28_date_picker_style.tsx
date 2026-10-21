### SampleInput.tsx 日期选择器样式调整
### 将带有完整边框的 rounded-lg 样式替换为底部细线样式
className={`flex items-center justify-between w-full h-[42px] cursor-pointer px-1 bg-transparent border-b border-border/50 text-[16px] font-mono text-foreground hover:border-primary transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
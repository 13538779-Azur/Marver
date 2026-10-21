### SampleInput.tsx 使用 useEffect 监听代码变化拉取名称
  // 监听股票代码变化，自动拉取名称
  useEffect(() => {
    if (!stockCode.trim()) {
      setStockName("-");
      return;
    }
    // 简单防抖 300ms
    const timer = setTimeout(() => {
      fetch(`/api/stock_name/${stockCode.trim()}`)
        .then(res => res.json())
        .then(data => {
          if (data.status === "success") setStockName(data.name);
          else setStockName("-");
        })
        .catch(() => setStockName("-"));
    }, 300);
    return () => clearTimeout(timer);
  }, [stockCode]);

  useEffect(() => {
    // 加载最新交易日，并更新默认窗口期 until
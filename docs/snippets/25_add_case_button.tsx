### SampleInput.tsx 新增收藏案例按钮 (位于 Generator 左侧)
            <div className="flex justify-end gap-3">
              <button type="button" onClick={handleSaveCase} className="h-[42px] px-4 font-semibold rounded-md border border-border text-muted-foreground hover:bg-muted transition-colors flex items-center gap-2 whitespace-nowrap">
                <Star className="w-4 h-4" /> 收藏案例
              </button>
              <button type="submit" disabled={taskStatus === "submitting" || taskStatus === "polling"}
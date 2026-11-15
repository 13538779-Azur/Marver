import { useEffect, useRef, useState } from "react";
import { Title } from "../../config/Typography";
import { Button, RefreshButton } from "@/components/widgets";
import { Save } from "lucide-react";
import { useAssetRebuild } from "./asset_rebuild/useAssetRebuild";

// 🌟 引入三个子页面（稍后马上建，先留好占位）
import { AssetTree } from "./asset_rebuild/AssetTree";
import { AssetList } from "./asset_rebuild/AssetList";
import { RebuildTask, RebuildTaskRef } from "./asset_rebuild/RebuildTask";

export function AssetRebuild() {
  const [activeTab, setActiveTab] = useState<"tree" | "list" | "board">("tree");
  const [activeMenuPath, setActiveMenuPath] = useState<string | null>(null);
  const taskBoardRef = useRef<RebuildTaskRef>(null);

  // 🌟 引入全模块唯一的 Hook
  const {
    treeData, loadingTree, assets, loadingAssets, taskData, 
    boardData, loadingBoard, savingBoard,
    fetchTree, fetchAssets, fetchTasks, handleTaskAction, fetchBoard, saveBoard, autoSaveBoard
  } = useAssetRebuild();

  // 初始化数据
  useEffect(() => {
    fetchTasks();
    fetchTree();
    fetchBoard();
  }, [fetchTasks, fetchTree, fetchBoard]);

  const handleGlobalClick = () => { setActiveMenuPath(null); };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6" onClick={handleGlobalClick}>
      <div className="flex items-end justify-between">
        <div>
          <Title>calculators 资产与架构</Title>
          <p className="text-sm text-[#94a3b8]">物理目录扫描 ｜ 数据永远是本地最新状态</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-border/50 pb-1">
        <div className="flex">
          <button className={`px-4 py-2 text-sm transition-colors border-b-2 ${activeTab === "tree" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`} onClick={() => setActiveTab("tree")}>项目架构</button>
          <button className={`px-4 py-2 text-sm transition-colors border-b-2 ${activeTab === "list" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`} onClick={() => setActiveTab("list")}>资产清单</button>
          <button className={`px-4 py-2 text-sm transition-colors border-b-2 ${activeTab === "board" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`} onClick={() => setActiveTab("board")}>任务看板</button>
        </div>
        
        <div className="flex gap-2 pb-1">
          {activeTab === "list" && (
            <RefreshButton loading={loadingAssets} onClick={(e) => { e.stopPropagation(); fetchAssets(); }} />
          )}
          {activeTab === "tree" && (
            <RefreshButton loading={loadingTree} onClick={(e) => { e.stopPropagation(); fetchTree(); }} />
          )}
          {activeTab === "board" && (
            <>
              <Button variant="primary" onClick={(e) => { e.stopPropagation(); taskBoardRef.current?.save(); }} icon={<Save />}>
                保存任务
              </Button>
              <RefreshButton loading={loadingBoard} onClick={(e) => { e.stopPropagation(); fetchBoard(); }} />
            </>
          )}
        </div>
      </div>

      {/* 子页面挂载区 */}
      {activeTab === "tree" && (
        <AssetTree 
          treeData={treeData} 
          loading={loadingTree} 
          taskData={taskData} 
          activeMenuPath={activeMenuPath} 
          setActiveMenuPath={setActiveMenuPath} 
          onAction={handleTaskAction} 
        />
      )}

      {activeTab === "list" && (
        <AssetList 
          assets={assets} 
          loading={loadingAssets} 
          taskData={taskData} 
        />
      )}

      {activeTab === "board" && (
        <RebuildTask 
          ref={taskBoardRef}
          boardData={boardData}
          activeTasks={taskData}
          loading={loadingBoard}
          saving={savingBoard}
          onSave={saveBoard}
          onAutoSave={autoSaveBoard}
        />
      )}
    </div>
  );
}
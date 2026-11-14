import { TreeNodeData, TaskData, TaskState } from "./AssetTree";

// 纯函数：处理红绿灯状态流转，不涉及任何网络请求
export function calculateNextState(
  currentData: TaskData,
  path: string,
  action: string,
  node?: TreeNodeData
): TaskData | null {
  // 深拷贝，防止引用污染
  let newData: TaskData = JSON.parse(JSON.stringify(currentData));

  // 辅助函数：获取目录下所有文件
  const getFiles = (n: TreeNodeData): string[] => {
    let f: string[] = [];
    if (n.type === "file" && n.path) f.push(n.path);
    else if (n.children) n.children.forEach(c => f = f.concat(getFiles(c)));
    return f;
  };

  if (action === "main_file") {
    const hasModifying = Object.values(newData).some(s => s.status === "modifying");
    if (hasModifying) {
      if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return null;
      Object.keys(newData).forEach(k => { if (newData[k].status === "modifying") newData[k].status = "hung"; });
    }
    const newGroupId = `g_${Date.now()}`;
    newData[path] = { role: "main", level: "file", status: "modifying", group_id: newGroupId };
  } 
  
  else if (action === "main_module" && node) {
    const hasModifying = Object.values(newData).some(s => s.status === "modifying");
    if (hasModifying) {
      if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return null;
      Object.keys(newData).forEach(k => { if (newData[k].status === "modifying") newData[k].status = "hung"; });
    }
    const newGroupId = `g_${Date.now()}`;
    newData[path] = { role: "main", level: "module", status: "modifying", group_id: newGroupId };
    const files = getFiles(node).sort();
    files.forEach((f, idx) => { 
      newData[f] = { role: idx === 0 ? "main" : "related", level: "file", status: idx === 0 ? "modifying" : "hung", group_id: newGroupId }; 
    });
  } 
  
  else if (action === "related_file" || action === "related_module") {
    const activeMainKey = Object.keys(newData).find(k => newData[k].role === "main" && newData[k].status === "modifying");
    if (!activeMainKey) return null;
    newData[path] = { role: "related", level: action === "related_file" ? "file" : "module", status: "modifying", group_id: newData[activeMainKey].group_id };
  } 
  
  else if (action === "smoke") {
    const gid = newData[path]?.group_id;
    if (!gid) return null;
    
    const isCurrentModule = newData[path].level === "module";
    
    // 🌟 核心修复：不管是模块还是文件触发待冒烟，同组的所有 modifying 节点全部同步变 smoking
    Object.keys(newData).forEach(k => {
      if (newData[k].group_id === gid && newData[k].status === "modifying") {
        newData[k].status = "smoking";
      }
    });

    if (isCurrentModule) {
      // 如果是模块触发，同组剩下的全都变 smoking
      Object.keys(newData).forEach(k => {
        if (newData[k].group_id === gid) newData[k].status = "smoking";
      });
    } else {
      // 如果是文件触发，当前节点降级为关联，提下一个挂起的为主
      newData[path].role = "related";
      const nextHungFile = Object.keys(newData).find(k => 
        newData[k].group_id === gid && newData[k].status === "hung" && newData[k].level === "file"
      );
      if (nextHungFile) {
         newData[nextHungFile].status = "modifying";
         newData[nextHungFile].role = "main";
      }
    }
  } 
  
  else if (action === "hung") {
    const gid = newData[path]?.group_id;
    if (gid) Object.keys(newData).forEach(k => { if (newData[k].group_id === gid) newData[k].status = "hung"; });
  } 
  
  else if (action === "done") {
    const gid = newData[path]?.group_id;
    if (gid) Object.keys(newData).forEach(k => { if (newData[k].group_id === gid) delete newData[k]; });
    delete newData[path];
  } 
  
  else if (action === "cancel_related") {
    delete newData[path];
  }

  return newData;
}
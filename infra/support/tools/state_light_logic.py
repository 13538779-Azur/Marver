# -*- coding: utf-8 -*-
"""state_light_logic.py —— 状态灯状态流转

role: 状态灯状态机：按 action 在 active_tasks 上流转（modifying / hung / smoking / done）
not_do: 不落盘、不读快照（save_snapshot 由调用方做）、不判树节点 status
surface: StateLightLogic.process_action(tasks, path, action, node)
debt: 与树节点 status 两套状态并行；tasks 体系暂未用上（设计保留），现唯一调用方是待退场的 asset_rebuild
"""
from typing import Dict, Any, Optional, List
from datetime import datetime

class StateLightLogic:
    
    @staticmethod
    def _get_files_recursive(node: dict) -> List[str]:
        """递归获取文件夹下所有文件路径"""
        files = []
        if node.get("type") == "file" and node.get("path"):
            files.append(node["path"])
        elif node.get("children"):
            for child in node["children"]:
                files.extend(StateLightLogic._get_files_recursive(child))
        return files

    @staticmethod
    def process_action(
        current_tasks: Dict[str, dict], 
        path: str, 
        action: str, 
        node: Optional[dict] = None
    ) -> Optional[Dict[str, dict]]:
        """
        状态机核心逻辑：输入当前状态和动作，返回新状态。
        """
        new_tasks = {k: v.copy() for k, v in current_tasks.items()}
        
        # 兼容前端传来的 status_xxx 动作，清洗为标准动作
        clean_action = action.replace("status_", "")

        # 辅助：寻找当前处于 modifying 的主节点
        active_main = next((k for k, v in new_tasks.items() if v.get("role") == "main" and v.get("status") == "modifying"), None)

        # ================= 规则 1 & 4：设置主节点 =================
        if clean_action in ["main_file", "main_module"]:
            if active_main:
                for k in new_tasks:
                    if new_tasks[k].get("status") == "modifying":
                        new_tasks[k]["status"] = "hung"
            
            group_id = f"g_{int(datetime.now().timestamp() * 1000)}"
            
            if clean_action == "main_file":
                new_tasks[path] = {"role": "main", "level": "file", "status": "modifying", "group_id": group_id}
            
            elif clean_action == "main_module" and node:
                new_tasks[path] = {"role": "main", "level": "module", "status": "modifying", "group_id": group_id}
                files = sorted(StateLightLogic._get_files_recursive(node))
                for idx, f in enumerate(files):
                    new_tasks[f] = {
                        "role": "main" if idx == 0 else "related",
                        "level": "file",
                        "status": "modifying" if idx == 0 else "hung",
                        "group_id": group_id
                    }

        # ================= 规则 1：设置关联（次）节点 =================
        elif clean_action in ["related_file", "related_module"]:
            if not active_main:
                return None 
            
            # 如果主任务没有 group_id（比如老数据），这里自动补一个
            if "group_id" not in new_tasks[active_main]:
                new_tasks[active_main]["group_id"] = f"g_{int(datetime.now().timestamp() * 1000)}"
                
            group_id = new_tasks[active_main]["group_id"]
            new_tasks[path] = {
                "role": "related", 
                "level": "file" if clean_action == "related_file" else "module", 
                "status": "modifying",
                "group_id": group_id
            }

        # ================= 规则 2：设置备忘文件 =================
        elif clean_action == "memo_file":
            # 备忘文件不依赖主任务，直接独立标记
            new_tasks[path] = {
                "role": "memo",
                "level": "file",
                "status": "modifying"
            }
            
        # ================= 规则 3 & 5：状态流转 =================
        elif clean_action == "smoke":
            if path not in new_tasks or new_tasks[path].get("status") != "modifying":
                return None
                
            group_id = new_tasks[path].get("group_id")
            is_module = new_tasks[path].get("level") == "module"
            is_task = new_tasks[path].get("level") == "task" # 👈 判断是不是任务文本
            
            for k in new_tasks:
                if new_tasks[k].get("group_id") == group_id:
                    new_tasks[k]["status"] = "smoking"
                    
           # 👈 只有真实文件（不是模块也不是任务文本）才降级为 related
            if not is_module and not is_task:
                new_tasks[path]["role"] = "related"
                next_hung = next((k for k in new_tasks if new_tasks[k].get("group_id") == group_id 
                                  and new_tasks[k].get("status") == "hung" and new_tasks[k].get("level") == "file"), None)
                if next_hung:
                    new_tasks[next_hung]["status"] = "modifying"
                    new_tasks[next_hung]["role"] = "main"

        elif clean_action == "hung":
            if path not in new_tasks or new_tasks[path].get("role") != "main":
                return None
            group_id = new_tasks[path].get("group_id")
            for k in new_tasks:
                if new_tasks[k].get("group_id") == group_id:
                    new_tasks[k]["status"] = "hung"

        # ================= 规则 3：完成闭环（保留绿点） =================
        elif clean_action == "done":
            if path not in new_tasks:
                return None
            group_id = new_tasks[path].get("group_id")
            if group_id:
                for k in new_tasks:
                    if new_tasks[k].get("group_id") == group_id:
                        new_tasks[k]["status"] = "done"
            else:
                new_tasks[path]["status"] = "done"

        elif clean_action == "cancel_related":
            if path in new_tasks:
                del new_tasks[path]
        
        # ================= 备忘文件流转 =================
        elif clean_action == "memo_done":
            if path in new_tasks and new_tasks[path].get("role") == "memo":
                new_tasks[path]["status"] = "done"

        elif clean_action == "cancel_memo":
            if path in new_tasks and new_tasks[path].get("role") == "memo":
                del new_tasks[path]

        return new_tasks
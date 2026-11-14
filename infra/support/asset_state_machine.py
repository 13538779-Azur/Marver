# -*- coding: utf-8 -*-
"""asset_state_machine.py —— 资产重构红绿灯状态机（纯逻辑）"""
from typing import Dict, Any, Optional, List
from datetime import datetime

class AssetTrafficLogic:
    
    @staticmethod
    def _get_files_recursive(node: dict) -> List[str]:
        """递归获取文件夹下所有文件路径"""
        files = []
        if node.get("type") == "file" and node.get("path"):
            files.append(node["path"])
        elif node.get("children"):
            for child in node["children"]:
                files.extend(AssetTrafficLogic._get_files_recursive(child))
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
        返回 None 表示操作被拒绝或取消。
        """
        new_tasks = {k: v.copy() for k, v in current_tasks.items()}
        
        # 辅助：寻找当前处于 modifying 的主节点
        active_main = next((k for k, v in new_tasks.items() if v.get("role") == "main" and v.get("status") == "modifying"), None)

        # ================= 规则 1 & 4：设置主节点 =================
        if action in ["main_file", "main_module"]:
            # 规则 4：如果已有正在修改的主，必须先挂起才能设新的主
            if active_main:
                # 这里由上层 API 抛错或直接返回 None 让前端弹窗确认
                # 为了方便，如果前端传了 "force=true"（或这里默认强制挂起）
                for k in new_tasks:
                    if new_tasks[k].get("status") == "modifying":
                        new_tasks[k]["status"] = "hung"
            
            group_id = f"g_{int(datetime.now().timestamp() * 1000)}"
            
            if action == "main_file":
                new_tasks[path] = {"role": "main", "level": "file", "status": "modifying", "group_id": group_id}
            
            elif action == "main_module" and node:
                # 规则 2：文件夹作为主，下面的文件排队
                new_tasks[path] = {"role": "main", "level": "module", "status": "modifying", "group_id": group_id}
                files = sorted(AssetTrafficLogic._get_files_recursive(node))
                for idx, f in enumerate(files):
                    new_tasks[f] = {
                        "role": "main" if idx == 0 else "related",
                        "level": "file",
                        "status": "modifying" if idx == 0 else "hung",
                        "group_id": group_id
                    }

        # ================= 规则 1：设置关联（次）节点 =================
        elif action in ["related_file", "related_module"]:
            if not active_main:
                return None # 没有主节点，不能设关联
            
            group_id = new_tasks[active_main]["group_id"]
            new_tasks[path] = {
                "role": "related", 
                "level": "file" if action == "related_file" else "module", 
                "status": "modifying", # 初始和主一起处于修改中
                "group_id": group_id
            }

        # ================= 规则 3 & 5：状态流转 =================
        elif action == "smoke":
            # 只有 modifying 的节点才能切 smoke
            if path not in new_tasks or new_tasks[path].get("status") != "modifying":
                return None
                
            group_id = new_tasks[path]["group_id"]
            is_module = new_tasks[path].get("level") == "module"
            
            # 规则 5：主切冒烟，同组所有 modifying 的次节点继承状态
            for k in new_tasks:
                if new_tasks[k].get("group_id") == group_id:
                    new_tasks[k]["status"] = "smoking"
            
            # 如果是文件触发，把当前节点降级为关联，并提下一个挂起的接力
            if not is_module:
                new_tasks[path]["role"] = "related"
                # 找下一个挂起的文件
                next_hung = next((k for k in new_tasks if new_tasks[k].get("group_id") == group_id 
                                  and new_tasks[k].get("status") == "hung" and new_tasks[k].get("level") == "file"), None)
                if next_hung:
                    new_tasks[next_hung]["status"] = "modifying"
                    new_tasks[next_hung]["role"] = "main"

        elif action == "hung":
            if path not in new_tasks or new_tasks[path].get("role") != "main":
                return None
            group_id = new_tasks[path]["group_id"]
            for k in new_tasks:
                if new_tasks[k].get("group_id") == group_id:
                    new_tasks[k]["status"] = "hung"

        # ================= 规则 3：完成闭环 =================
        elif action == "done":
            if path not in new_tasks:
                return None
            group_id = new_tasks[path].get("group_id")
            if group_id:
                new_tasks = {k: v for k, v in new_tasks.items() if v.get("group_id") != group_id}
            else:
                del new_tasks[path]

        elif action == "cancel_related":
            if path in new_tasks:
                del new_tasks[path]

        return new_tasks
export interface HubState {
  id: string;
  groupName: string;
  selectedKeys: string[];
}

/**
 * 将集线器状态转换为符合 classify_rule 引擎的 JSON 树
 */
export function buildRuleJson(hubs: HubState[]): { all: any[] } | null {
  const validHubs = hubs.filter(h => h.groupName && h.selectedKeys.length > 0);
  
  if (validHubs.length === 0) return null;

  const allNodes = validHubs.map(hub => {
    if (hub.selectedKeys.length === 1) {
      return { left: hub.groupName, eq: hub.selectedKeys[0] };
    }
    return {
      any: hub.selectedKeys.map(key => ({ left: hub.groupName, eq: key }))
    };
  });

  return { all: allNodes };
}

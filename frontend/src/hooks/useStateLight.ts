import { StateLight } from "@/components/widgets";

export function useStateLight() {
  // 直接根据状态和角色返回对应的状态灯
  const renderLight = (role?: string, status?: string) => {
    if (status === "done") {
      return <StateLight color="text-green-500" shape="circle" size="xs" />;
    }
    if (status === "hung" || status === "smoking") {
      return <StateLight color="text-blue-500" shape="pause" size="sm" />;
    }
    if (role === "main") {
      return <StateLight color="text-red-500" shape="triangle" size="lg" />;
    }
    if (role === "related") {
      return <StateLight color="text-orange-500" shape="circle" size="md" />;
    }
    return null;
  };

  return { renderLight };
}
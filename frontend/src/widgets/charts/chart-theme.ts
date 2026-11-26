export function getChartTheme() {
  const css = getComputedStyle(document.documentElement);
  const hsl = (name: string) => `hsl(${css.getPropertyValue(name).trim()})`;
  return {
    textColor: hsl("--fg-2"),
    axisColor: hsl("--border"),
    splitColor: hsl("--border"),
    bgColor: "transparent",
  };
}
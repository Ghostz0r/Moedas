import { View } from "react-native";
import { LineChart } from "react-native-gifted-charts";

type Props = {
  data: { value: number }[];
  color: string;
  width?: number;
  height?: number;
};

// Tiny inline trend line for the balance hero card — a thin wrapper over
// the chart library already used elsewhere, with all chrome stripped.
export function Sparkline({ data, color, width = 96, height = 32 }: Props) {
  if (data.length < 2) return <View style={{ width, height }} />;

  return (
    <LineChart
      data={data}
      width={width}
      height={height}
      thickness={2}
      color={color}
      hideDataPoints
      hideRules
      hideYAxisText
      hideAxesAndRules
      areaChart
      startFillColor={color}
      endFillColor={color}
      startOpacity={0.3}
      endOpacity={0}
      initialSpacing={0}
      endSpacing={0}
      spacing={width / Math.max(1, data.length - 1)}
      disableScroll
      isAnimated
      animationDuration={600}
    />
  );
}

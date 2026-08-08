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

  // gifted-charts reserves a left gutter for Y-axis labels by default even
  // with hideYAxisText — yAxisLabelWidth={0} is the documented way to
  // reclaim it so the line/area actually starts flush with the left edge.
  //
  // The line otherwise auto-scales to fill the full given height (peak
  // touching the very top), which reads as cramped against the balance
  // text sharing this card — dividing the real peak by 0.75 and passing
  // that as maxValue compresses the visible range so the peak instead
  // sits ~25% down from the top, with everything else naturally below it.
  const dataMax = Math.max(...data.map((d) => d.value));
  const maxValue = dataMax > 0 ? dataMax / 0.75 : undefined;

  // gifted-charts' internal layout can render taller than the given
  // height/width in some prop combinations (areaChart + hideAxesAndRules),
  // which otherwise blows up whatever parent doesn't itself constrain
  // height — here, the hero card's LinearGradient. Hard-clip it so this
  // component can never affect surrounding layout no matter what the
  // chart library does internally.
  return (
    <View style={{ width, height, overflow: "hidden" }}>
      <LineChart
        data={data}
        width={width}
        height={height}
        maxValue={maxValue}
        thickness={2}
        color={color}
        hideDataPoints
        hideRules
        hideYAxisText
        hideAxesAndRules
        yAxisLabelWidth={0}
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
    </View>
  );
}

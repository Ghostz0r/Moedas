import { View } from "react-native";
import { NavigationContainer, DefaultTheme, DarkTheme, type NavigatorScreenParams } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { PainelScreen } from "../screens/PainelScreen";
import { ContasScreen } from "../screens/ContasScreen";
import { DefinicoesScreen } from "../screens/DefinicoesScreen";
import { MaisStackNavigator, type MaisStackParamList } from "./MaisStackNavigator";
import { TransacoesStackNavigator, type TransacoesStackParamList } from "./TransacoesStackNavigator";
import { CustomTabBar } from "./CustomTabBar";
import { navigationRef } from "./navigationRef";
import { FAB, type FABOption } from "../components/ui/FAB";
import { useTheme } from "../lib/ThemeContext";

export type RootTabParamList = {
  Painel: undefined;
  "Transações": NavigatorScreenParams<TransacoesStackParamList>;
  Contas: undefined;
  Mais: NavigatorScreenParams<MaisStackParamList>;
  "Definições": undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

function GlobalFAB() {
  const options: FABOption[] = [
    {
      key: "transaction",
      label: "Nova transação",
      icon: "swap-horizontal",
      onPress: () => navigationRef.navigate("Transações", { screen: "TransacoesList", params: { openCreate: true } }),
    },
    {
      key: "budget",
      label: "Orçamento",
      icon: "pie-chart",
      onPress: () => navigationRef.navigate("Mais", { screen: "Orcamentos", params: { openCreate: true } }),
    },
    {
      key: "goal",
      label: "Objetivo",
      icon: "flag",
      onPress: () => navigationRef.navigate("Mais", { screen: "Objetivos", params: { openCreate: true } }),
    },
    {
      key: "debt",
      label: "Dívida",
      icon: "people",
      onPress: () => navigationRef.navigate("Mais", { screen: "Dividas", params: { openCreate: true } }),
    },
  ];

  return <FAB options={options} />;
}

// Bottom tabs matching the web nav's structure/PT-PT labels. Orçamentos/
// Objetivos/Dívidas live under "Mais" (a nested stack) rather than as their
// own tabs — 7 flat tabs doesn't fit a bottom bar well on a phone screen.
// The FAB is rendered as a sibling of Tab.Navigator (not inside any single
// screen) so it floats above every tab; it navigates via navigationRef
// since it sits outside the navigator's own component tree.
export function RootNavigator() {
  const { resolvedMode, colors } = useTheme();

  const navigationTheme =
    resolvedMode === "dark"
      ? { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.background, card: colors.card, text: colors.foreground, border: colors.border, primary: colors.primary } }
      : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.background, card: colors.card, text: colors.foreground, border: colors.border, primary: colors.primary } };

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <View style={{ flex: 1 }}>
        <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <CustomTabBar {...props} />}>
          <Tab.Screen name="Painel" component={PainelScreen} />
          <Tab.Screen name="Transações" component={TransacoesStackNavigator} />
          <Tab.Screen name="Contas" component={ContasScreen} />
          <Tab.Screen name="Mais" component={MaisStackNavigator} />
          <Tab.Screen name="Definições" component={DefinicoesScreen} />
        </Tab.Navigator>
        <GlobalFAB />
      </View>
    </NavigationContainer>
  );
}

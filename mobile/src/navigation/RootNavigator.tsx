import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { PainelScreen } from "../screens/PainelScreen";
import { TransacoesScreen } from "../screens/TransacoesScreen";
import { ContasScreen } from "../screens/ContasScreen";
import { DefinicoesScreen } from "../screens/DefinicoesScreen";
import { MaisStackNavigator } from "./MaisStackNavigator";

const Tab = createBottomTabNavigator();

// Bottom tabs matching the web nav's structure/PT-PT labels. Orçamentos/
// Objetivos/Dívidas live under "Mais" (a nested stack) rather than as their
// own tabs — 7 flat tabs doesn't fit a bottom bar well on a phone screen.
export function RootNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ headerShown: false }}>
        <Tab.Screen name="Painel" component={PainelScreen} />
        <Tab.Screen name="Transações" component={TransacoesScreen} />
        <Tab.Screen name="Contas" component={ContasScreen} />
        <Tab.Screen name="Mais" component={MaisStackNavigator} />
        <Tab.Screen name="Definições" component={DefinicoesScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

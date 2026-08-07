import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { PainelScreen } from "../screens/PainelScreen";
import { TransacoesScreen } from "../screens/TransacoesScreen";
import { ContasScreen } from "../screens/ContasScreen";
import { DefinicoesScreen } from "../screens/DefinicoesScreen";

const Tab = createBottomTabNavigator();

// Bottom tabs matching the web nav's structure/PT-PT labels for the Phase 1
// slice — Orçamentos/Objetivos/Dívidas join once their APIs land (Phase 2).
export function RootNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ headerShown: false }}>
        <Tab.Screen name="Painel" component={PainelScreen} />
        <Tab.Screen name="Transações" component={TransacoesScreen} />
        <Tab.Screen name="Contas" component={ContasScreen} />
        <Tab.Screen name="Definições" component={DefinicoesScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

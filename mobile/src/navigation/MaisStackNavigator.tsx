import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { MaisScreen } from "../screens/MaisScreen";
import { OrcamentosScreen } from "../screens/OrcamentosScreen";
import { BudgetDetailsScreen } from "../screens/BudgetDetailsScreen";
import { ObjetivosScreen } from "../screens/ObjetivosScreen";
import { DividasScreen } from "../screens/DividasScreen";
import { CategoryRulesScreen } from "../screens/CategoryRulesScreen";
import { MembersScreen } from "../screens/MembersScreen";

export type MaisStackParamList = {
  MaisMenu: undefined;
  Orcamentos: undefined;
  BudgetDetails: { categoryId: string; categoryName: string };
  Objetivos: { openCreate?: boolean } | undefined;
  Dividas: { openCreate?: boolean } | undefined;
  RegrasCategorias: undefined;
  Membros: undefined;
};

const Stack = createNativeStackNavigator<MaisStackParamList>();

export function MaisStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="MaisMenu" component={MaisScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Orcamentos" component={OrcamentosScreen} options={{ title: "Orçamentos" }} />
      <Stack.Screen name="BudgetDetails" component={BudgetDetailsScreen} options={{ title: "Orçamento" }} />
      <Stack.Screen name="Objetivos" component={ObjetivosScreen} options={{ title: "Objetivos" }} />
      <Stack.Screen name="Dividas" component={DividasScreen} options={{ title: "Dívidas" }} />
      <Stack.Screen name="RegrasCategorias" component={CategoryRulesScreen} options={{ title: "Regras de categorização" }} />
      <Stack.Screen name="Membros" component={MembersScreen} options={{ title: "Membros" }} />
    </Stack.Navigator>
  );
}

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { MaisScreen } from "../screens/MaisScreen";
import { OrcamentosScreen } from "../screens/OrcamentosScreen";
import { ObjetivosScreen } from "../screens/ObjetivosScreen";
import { DividasScreen } from "../screens/DividasScreen";

export type MaisStackParamList = {
  MaisMenu: undefined;
  Orcamentos: undefined;
  Objetivos: undefined;
  Dividas: undefined;
};

const Stack = createNativeStackNavigator<MaisStackParamList>();

export function MaisStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="MaisMenu" component={MaisScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Orcamentos" component={OrcamentosScreen} options={{ title: "Orçamentos" }} />
      <Stack.Screen name="Objetivos" component={ObjetivosScreen} options={{ title: "Objetivos" }} />
      <Stack.Screen name="Dividas" component={DividasScreen} options={{ title: "Dívidas" }} />
    </Stack.Navigator>
  );
}

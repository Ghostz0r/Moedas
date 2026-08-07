import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { TransacoesScreen } from "../screens/TransacoesScreen";
import { TransactionDetailsScreen } from "../screens/TransactionDetailsScreen";
import type { Transaction } from "../api/types";

export type TransacoesStackParamList = {
  TransacoesList: { openCreate?: boolean } | undefined;
  TransactionDetails: { transaction: Transaction };
};

const Stack = createNativeStackNavigator<TransacoesStackParamList>();

export function TransacoesStackNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="TransacoesList" component={TransacoesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="TransactionDetails" component={TransactionDetailsScreen} options={{ title: "Transação" }} />
    </Stack.Navigator>
  );
}

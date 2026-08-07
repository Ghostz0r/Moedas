import { createNavigationContainerRef } from "@react-navigation/native";
import type { RootTabParamList } from "./RootNavigator";

// Lets components rendered outside the navigator tree (the FAB, which sits
// as a sibling of Tab.Navigator so it can float above every tab) still
// trigger navigation, per React Navigation's documented
// navigate-without-the-navigation-prop pattern.
export const navigationRef = createNavigationContainerRef<RootTabParamList>();

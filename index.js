import { AppRegistry } from "react-native";

import "expo-router/entry";

AppRegistry.registerHeadlessTask(
  "CalendarSync",
  () => require("./tasks/CalendarSync").default.backgroundTask
);

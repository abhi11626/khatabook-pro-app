import { ScrollView, StyleSheet, Text, View } from "react-native";
import { DailyRegisterTable } from "../../components/DailyRegisterTable";
import { QuickAddButton } from "../../components/QuickAddButton";
import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import { WORKSPACES } from "../../constants/workspaces";
import { getTransactions } from "../../db/queries/transactions";
export default function HouseScreen() {
  const date = new Date().toISOString().slice(0, 10);
  return (
    <View style={styles.page}>
      <WorkspaceHeader
        title="House"
        color={WORKSPACES.house_main.color}
        workspaceId="house_main"
      />
      <Text style={styles.categories}>
        Ration · Electricity · Milk/Vegetables · Maintenance · Bills · Other
      </Text>
      <ScrollView>
        <DailyRegisterTable
          transactions={getTransactions("house_main", date)}
        />
      </ScrollView>
      <QuickAddButton />
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8FAFC" },
  categories: { margin: 16, color: "#92400E", fontWeight: "700" },
});

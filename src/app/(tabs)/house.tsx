import { ScrollView, StyleSheet, Text, View } from "react-native";
import { DailyRegisterTable } from "../../components/DailyRegisterTable";
import { QuickAddButton } from "../../components/QuickAddButton";
import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import { WORKSPACES } from "../../constants/workspaces";
import { getTransactions } from "../../db/queries/transactions";
import { getLocalToday } from '../../utils/date';
import { useDataStore } from '../../state/data';
export default function HouseScreen() {
  const date = getLocalToday();
  const dataVersion = useDataStore((state) => state.dataVersion); void dataVersion;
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
      <QuickAddButton entryDate={date} />
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8FAFC" },
  categories: { margin: 16, color: "#92400E", fontWeight: "700" },
});

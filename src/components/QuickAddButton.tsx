import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import type { WorkspaceId } from "../constants/workspaces";
import type { TransactionType } from "../db/queries/transactions";

export function QuickAddButton({
  entryDate,
  workspaceId,
  type,
}: {
  entryDate?: string;
  workspaceId?: WorkspaceId;
  type?: TransactionType;
} = {}) {
  const openQuickAdd = () => {
    const params: Record<string, string> = {};
    if (entryDate) params.entryDate = entryDate;
    if (workspaceId) params.workspaceId = workspaceId;
    if (type) params.type = type;
    router.push({ pathname: "/modal/quick-add", params });
  };

  return (
    <Pressable
      accessibilityLabel="Quick Add"
      style={styles.button}
      onPress={openQuickAdd}
    >
      <Text style={styles.text}>+ Quick Add</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: 18,
    bottom: 18,
    backgroundColor: "#0F172A",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 999,
    elevation: 4,
  },
  text: { color: "#FFF", fontWeight: "800" },
});

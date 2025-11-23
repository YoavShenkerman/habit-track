import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
    Modal,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    RefreshControl
} from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router"; // <-- הוספנו את Stack
import { Ionicons } from "@expo/vector-icons";
import api from "@/app/services/api";

interface LogItem {
    id: number;
    value: number;
    date: string;
}

export default function HistoryPage() {
    const router = useRouter();
    const { id, weekStart } = useLocalSearchParams();

    const [logs, setLogs] = useState<LogItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Modal State
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [selectedLog, setSelectedLog] = useState<LogItem | null>(null);
    const [editValue, setEditValue] = useState("");

    const fetchLogs = useCallback(async () => {
        try {
            const res = await api.get<LogItem[]>(`/habit_logs/${id}`);
            let allLogs = res.data;

            allLogs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            if (weekStart) {
                const startDate = new Date(weekStart as string);
                startDate.setHours(0, 0, 0, 0);
                const endDate = new Date(startDate);
                endDate.setDate(startDate.getDate() + 7);

                const filtered = allLogs.filter(log => {
                    const logDate = new Date(log.date);
                    return logDate >= startDate && logDate < endDate;
                });
                setLogs(filtered);
            } else {
                const twoWeeksAgo = new Date();
                twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
                twoWeeksAgo.setHours(0, 0, 0, 0);

                const filtered = allLogs.filter(log => {
                    const logDate = new Date(log.date);
                    return logDate >= twoWeeksAgo;
                });
                setLogs(filtered);
            }

        } catch (error) {
            console.log("Error fetching logs", error);
            Alert.alert("Error", "Failed to load logs");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [id, weekStart]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchLogs();
    };

    const handleDelete = (logId: number) => {
        Alert.alert("Delete Log", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await api.delete(`/habit_logs/${logId}`);
                        setLogs(prev => prev.filter(l => l.id !== logId));
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete log");
                    }
                }
            }
        ]);
    };

    const openEditModal = (item: LogItem) => {
        setSelectedLog(item);
        setEditValue(item.value.toString());
        setEditModalVisible(true);
    };

    const handleSaveEdit = async () => {
        if (!selectedLog) return;
        const newValue = parseFloat(editValue);
        if (isNaN(newValue) || newValue <= 0) {
            Alert.alert("Invalid Input", "Positive number required");
            return;
        }

        try {
            await api.put(`/habit_logs/${selectedLog.id}`, { value: newValue });
            setLogs(prev => prev.map(log =>
                log.id === selectedLog.id ? { ...log, value: newValue } : log
            ));
            setEditModalVisible(false);
            setSelectedLog(null);
        } catch (error) {
            Alert.alert("Error", "Failed to update log");
        }
    };

    const renderItem = ({ item }: { item: LogItem }) => {
        const dateObj = new Date(item.date);
        const dateStr = dateObj.toLocaleDateString('en-GB');
        const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return (
            <View style={styles.logItem}>
                <View style={styles.logInfo}>
                    <Text style={styles.logDate}>{dateStr} • {timeStr}</Text>
                    <Text style={styles.logValue}>
                        Value: <Text style={{ color: "#2e78b7" }}>{item.value}</Text>
                    </Text>
                </View>
                <View style={styles.actions}>
                    <TouchableOpacity onPress={() => openEditModal(item)} style={styles.actionBtn}>
                        <Ionicons name="pencil-outline" size={20} color="#FFA000" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.actionBtn}>
                        <Ionicons name="trash-outline" size={20} color="#E53935" />
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {/* --- הגדרת הכותרת של ה-Header המובנה --- */}
            <Stack.Screen
                options={{
                    title: weekStart ? `Week of ${weekStart}` : "Last 14 Days Activity",
                    headerBackTitle: "Back"
                }}
            />

            {loading && !refreshing ? (
                <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 20 }} />
            ) : (
                <FlatList
                    data={logs}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderItem}
                    contentContainerStyle={{ padding: 16 }}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Ionicons name="list-outline" size={48} color="#ccc" />
                            <Text style={styles.emptyText}>
                                {weekStart ? "No logs for this week." : "No logs in the last 14 days."}
                            </Text>
                        </View>
                    }
                />
            )}

            {/* Modal */}
            <Modal
                visible={editModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setEditModalVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={styles.modalOverlay}
                >
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Edit Log</Text>
                        <Text style={styles.modalLabel}>Update Value:</Text>
                        <TextInput
                            style={styles.input}
                            value={editValue}
                            onChangeText={setEditValue}
                            keyboardType="numeric"
                            autoFocus
                            selectTextOnFocus
                        />
                        <View style={styles.modalButtons}>
                            <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={() => setEditModalVisible(false)}>
                                <Text style={styles.cancelBtnText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.modalBtn, styles.saveBtn]} onPress={handleSaveEdit}>
                                <Text style={styles.saveBtnText}>Save</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f5f5f5" },
    logItem: {
        backgroundColor: "white",
        borderRadius: 10,
        padding: 16,
        marginBottom: 10,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    logInfo: { flex: 1 },
    logDate: { fontSize: 14, color: "#888", marginBottom: 4 },
    logValue: { fontSize: 18, fontWeight: "bold", color: "#333" },
    actions: { flexDirection: "row", gap: 15 },
    actionBtn: { padding: 5 },
    emptyContainer: { alignItems: "center", marginTop: 50 },
    emptyText: { color: "#999", marginTop: 10, fontSize: 16 },
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "center",
        alignItems: "center"
    },
    modalContent: {
        width: "80%",
        backgroundColor: "white",
        borderRadius: 12,
        padding: 20,
        alignItems: "center",
        elevation: 5
    },
    modalTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 20 },
    modalLabel: { alignSelf: "flex-start", color: "#666", marginBottom: 5 },
    input: {
        width: "100%",
        borderWidth: 1,
        borderColor: "#ddd",
        borderRadius: 8,
        padding: 10,
        fontSize: 18,
        marginBottom: 20,
        backgroundColor: "#fafafa"
    },
    modalButtons: { flexDirection: "row", width: "100%", justifyContent: "space-between", gap: 10 },
    modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: "center" },
    cancelBtn: { backgroundColor: "#eee" },
    cancelBtnText: { color: "#333", fontWeight: "600" },
    saveBtn: { backgroundColor: "#2e78b7" },
    saveBtnText: { color: "white", fontWeight: "bold" }
});
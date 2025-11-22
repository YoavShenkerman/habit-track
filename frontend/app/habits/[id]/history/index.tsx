import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    TouchableOpacity,
    RefreshControl
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import api from "@/app/services/api";

interface Log {
    id: number;
    value: number;
    date: string;
}

export default function HistoryPage() {
    const router = useRouter();
    const { id, weekStart } = useLocalSearchParams();

    const [logs, setLogs] = useState<Log[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // שימוש ב-useCallback כדי שנוכל לקרוא לפונקציה גם בטעינה וגם ברענון
    const fetchLogs = useCallback(async () => {
        try {
            const res = await api.get<Log[]>(`/habit_logs/${id}`);
            const allLogs = res.data;

            if (weekStart) {
                const startDate = new Date(weekStart as string);
                startDate.setHours(0, 0, 0, 0);

                const endDate = new Date(startDate);
                endDate.setDate(startDate.getDate() + 7);

                const filtered = allLogs.filter(log => {
                    const logDate = new Date(log.date);
                    return logDate >= startDate && logDate < endDate;
                });

                setLogs(filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
            } else {
                setLogs(allLogs);
            }

        } catch (error) {
            console.log("Error fetching logs", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [id, weekStart]);

    // טעינה ראשונית
    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    // פונקציה לרענון
    const onRefresh = () => {
        setRefreshing(true);
        fetchLogs();
    };

    const renderLogItem = ({ item }: { item: Log }) => (
        <TouchableOpacity
            style={styles.logItem}
            onPress={() => router.push({
                pathname: `/habits/${id}/edit_log`,
                params: {
                    log_id: item.id,
                    initialValue: item.value.toString(),
                    initialDate: item.date
                }
            })}
        >
            <View>
                {/* הורדתי את השעה, מציג רק תאריך */}
                <Text style={styles.logDate}>
                    {new Date(item.date).toLocaleDateString()}
                </Text>
            </View>
            <Text style={styles.logValue}>Log value: {item.value}</Text>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Logs for week of {weekStart}</Text>
            <Text style={styles.subTitle}>Tap a log to edit or delete</Text>

            {loading && !refreshing ? (
                <ActivityIndicator size="large" color="#2e78b7" style={{marginTop: 20}} />
            ) : logs.length === 0 ? (
                <Text style={styles.emptyText}>No logs found for this week.</Text>
            ) : (
                <FlatList
                    data={logs}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderLogItem}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: "#f9f9f9" },
    title: { fontSize: 22, fontWeight: "bold", marginBottom: 5, color: "#333" },
    subTitle: { fontSize: 14, color: "#666", marginBottom: 20 },
    logItem: {
        backgroundColor: "white",
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.1,
        shadowRadius: 2
    },
    logDate: { fontSize: 16, fontWeight: "600", color: "#333" },
    // logTime מחקתי את הסגנון הזה כי הוא לא בשימוש יותר
    logValue: { fontSize: 18, fontWeight: "bold", color: "#2e78b7" },
    emptyText: { textAlign: "center", marginTop: 20, color: "#888", fontSize: 16 }
});
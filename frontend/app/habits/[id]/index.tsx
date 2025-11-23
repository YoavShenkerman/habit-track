import { useEffect, useState, useCallback, useMemo } from "react";
import {
    View, Text, ActivityIndicator, ScrollView,
    StyleSheet, Alert, TouchableOpacity, RefreshControl
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import api from "@/app/services/api";

export default function HabitPage() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [habit, setHabit] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [logs, setLogs] = useState<any[]>([]); // לוגים עבור הנקודות

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const today = new Date();
    const isSunday = today.getDay() === 0;

    const loadHabit = async () => {
        try {
            const [hRes, stRes, logsRes] = await Promise.all([
                api.get(`/habits/${id}`),
                api.get(`/habits/${id}/stats`),
                api.get(`/habit_logs/${id}`)
            ]);

            setHabit(hRes.data);
            setStats(stRes.data);
            setLogs(logsRes.data);

        } catch (err: any) {
            console.log(err);
            Alert.alert("Error", "Failed to load data");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (id) loadHabit();
    }, [id]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        loadHabit();
    }, [id]);

    // חישוב סטטיסטיקה כללית
    const allTimeStats = useMemo(() => {
        if (!stats?.weekly_stats || stats.weekly_stats.length === 0) {
            return null;
        }

        const allWeeks = stats.weekly_stats;
        const totalWeeks = allWeeks.length;

        const sumAvgValue = allWeeks.reduce((acc: number, curr: any) => acc + (curr.avg_value || 0), 0);
        const sumSuccessRate = allWeeks.reduce((acc: number, curr: any) => acc + (curr.success_rate || 0), 0);

        return {
            avg_value: totalWeeks > 0 ? sumAvgValue / totalWeeks : 0,
            success_rate: totalWeeks > 0 ? sumSuccessRate / totalWeeks : 0
        };
    }, [stats]);

    const deleteHabit = async () => {
        Alert.alert(
            "Delete Habit",
            "Are you sure you want to delete this habit? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await api.delete(`/habits/${id}`);
                            Alert.alert("Deleted", "Habit was removed");

                            if (router.canGoBack()) {
                                router.dismissAll();
                                router.replace("/habits");
                            } else {
                                router.replace("/habits");
                            }
                        } catch (err: any) {
                            Alert.alert("Error", "Failed to delete habit");
                        }
                    }
                }
            ]
        );
    };

    if (loading && !refreshing) return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 40 }} />;
    if (!habit) return <Text style={{ marginTop: 40, textAlign: 'center' }}>Habit not found.</Text>;

    return (
        <ScrollView
            contentContainerStyle={styles.container}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
        >
            <Text style={styles.title}>{habit.name}</Text>

            <View style={styles.row}>
                <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => router.push(`/habits/${id}/edit`)}
                >
                    <Text style={styles.btnText}>Edit Info</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={deleteHabit}
                >
                    <Text style={styles.btnText}>Delete Habit</Text>
                </TouchableOpacity>
            </View>

            <TouchableOpacity
                style={styles.logBtn}
                onPress={() => router.push(`/habits/${id}/add_log`)}
            >
                <Text style={styles.logBtnText}>+ Add New Log</Text>
            </TouchableOpacity>

            <View style={styles.card}>
                <Text style={styles.sectionHeaderNoMargin}>Habit Details</Text>
                <Text style={styles.infoText}>• Type: {habit.unit === "time" ? "Timer" : "Counter"}</Text>
                <Text style={styles.infoText}>
                    • Goal: {habit.target} {habit.unit === "time" ? "mins" : "reps"} / day
                </Text>
                <Text style={styles.infoText}>• Frequency: {habit.frequency_per_week} days / week</Text>
            </View>

            {/* --- Progress Section (Last 14 Days) --- */}
            <View style={styles.progressSection}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <Text style={styles.subSectionTitle}>Recent Activity (14 Days)</Text>
                    <TouchableOpacity onPress={() => router.push(`/habits/${id}/history`)}>
                        <Text style={{ color: "#2e78b7", fontWeight: "bold" }}>View All</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.recentLogsRow}>
                    {/* Render dots for last 14 days */}
                    {Array.from({ length: 14 }).map((_, i) => {
                        const date = new Date();
                        date.setDate(date.getDate() - (13 - i));
                        const dateStr = date.toISOString().split('T')[0];

                        const hasLog = logs.some(log => {
                            const logDate = log.date ? log.date.split('T')[0] : "";
                            return logDate === dateStr;
                        });

                        const isToday = i === 13;

                        return (
                            <View key={i} style={{ alignItems: "center", width: 20 }}>
                                <View style={[
                                    styles.dayDot,
                                    hasLog ? { backgroundColor: "#4CAF50" } : { backgroundColor: "#ddd" },
                                    isToday && { borderWidth: 2, borderColor: "#333" }
                                ]} />
                                <Text style={{ fontSize: 8, color: "#666", marginTop: 2 }}>
                                    {date.getDate()}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            </View>

            {isSunday && (
                <TouchableOpacity
                    style={styles.summaryBtn}
                    onPress={() => router.push(`/habits/${id}/weekly_summary`)}
                >
                    <Text style={styles.btnText}>View Weekly AI Summary!</Text>
                </TouchableOpacity>
            )}

            {allTimeStats && (
                <View style={styles.allTimeContainer}>
                    <Text style={styles.sectionHeader}>All-Time Performance</Text>
                    <View style={styles.allTimeRow}>
                        <View style={styles.allTimeBox}>
                            <Text style={styles.allTimeLabel}>Avg Value</Text>
                            <Text style={styles.allTimeValue}>
                                {allTimeStats.avg_value.toFixed(1)}
                            </Text>
                        </View>
                        <View style={styles.allTimeBox}>
                            <Text style={styles.allTimeLabel}>Success Rate</Text>
                            <Text style={styles.allTimeValue}>
                                {(allTimeStats.success_rate * 100).toFixed(0)}%
                            </Text>
                        </View>
                    </View>
                </View>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16, backgroundColor: '#f9f9f9', flexGrow: 1 },
    title: { fontSize: 32, fontWeight: "bold", marginBottom: 20, color: '#333' },
    sectionHeader: { fontSize: 20, marginTop: 25, marginBottom: 10, fontWeight: "700", color: "#444" },
    sectionHeaderNoMargin: { fontSize: 20, marginBottom: 10, fontWeight: "700", color: "#444" },
    subSectionTitle: { fontSize: 16, fontWeight: "bold", color: "#555" },

    row: { flexDirection: "row", gap: 12, marginBottom: 15 },
    editBtn: { flex: 1, backgroundColor: "#FF9800", padding: 12, borderRadius: 8, alignItems: "center" },
    deleteBtn: { flex: 1, backgroundColor: "#E53935", padding: 12, borderRadius: 8, alignItems: "center" },
    btnText: { color: "white", fontWeight: "bold", fontSize: 14 },

    logBtn: { backgroundColor: "#2196F3", padding: 16, borderRadius: 12, alignItems: "center", marginVertical: 10, elevation: 2 },
    logBtnText: { color: "white", fontWeight: "bold", fontSize: 18 },

    card: { backgroundColor: 'white', padding: 15, borderRadius: 10, elevation: 1, marginBottom: 15 },
    infoText: { fontSize: 16, marginBottom: 6, color: '#555' },

    // Progress Section
    progressSection: { marginBottom: 15 },
    recentLogsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        elevation: 1
    },
    dayDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 2 },

    summaryBtn: { marginTop: 15, backgroundColor: "#673AB7", padding: 15, borderRadius: 12, alignItems: "center", elevation: 3 },

    // All Time Stats
    allTimeContainer: { marginTop: 10 },
    allTimeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    allTimeBox: {
        flex: 1,
        backgroundColor: '#e3f2fd',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        elevation: 1,
        borderWidth: 1,
        borderColor: '#bbdefb'
    },
    allTimeLabel: { fontSize: 14, color: '#555', marginBottom: 5 },
    allTimeValue: { fontSize: 24, fontWeight: 'bold', color: '#1565c0' }
});
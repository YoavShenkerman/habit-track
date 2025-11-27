import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
    View, Text, ActivityIndicator, ScrollView,
    StyleSheet, Alert, TouchableOpacity, RefreshControl
} from "react-native";
import {useRouter, useLocalSearchParams, useFocusEffect, Stack} from "expo-router";
import api from "@/app/services/api";

export default function HabitPage() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [habit, setHabit] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [logs, setLogs] = useState<any[]>([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const today = new Date();
    const isSunday = today.getDay() === 0;

    const loadHabit = async () => {
        try {
            // Get habit, stats, and logs in parallel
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

    // Load/Refresh habit data when screen is focused
    useFocusEffect(
        useCallback(() => {
            if (id) {
                loadHabit();
            }
        }, [id])
    );

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        loadHabit();
    }, [id]);

    // Calculate All Time and Recent (Last 2 Weeks) Stats
    // useMemo to avoid unnecessary recalculations on every render
    const { allTimeStats, recentStats } = useMemo(() => {
        if (!stats?.weekly_stats || stats.weekly_stats.length === 0) {
            return { allTimeStats: null, recentStats: null };
        }

        const allWeeks = stats.weekly_stats;

        // Calculate All-Time Stats
        const totalSuccess = allWeeks.reduce((acc: number, curr: any) => acc + (curr.success_days || 0), 0);
        const totalLogs = allWeeks.reduce((acc: number, curr: any) => acc + (curr.total_logs || 0), 0);

        const sumAvgValue = allWeeks.reduce((acc: number, curr: any) => acc + (curr.avg_value || 0), 0);

        const allTime = {
            avg_value: allWeeks.length > 0 ? sumAvgValue / allWeeks.length : 0,
            success_rate: totalLogs > 0 ? totalSuccess / totalLogs : 0
        };

        // Calculate Recent Stats (Last 2 Weeks)
        // Take the last two weeks from the array
        const lastTwoWeeks = allWeeks.slice(-2);

        const recentSuccess = lastTwoWeeks.reduce((acc: number, curr: any) => acc + (curr.success_days || 0), 0);
        const recentLogs = lastTwoWeeks.reduce((acc: number, curr: any) => acc + (curr.total_logs || 0), 0);
        const sumRecentAvg = lastTwoWeeks.reduce((acc: number, curr: any) => acc + (curr.avg_value || 0), 0);

        const recent = lastTwoWeeks.length > 0 ? {
            avg_value: sumRecentAvg / lastTwoWeeks.length,
            success_rate: recentLogs > 0 ? recentSuccess / recentLogs : 0
        } : null;

        return {
            allTimeStats: allTime,
            recentStats: recent
        };
    }, [stats]);
    // -------------------------------------------------------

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

    // Loading state
    if (loading && !refreshing) return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 40 }} />;

    // Habit not found
    if (!habit) return <Text style={{ marginTop: 40, textAlign: 'center' }}>Habit not found.</Text>;


    // Display Habit Details
    return (
        <ScrollView
            contentContainerStyle={styles.container}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
        >
            <Stack.Screen options={{ title: "Habit Page" }} />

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

            {/* Progress Section (Last 14 Days Dots) */}
            <View style={styles.progressSection}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <Text style={styles.subSectionTitle}>Recent Activity (14 Days)</Text>
                    <TouchableOpacity onPress={() => router.push(`/habits/${id}/history`)}>
                        <Text style={{ color: "#2e78b7", fontWeight: "bold" }}>View All</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.recentLogsRow}>
                    {Array.from({ length: 14 }).map((_, i) => {
                        const date = new Date();
                        date.setDate(date.getDate() - (13 - i));

                        const year = date.getFullYear();
                        // Pad month and day with leading zeros if needed
                        const month = String(date.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
                        const day = String(date.getDate()).padStart(2, '0');
                        const dateStr = `${year}-${month}-${day}`;

                        const dailyLog = logs.find(log => {
                            const logDate = log.date ? log.date.split('T')[0] : "";
                            return logDate === dateStr;
                        });

                        let dotColor = "#ddd";

                        if(dailyLog) {
                            const target = habit.target || 0;
                            if(dailyLog.value >= target) {
                                dotColor = "#4CAF50"; // Green for success
                            } else {
                                dotColor = "#FFC107"; // Amber for logged but not met
                            }
                        }
                        const isToday = i === 13;

                        return (
                            <View key={i} style={{ alignItems: "center", width: 20 }}>
                                <View style={[
                                    styles.dayDot,
                                    { backgroundColor: dotColor},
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


            {/* Weekly Summary Button (Sundays Only */}
            {isSunday && (
                <TouchableOpacity
                    style={styles.summaryBtn}
                    onPress={() => router.push(`/habits/${id}/weekly_summary`)}
                >
                    <Text style={styles.btnText}>View Weekly AI Summary!</Text>
                </TouchableOpacity>
            )}

            {/* Last 2 Weeks Stats */}
            {recentStats && (
                <View style={styles.statsContainer}>
                    <Text style={styles.sectionHeader}>Last 2 Weeks Performance</Text>
                    <View style={styles.statsRow}>
                        <View style={[styles.statsBox, { backgroundColor: '#e8f5e9', borderColor: '#c8e6c9' }]}>
                            <Text style={styles.statsLabel}>Avg Value</Text>
                            <Text style={[styles.statsValue, { color: '#2e7d32' }]}>
                                {recentStats.avg_value.toFixed(1)}
                            </Text>
                        </View>
                        <View style={[styles.statsBox, { backgroundColor: '#e8f5e9', borderColor: '#c8e6c9' }]}>
                            <Text style={styles.statsLabel}>Success Rate</Text>
                            <Text style={[styles.statsValue, { color: '#2e7d32' }]}>
                                {(recentStats.success_rate * 100).toFixed(0)}%
                            </Text>
                        </View>
                    </View>
                </View>
            )}

            {/* All-Time Stats */}
            {allTimeStats && (
                <View style={styles.statsContainer}>
                    <Text style={styles.sectionHeader}>All-Time Performance</Text>
                    <View style={styles.statsRow}>
                        <View style={styles.statsBox}>
                            <Text style={styles.statsLabel}>Avg Value</Text>
                            <Text style={styles.statsValue}>
                                {allTimeStats.avg_value.toFixed(1)}
                            </Text>
                        </View>
                        <View style={styles.statsBox}>
                            <Text style={styles.statsLabel}>Success Rate</Text>
                            <Text style={styles.statsValue}>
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
    sectionHeader: { fontSize: 20, marginTop: 10, marginBottom: 10, fontWeight: "700", color: "#444" },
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

    // Stats Styles (Generic for both sections)
    statsContainer: { marginTop: 15 },
    statsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    statsBox: {
        flex: 1,
        backgroundColor: '#e3f2fd',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        elevation: 1,
        borderWidth: 1,
        borderColor: '#bbdefb'
    },
    statsLabel: { fontSize: 14, color: '#555', marginBottom: 5 },
    statsValue: { fontSize: 24, fontWeight: 'bold', color: '#1565c0' }
});
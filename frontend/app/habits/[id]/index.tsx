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
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const today = new Date();
    const isSunday = today.getDay() === 0;

    const loadHabit = async () => {
        try {
            const [hRes, stRes] = await Promise.all([
                api.get(`/habits/${id}`),
                api.get(`/habits/${id}/stats`)
            ]);

            setHabit(hRes.data);
            setStats(stRes.data);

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

    const { recentWeeks, allTimeStats } = useMemo(() => {
        if (!stats?.weekly_stats || stats.weekly_stats.length === 0) {
            return { recentWeeks: [], allTimeStats: null };
        }

        const allWeeks = stats.weekly_stats;

        const totalWeeks = allWeeks.length;
        const sumAvgValue = allWeeks.reduce((acc: number, curr: any) => acc + (curr.avg_value || 0), 0);
        const sumSuccessRate = allWeeks.reduce((acc: number, curr: any) => acc + (curr.success_rate || 0), 0);

        const allTimeStats = {
            avg_value: sumAvgValue / totalWeeks,
            success_rate: sumSuccessRate / totalWeeks
        };

        const recentWeeks = [...allWeeks].slice(-2).reverse();

        return { recentWeeks, allTimeStats };
    }, [stats]);
    // ------------------------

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
                <Text style={styles.sectionHeader}>Habit Details</Text>
                <Text style={styles.infoText}>• Type: {habit.unit === "time" ? "Timer" : "Counter"}</Text>
                <Text style={styles.infoText}>
                    • Goal: {habit.target} {habit.unit === "time" ? "mins" : "reps"} / day
                </Text>
                <Text style={styles.infoText}>• Frequency: {habit.frequency_per_week} days / week</Text>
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

            <Text style={styles.sectionHeader}>Recent Weeks</Text>
            {recentWeeks.length > 0 ? (
                recentWeeks.map((w: any, idx: number) => (
                    <TouchableOpacity
                        key={idx}
                        onPress={() => router.push({
                            pathname: `/habits/${id}/history`,
                            params: {weekStart: w.week}
                        })}
                        >
                    <View key={idx} style={styles.statBox}>
                        <Text style={styles.weekDate}>Week of: {w.week}</Text>
                        <View style={styles.statRow}>
                            <Text>Avg: {w.avg_value?.toFixed(1)}</Text>
                            <Text>Success: {w.success_rate != null ? (w.success_rate * 100).toFixed(0) + "%" : "0%"}</Text>
                        </View>
                    </View>
                    </TouchableOpacity>
                ))
            ) : (
                <Text style={styles.noStatsText}>No statistics available yet. Start logging!</Text>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16, backgroundColor: '#f9f9f9', flexGrow: 1 },
    title: { fontSize: 32, fontWeight: "bold", marginBottom: 20, color: '#333' },
    sectionHeader: { fontSize: 20, marginTop: 25, marginBottom: 10, fontWeight: "700", color: "#444" },

    row: { flexDirection: "row", gap: 12, marginBottom: 15 },
    editBtn: { flex: 1, backgroundColor: "#FF9800", padding: 12, borderRadius: 8, alignItems: "center" },
    deleteBtn: { flex: 1, backgroundColor: "#E53935", padding: 12, borderRadius: 8, alignItems: "center" },
    btnText: { color: "white", fontWeight: "bold", fontSize: 14 },

    logBtn: { backgroundColor: "#2196F3", padding: 16, borderRadius: 12, alignItems: "center", marginVertical: 10, elevation: 2 },
    logBtnText: { color: "white", fontWeight: "bold", fontSize: 18 },

    card: { backgroundColor: 'white', padding: 15, borderRadius: 10, elevation: 1 },
    infoText: { fontSize: 16, marginBottom: 6, color: '#555' },

    statBox: { padding: 15, backgroundColor: "white", borderRadius: 10, marginBottom: 10, elevation: 1 },
    weekDate: { fontWeight: 'bold', marginBottom: 5, color: '#333' },
    statRow: { flexDirection: 'row', justifyContent: 'space-between' },
    noStatsText: { color: '#888', fontStyle: 'italic', marginTop: 5 },

    summaryBtn: { marginTop: 30, backgroundColor: "#673AB7", padding: 15, borderRadius: 12, alignItems: "center", elevation: 3 },

    // סגנונות חדשים לסטטיסטיקה כללית
    allTimeContainer: { marginTop: 10 },
    allTimeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    allTimeBox: {
        flex: 1,
        backgroundColor: '#e3f2fd', // כחול בהיר מאוד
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
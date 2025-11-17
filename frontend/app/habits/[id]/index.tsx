import { useEffect, useState } from "react";
import {
    View, Text, ActivityIndicator, ScrollView,
    StyleSheet, Alert, TouchableOpacity
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "@/constants/url";

export default function HabitPage() {
    const { id } = useLocalSearchParams();
    const [habit, setHabit] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const today = new Date();
    const isSunday = today.getDay() === 1; // 0 = Sunday

    const loadHabit = async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");

            if (!token) {
                Alert.alert("Error", "No token found");
                router.replace("/login");
                return;
            }

            const [hRes, stRes] = await Promise.all([
                axios.get(`${API_URL}/habits/${id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                axios.get(`${API_URL}/habits/${id}/stats`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            ]);

            setHabit(hRes.data);
            setStats(stRes.data);

        } catch (err: any) {
            Alert.alert("Error", err.response?.data?.detail || "Failed to load data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) loadHabit();
    }, [id]);

    const deleteHabit = async () => {
        Alert.alert(
            "Delete Habit",
            "Are you sure you want to delete this habit?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const token = await SecureStore.getItemAsync("access_token");
                            await axios.delete(`${API_URL}/habits/${id}`, {
                                headers: { Authorization: `Bearer ${token}` }
                            });
                            Alert.alert("Deleted", "Habit was removed");
                            router.replace("/habits");
                        } catch (err: any) {
                            Alert.alert("Error", "Failed to delete habit");
                        }
                    }
                }
            ]
        );
    };

    if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

    if (!habit) return <Text style={{ marginTop: 40 }}>Failed to load habit.</Text>;

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>{habit.name}</Text>

            {/* Buttons */}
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

            {/* Basic Info */}
            <Text style={styles.section}>Habit info</Text>
            <Text>Unit: {habit.unit}</Text>
            <Text>Target: {habit.target} {habit.unit == "time"? "min" : "reps"}/log</Text>
            <Text>Frequency: {habit.frequency_per_week} times/week</Text>

            {/* Statistics */}
            <Text style={styles.section}>Statistics</Text>
            {stats.weekly_stats?.length > 0 ? (
                stats.weekly_stats.map((w: any, idx: number) => (
                    <View key={idx} style={styles.statBox}>
                        <Text>Week: {w.week}</Text>
                        <Text>Avg: {w.avg_value?.toFixed(2) ?? "N/A"}</Text>
                        <Text>Success days: {w.success_days}</Text>
                        <Text>Success rate: {w.success_rate != null ? (w.success_rate * 100).toFixed(1) + "%" : "N/A"}</Text>
                    </View>
                ))
            ) : (
                <Text>No weekly stats found</Text>
            )}

            {/* Weekly Summary Button only if Sunday */}
            {isSunday && (
                <TouchableOpacity
                    style={styles.summaryBtn}
                    onPress={() => router.push(`/habits/${id}/weekly_summary`)}
                >
                    <Text style={styles.btnText}>View Weekly Summary</Text>
                </TouchableOpacity>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16 },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 10 },
    section: { fontSize: 20, marginTop: 20, fontWeight: "600" },
    row: {
        flexDirection: "row",
        gap: 10,
        marginBottom: 10
    },
    editBtn: {
        flex: 1,
        backgroundColor: "#4CAF50",
        padding: 10,
        borderRadius: 8,
        alignItems: "center"
    },
    deleteBtn: {
        flex: 1,
        backgroundColor: "#E53935",
        padding: 10,
        borderRadius: 8,
        alignItems: "center"
    },
    summaryBtn: {
        marginTop: 20,
        backgroundColor: "#2196F3",
        padding: 12,
        borderRadius: 8,
        alignItems: "center"
    },
    btnText: { color: "white", fontWeight: "bold" },
    statBox: {
        padding: 10,
        backgroundColor: "#eee",
        borderRadius: 8,
        marginBottom: 10
    }
});

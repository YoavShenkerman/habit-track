import { View, Text, ActivityIndicator, StyleSheet, ScrollView } from "react-native";
import {Stack, useLocalSearchParams} from "expo-router";
import React, { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
import api from "@/app/services/api";

type WeeklySummary = {
    habit_name: string;
    avg_value: number;
    success_days: number;
    success_rate: number;
    ai_summary: string;
};

export default function GroupWeeklySummaryPage() {
    const { id } = useLocalSearchParams();
    const [summary, setSummary] = useState<WeeklySummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            try {
                const token = await SecureStore.getItemAsync("access_token");
                if (!token) {
                    setError("Authentication error");
                    return;
                }
                const decoded: any = jwtDecode(token);
                const userId = decoded.user_id;

                const res = await api.get<WeeklySummary>(`/groups/${id}/members/${userId}/weekly_summary`);
                setSummary(res.data);

            } catch (err: any) {
                console.log(err);
                setError("Failed to fetch summary. Please try again later.");
            } finally {
                setLoading(false);
            }
        };

        load();
    }, [id]);

    if (loading) return <ActivityIndicator size="large" color="#673AB7" style={{ marginTop: 40 }} />;

    if (error) return (
        <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
        </View>
    );

    if (!summary) return <Text style={styles.centerText}>No summary available.</Text>;

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Stack.Screen options={{ title: "Weekly AI Summary" }} />

            <Text style={styles.headerTitle}>Group Weekly Report</Text>
            <Text style={styles.subHeader}>{summary.habit_name}</Text>

            <View style={styles.statsCard}>
                <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Success Rate</Text>
                    <Text style={styles.statValue}>{(summary.success_rate * 100).toFixed(0)}%</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Avg Value</Text>
                    <Text style={styles.statValue}>{summary.avg_value.toFixed(1)}</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Success Days</Text>
                    <Text style={styles.statValue}>{summary.success_days}</Text>
                </View>
            </View>

            <Text style={styles.sectionTitle}>AI Insights</Text>
            <View style={styles.aiCard}>
                <Text style={styles.aiText}>
                    {summary.ai_summary}
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { padding: 20, backgroundColor: "#f8f9fa", flexGrow: 1 },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    centerText: { marginTop: 40, textAlign: "center", fontSize: 16, color: "#666" },
    errorText: { color: "red", fontSize: 16, textAlign: "center" },

    headerTitle: { fontSize: 14, color: "#888", textTransform: "uppercase", letterSpacing: 1, textAlign: "center", marginBottom: 5 },
    subHeader: { fontSize: 28, fontWeight: "bold", textAlign: "center", marginBottom: 25, color: "#333" },

    statsCard: {
        flexDirection: "row",
        backgroundColor: "white",
        borderRadius: 16,
        padding: 20,
        marginBottom: 30,
        justifyContent: "space-between",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    statItem: { alignItems: "center", flex: 1 },
    statLabel: { fontSize: 12, color: "#888", marginBottom: 4 },
    statValue: { fontSize: 18, fontWeight: "bold", color: "#333" },
    divider: { width: 1, backgroundColor: "#eee", height: "100%" },

    sectionTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 10, color: "#444" },
    aiCard: {
        backgroundColor: "#F3E5F5",
        padding: 20,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#E1BEE7",
    },
    aiText: {
        fontSize: 16,
        lineHeight: 24,
        color: "#4A148C",
    }
});
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { useLocalSearchParams } from "expo-router";
import axios from "axios";
import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "@/constants/url";

export default function WeeklySummaryPage() {
    type WeeklySummary = {
        habit_name: string;
        avg_value: number;
        success_days: number;
        success_rate: number;
        ai_summary: string;
    };

    const { id } = useLocalSearchParams();
    const [summary, setSummary] = useState<WeeklySummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);



    useEffect(() => {
        const load = async () => {
            try {
                const token = await SecureStore.getItemAsync("access_token");

                const res = await axios.get(`${API_URL}/habits/${id}/weekly_summary`, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                setSummary(res.data);
            } catch (err: any) {
                setError(err.response?.data?.detail || "Error fetching summary");
            } finally {
                setLoading(false);
            }
        };

        load();
    }, []);

    if (loading) return <ActivityIndicator style={{ marginTop: 20 }} />;

    if (error) return <Text style={styles.error}>{error}</Text>;

    if (!summary) return <Text style={{ marginTop: 40 }}>Failed to load Summary.</Text>;

    return (
        <View style={styles.container}>
            <Text style={styles.title}>{summary.habit_name}</Text>

            <Text>Avg: {summary.avg_value.toFixed(2)}</Text>
            <Text>Success days: {summary.success_days}</Text>
            <Text>Success rate: {(summary.success_rate * 100).toFixed(2)}%</Text>

            <Text style={styles.section}>Weekly AI Summary:</Text>
            <Text>{summary.ai_summary}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16 },
    title: { fontSize: 24, fontWeight: "bold", marginBottom: 12 },
    section: { fontSize: 18, marginTop: 20, fontWeight: "600" },
    error: { color: "red", marginTop: 20 },
});

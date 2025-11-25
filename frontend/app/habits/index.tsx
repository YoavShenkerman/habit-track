import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    FlatList,
    Button,
    StyleSheet,
    ActivityIndicator,
    RefreshControl,
    TouchableOpacity
} from "react-native";
import {Stack, useFocusEffect, useRouter} from "expo-router";
import api from "@/app/services/api";

interface Habit {
    id: number;
    user_id: number;
    name: string;
    unit: "time" | "count";
    target: number;
    frequency_per_week: number;
}

export default function HabitsScreen() {
    const router = useRouter();
    const [habits, setHabits] = useState<Habit[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);


    // Fetch habits from the API
    const fetchHabits = async () => {
        try {
            const response = await api.get<Habit[]>("/habits/");
            setHabits(response.data);
        } catch (error: any) {
            console.log("Error fetching habits:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // Fetch habits when the screen is focused
    useFocusEffect(
        useCallback(() => {
            fetchHabits();
        }, [])
    );


    // Handle pull-to-refresh
    // useCallback to avoid unnecessary re-renders at FlatList
    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchHabits();
    }, []);


    // Render each habit item
    const renderItem = ({ item }: { item: Habit }) => (
        <TouchableOpacity
            style={styles.habitItem}
            onPress={() => router.push(`/habits/${item.id}`)}
        >
            <View style={styles.habitHeader}>
                <Text style={styles.habitName}>{item.name}</Text>
                <Text style={styles.frequencyBadge}>{item.frequency_per_week}/wk</Text>
            </View>
            <Text style={styles.habitDetails}>
                Goal: {item.target} {item.unit === "time" ? "mins" : "reps"}
            </Text>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: "My Habits" }} />

            <View style={styles.createButtonContainer}>
                <Button
                    title="+ Create New Habit"
                    onPress={() => router.push("/habits/create")}
                />
            </View>

            {loading && !refreshing ? (
                <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 20 }} />
            ) : habits.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>No habits yet.</Text>
                    <Text style={styles.subText}>Start simply by creating your first habit!</Text>
                </View>
            ) : (
                <FlatList
                    data={habits}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderItem}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: "#f5f5f5" },
    createButtonContainer: { marginBottom: 15 },
    listContent: { paddingBottom: 20 },
    habitItem: {
        padding: 15,
        borderRadius: 12,
        backgroundColor: "white",
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    habitHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 5
    },
    habitName: { fontSize: 18, fontWeight: "600", color: "#333" },
    frequencyBadge: {
        fontSize: 12,
        fontWeight: "bold",
        color: "#2e78b7",
        backgroundColor: "#e3f2fd",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 10
    },
    habitDetails: { color: "#666", fontSize: 14 },
    emptyContainer: { alignItems: "center", marginTop: 50 },
    emptyText: { fontSize: 20, fontWeight: "bold", color: "#888" },
    subText: { fontSize: 14, color: "#aaa", marginTop: 5 }
});
import React, { useEffect, useState } from "react";
import {View, Text, FlatList, Button, StyleSheet, Alert, TouchableOpacity, ActivityIndicator} from "react-native";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import { API_URL } from "@/constants/url";

interface Habit {
    id: number;
    user_id: number;
    name: string;
    unit: "time" | "count";
    target: number;
    frequency_per_week: number;
    streak: number;
}

export default function HabitsScreen() {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const fetchHabits = async () => {
        setLoading(true)
        try {
            const token = await SecureStore.getItemAsync("access_token");

            if (!token) {
                Alert.alert("Error", "No access token found");
                router.replace("../login")
                setLoading(false);
                return;
            }

            const response = await fetch(`${API_URL}/habits/`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if(response.status === 401 || response.status === 403){
                Alert.alert("Session expired", "Please log in again.");
                router.replace("../login")
                setLoading(false);
                return;
            }

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                Alert.alert("Error", data.detail || "Failed to fetch habits");
                router.replace("../home")
                setLoading(false);
                return;
            }

            const data = await response.json();
            setHabits(data);
        } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to fetch habits");
        }
        finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHabits();
    }, []);

    const renderItem = ({ item }: { item: Habit }) => (
        <TouchableOpacity
            style={styles.habitItem}
            onPress={() => router.push(`../habits/${item.id}`)}
        >
            <Text style={styles.habitName}>{item.name}</Text>
            <Text>
                Target: {item.target} {item.unit === "time" ? "min" : "reps"} | Frequency:{" "}
                {item.frequency_per_week}/week | Streak: {item.streak}
            </Text>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <Button title="Create New Habit" onPress={() => router.push("../habits/create")} />
            {loading ? (
                <ActivityIndicator size="large" style={{ marginTop: 20 }} />
            ) : habits.length === 0 ? (
                <Text style={styles.emptyText}>No habits yet.</Text>
            ) : (
                <FlatList
                    data={habits}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderItem}
                    contentContainerStyle={{ marginTop: 20 }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20 },
    habitItem: {
        padding: 15,
        borderRadius: 8,
        backgroundColor: "#f0f0f0",
        marginBottom: 10,
    },
    habitName: { fontSize: 18, fontWeight: "bold" },
    emptyText: { marginTop: 20, fontSize: 16, textAlign: "center"}
});

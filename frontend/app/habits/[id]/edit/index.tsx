import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    Button,
    Alert,
    StyleSheet,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import * as SecureStore from "expo-secure-store";
import { useRouter, useLocalSearchParams } from "expo-router";
import axios from "axios";
import { API_URL } from "@/constants/url";

export default function EditHabit() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const habitId = params.id;

    const [name, setName] = useState("");
    const [unit, setUnit] = useState<"time" | "count">("time");
    const [target, setTarget] = useState("");
    const [frequency, setFrequency] = useState("");
    const [loading, setLoading] = useState(true); // loading עבור הטעינה הראשונית
    const [updating, setUpdating] = useState(false); // updating עבור העדכון
    const [error, setError] = useState("");

    // Fetch existing habit details
    useEffect(() => {
        const fetchHabit = async () => {
            setLoading(true);
            setError("");
            try {
                const token = await SecureStore.getItemAsync("access_token");
                if (!token) throw new Error("No access token found");

                const res = await axios.get(`${API_URL}/habits/${habitId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = res.data;

                setName(data.name);
                setUnit(data.unit);
                setTarget(data.target.toString());
                setFrequency(data.frequency_per_week.toString());
            } catch (err: any) {
                setError(err.response?.data?.detail || err.message || "Failed to fetch habit");
            } finally {
                setLoading(false);
            }
        };

        if (habitId) fetchHabit();
    }, [habitId]);

    const handleUpdate = async () => {
        if (!name || !target || !frequency) {
            Alert.alert("Error", "Please fill all fields");
            return;
        }

        const numericTarget = parseInt(target);
        const numericFrequency = parseInt(frequency);

        if (isNaN(numericTarget) || numericTarget <= 0) {
            Alert.alert("Error", "Target must be a positive number");
            return;
        }

        if (isNaN(numericFrequency) || numericFrequency < 1 || numericFrequency > 7) {
            Alert.alert("Error", "Frequency must be between 1 and 7");
            return;
        }

        setUpdating(true);

        try {
            const token = await SecureStore.getItemAsync("access_token");
            if (!token) throw new Error("No access token found");

            const res = await axios.put(
                `${API_URL}/habits/${habitId}`,
                {
                    name,
                    unit,
                    target: numericTarget,
                    frequency_per_week: numericFrequency
                },
                {
                    headers: { Authorization: `Bearer ${token}` }
                }
            );

            Alert.alert("Success", "Habit updated successfully!");
            router.replace(`/habits/${habitId}`);
        } catch (err: any) {
            Alert.alert("Error", err.response?.data?.detail || err.message || "Failed to update habit");
        } finally {
            setUpdating(false);
        }
    };

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    if (error) {
        return (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
                <Text style={{ color: "red", textAlign: "center" }}>{error}</Text>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Edit Habit</Text>

                <TextInput
                    style={styles.input}
                    placeholder="Habit Name"
                    value={name}
                    onChangeText={setName}
                />

                <Text style={styles.label}>Unit</Text>
                <Picker
                    selectedValue={unit}
                    onValueChange={(itemValue) => setUnit(itemValue as "time" | "count")}
                    style={styles.picker}
                >
                    <Picker.Item label="Time (minutes)" value="time" />
                    <Picker.Item label="Count (reps)" value="count" />
                </Picker>

                <TextInput
                    style={styles.input}
                    placeholder="Target time/reps per day"
                    keyboardType="numeric"
                    value={target}
                    onChangeText={setTarget}
                />

                <TextInput
                    style={styles.input}
                    placeholder="Frequency per week (1-7)"
                    keyboardType="numeric"
                    value={frequency}
                    onChangeText={setFrequency}
                />

                <Button
                    title={updating ? "Updating..." : "Update Habit"}
                    onPress={handleUpdate}
                    disabled={updating}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, justifyContent: "center", padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 20, textAlign: "center" },
    input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, marginBottom: 15 },
    label: { fontWeight: "bold", marginBottom: 5 },
    picker: { marginBottom: 15 },
});

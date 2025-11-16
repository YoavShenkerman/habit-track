import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Button,
    Alert,
    StyleSheet,
    ScrollView,
    KeyboardAvoidingView,
    Platform
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import { API_URL } from "@/constants/url";

export default function CreateHabit() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [unit, setUnit] = useState<"time" | "count">("time");
    const [target, setTarget] = useState("");
    const [frequency, setFrequency] = useState("");
    const [loading, setLoading] = useState(false);

    const handleCreate = async () => {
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

        setLoading(true);

        try {
            const token = await SecureStore.getItemAsync("access_token");
            if (!token) throw new Error("No access token found");

            const response = await fetch(`${API_URL}/habits/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    name,
                    unit,
                    target: numericTarget,
                    frequency_per_week: numericFrequency,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Failed to create habit");
            }

            Alert.alert("Success", "Habit created successfully!");
            router.replace("../habits");
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Create New Habit</Text>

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
                    title={loading ? "Creating..." : "Create Habit"}
                    onPress={handleCreate}
                    disabled={loading}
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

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
import {Stack, useRouter} from "expo-router";
import api from "@/app/services/api";

export default function CreateGroup() {
    const router = useRouter();

    const [groupName, setGroupName] = useState("");

    const [habitName, setHabitName] = useState("");
    const [unit, setUnit] = useState<"time" | "count">("time");
    const [target, setTarget] = useState("");
    const [frequency, setFrequency] = useState("");

    const [loading, setLoading] = useState(false);

    const handleCreate = async () => {
        if (!groupName || !habitName || !target || !frequency) {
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
            await api.post("/groups/", {
                name: groupName,
                habit_name: habitName,
                habit_unit: unit,
                habit_target: numericTarget,
                habit_frequency_per_week: numericFrequency
            });

            Alert.alert("Success", "Group created successfully!");

            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace("/groups");
            }

        } catch (error: any) {
            let message = "Failed to create group";
            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            }
            Alert.alert("Error", message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <Stack.Screen options={{ title: "Create Group" }} />

            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Create New Group</Text>
                <Text style={styles.subTitle}>Start a challenge with friends!</Text>

                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>1. Group Details</Text>
                    <Text style={styles.label}>Group Name</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. The Running Club"
                        value={groupName}
                        onChangeText={setGroupName}
                    />
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>2. Shared Habit Goal</Text>

                    <Text style={styles.label}>Habit Name</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. Morning Jog"
                        value={habitName}
                        onChangeText={setHabitName}
                    />

                    <Text style={styles.label}>Unit Type</Text>
                    <View style={styles.pickerContainer}>
                        <Picker
                            selectedValue={unit}
                            onValueChange={(itemValue) => setUnit(itemValue as "time" | "count")}
                            mode="dropdown"
                        >
                            <Picker.Item label="Time (minutes)" value="time" />
                            <Picker.Item label="Count (repetitions)" value="count" />
                        </Picker>
                    </View>

                    <Text style={styles.label}>Daily Target ({unit === 'time' ? 'mins' : 'reps'})</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. 30"
                        keyboardType="numeric"
                        value={target}
                        onChangeText={setTarget}
                    />

                    <Text style={styles.label}>Weekly Frequency (1-7 days)</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. 3"
                        keyboardType="numeric"
                        value={frequency}
                        onChangeText={setFrequency}
                        maxLength={1}
                    />
                </View>

                <View style={styles.buttonContainer}>
                    <Button
                        title={loading ? "Creating Group..." : "Create Group"}
                        onPress={handleCreate}
                        disabled={loading}
                    />
                </View>

                <Button title="Cancel" color="gray" onPress={() => router.back()} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", textAlign: "center", color: "#333" },
    subTitle: { fontSize: 16, textAlign: "center", marginBottom: 20, color: "#666" },

    section: { marginBottom: 20 },
    sectionHeader: { fontSize: 18, fontWeight: "bold", color: "#2e78b7", marginBottom: 15, marginTop: 5 },

    label: { fontWeight: "600", marginBottom: 8, color: "#555" },
    input: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        padding: 12,
        marginBottom: 15,
        fontSize: 16,
        backgroundColor: "#f9f9f9"
    },
    pickerContainer: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        marginBottom: 15,
        backgroundColor: "#f9f9f9",
        overflow: 'hidden'
    },
    buttonContainer: { marginTop: 10, marginBottom: 15 }
});
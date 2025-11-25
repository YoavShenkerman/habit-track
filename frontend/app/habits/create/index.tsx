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

        // Validate numeric inputs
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
            await api.post("/habits/", {
                name,
                unit,
                target: numericTarget,
                frequency_per_week: numericFrequency,
            });

            Alert.alert("Success", "Habit created successfully!");

            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace("/habits");
            }

        } catch (error: any) {
            let message = "Failed to create habit";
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
            <Stack.Screen options={{ title: "Create Habit" }} />

            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Create New Habit</Text>

                <Text style={styles.label}>Habit Name</Text>
                <TextInput
                    style={styles.input}
                    placeholder="e.g., Morning Jog"
                    value={name}
                    onChangeText={setName}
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

                <Text style={styles.label}>Target ({unit === 'time' ? 'minutes' : 'repetitions'} per day)</Text>
                <TextInput
                    style={styles.input}
                    placeholder="e.g., 30"
                    keyboardType="numeric"
                    value={target}
                    onChangeText={setTarget}
                />

                <Text style={styles.label}>Frequency (days per week)</Text>
                <TextInput
                    style={styles.input}
                    placeholder="1-7"
                    keyboardType="numeric"
                    value={frequency}
                    onChangeText={setFrequency}
                    maxLength={1}
                />

                <View style={styles.buttonContainer}>
                    <Button
                        title={loading ? "Creating..." : "Create Habit"}
                        onPress={handleCreate}
                        disabled={loading}
                    />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 30, textAlign: "center", color: "#333" },
    label: { fontWeight: "600", marginBottom: 8, color: "#555" },
    input: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        padding: 12,
        marginBottom: 20,
        fontSize: 16,
        backgroundColor: "#f9f9f9"
    },
    pickerContainer: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        marginBottom: 20,
        backgroundColor: "#f9f9f9",
        overflow: 'hidden'
    },
    buttonContainer: { marginTop: 10 }
});
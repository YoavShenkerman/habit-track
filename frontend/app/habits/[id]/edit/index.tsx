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
import { useRouter, useLocalSearchParams } from "expo-router";
import api from "@/app/services/api";

export default function EditHabit() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const habitId = params.id;

    const [name, setName] = useState("");
    const [unit, setUnit] = useState<"time" | "count">("time");
    const [target, setTarget] = useState("");
    const [frequency, setFrequency] = useState("");

    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchHabit = async () => {
            setLoading(true);
            setError("");
            try {
                const res = await api.get(`/habits/${habitId}`);
                const data = res.data;

                setName(data.name);
                setUnit(data.unit);
                setTarget(data.target.toString());
                setFrequency(data.frequency_per_week.toString());
            } catch (err: any) {
                console.log(err);
                setError("Failed to load habit details.");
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
            await api.put(`/habits/${habitId}`, {
                name,
                unit,
                target: numericTarget,
                frequency_per_week: numericFrequency
            });

            Alert.alert("Success", "Habit updated successfully!");

            router.replace(`/habits/${habitId}`);

        } catch (err: any) {
            let message = "Failed to update habit";
            if (err.response && err.response.data) {
                message = err.response.data.detail || JSON.stringify(err.response.data);
            }
            Alert.alert("Error", message);
        } finally {
            setUpdating(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#2e78b7" />
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.center}>
                <Text style={styles.errorText}>{error}</Text>
                <Button title="Go Back" onPress={() => router.back()} />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Edit Habit</Text>

                <Text style={styles.label}>Habit Name</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Habit Name"
                    value={name}
                    onChangeText={setName}
                />

                <Text style={styles.label}>Unit</Text>
                <View style={styles.pickerContainer}>
                    <Picker
                        selectedValue={unit}
                        onValueChange={(itemValue) => setUnit(itemValue as "time" | "count")}
                        mode="dropdown"
                    >
                        <Picker.Item label="Time (minutes)" value="time" />
                        <Picker.Item label="Count (reps)" value="count" />
                    </Picker>
                </View>

                <Text style={styles.label}>Target ({unit === 'time' ? 'minutes' : 'times'} per day)</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Target"
                    keyboardType="numeric"
                    value={target}
                    onChangeText={setTarget}
                />

                <Text style={styles.label}>Frequency (days/week)</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Frequency (1-7)"
                    keyboardType="numeric"
                    value={frequency}
                    onChangeText={setFrequency}
                    maxLength={1}
                />

                <View style={styles.buttonContainer}>
                    <Button
                        title={updating ? "Updating..." : "Save Changes"}
                        onPress={handleUpdate}
                        disabled={updating}
                    />
                </View>

                <View style={{ marginTop: 15 }}>
                    <Button
                        title="Cancel"
                        color="gray"
                        onPress={() => router.back()}
                    />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20 },
    center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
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
    buttonContainer: { marginTop: 10 },
    errorText: { color: "red", textAlign: "center", marginBottom: 20, fontSize: 16 }
});
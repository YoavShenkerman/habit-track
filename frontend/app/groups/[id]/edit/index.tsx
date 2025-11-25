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
import {useRouter, useLocalSearchParams, Stack} from "expo-router";
import api from "@/app/services/api";

export default function EditGroup() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [groupName, setGroupName] = useState("");

    const [target, setTarget] = useState("");
    const [frequency, setFrequency] = useState("");

    const [unit, setUnit] = useState<"time" | "reps">("reps");

    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);

    useEffect(() => {
        const loadGroup = async () => {
            try {
                const res = await api.get(`/groups/${id}`);
                const data = res.data;

                setGroupName(data.name);
                setUnit(data.habit.unit);
                setTarget(data.habit.target.toString());
                setFrequency(data.habit.frequency_per_week.toString());
            } catch (err) {
                console.log(err);
                Alert.alert("Error", "Failed to load group details");
                router.back();
            } finally {
                setLoading(false);
            }
        };
        loadGroup();
    }, [id]);

    const handleUpdate = async () => {
        if (!groupName || !target || !frequency) {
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
            await api.put(`/groups/${id}`, {
                name: groupName,
                habit: {
                    target: numericTarget,
                    frequency_per_week: numericFrequency
                }
            });

            Alert.alert("Success", "Group updated successfully!");
            router.back();

        } catch (error: any) {
            let message = "Failed to update group";
            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            }
            Alert.alert("Error", message);
        } finally {
            setUpdating(false);
        }
    };

    if (loading) return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 20 }} />;

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <Stack.Screen options={{ title: "Edit Group" }} />

            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Edit Group</Text>

                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Group Details</Text>
                    <Text style={styles.label}>Group Name</Text>
                    <TextInput
                        style={styles.input}
                        value={groupName}
                        onChangeText={setGroupName}
                        placeholder="Group Name"
                    />
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Shared Habit Goal</Text>

                    <Text style={styles.label}>Daily Target ({unit === 'time' ? 'mins' : 'reps'})</Text>
                    <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={target}
                        onChangeText={setTarget}
                        placeholder="Target"
                    />

                    <Text style={styles.label}>Weekly Frequency (1-7)</Text>
                    <TextInput
                        style={styles.input}
                        keyboardType="numeric"
                        value={frequency}
                        onChangeText={setFrequency}
                        maxLength={1}
                        placeholder="Frequency"
                    />
                </View>

                <View style={styles.buttonContainer}>
                    <Button
                        title={updating ? "Updating..." : "Save Changes"}
                        onPress={handleUpdate}
                        disabled={updating}
                    />
                </View>

                <Button title="Cancel" color="gray" onPress={() => router.back()} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", textAlign: "center", color: "#333", marginBottom: 20 },

    section: { marginBottom: 20 },
    sectionHeader: { fontSize: 18, fontWeight: "bold", color: "#2e78b7", marginBottom: 15 },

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
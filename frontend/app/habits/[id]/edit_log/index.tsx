import React, { useState } from "react";
import {
    View, Text, TextInput, Button, Alert, StyleSheet,
    KeyboardAvoidingView, Platform, TouchableOpacity, ScrollView, Modal
} from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter, useLocalSearchParams } from "expo-router";
import api from "@/app/services/api";

export default function EditLog() {
    const router = useRouter();
    const { id, log_id, initialValue, initialDate } = useLocalSearchParams();

    const [value, setValue] = useState(initialValue as string || "");
    const [date, setDate] = useState(new Date(initialDate as string || Date.now()));

    const [showDatePicker, setShowDatePicker] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleUpdate = async () => {
        if (!value) {
            Alert.alert("Error", "Please enter a value");
            return;
        }
        const numericValue = parseInt(value);
        if (isNaN(numericValue) || numericValue <= 0) {
            Alert.alert("Error", "Value must be a positive number");
            return;
        }

        setSubmitting(true);
        try {
            await api.put(`/habit_logs/${log_id}`, {
                value: numericValue,
                date: date.toISOString()
            });
            Alert.alert("Success", "Log updated successfully");
            router.back();
        } catch (error: any) {
            Alert.alert("Error", "Failed to update log");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        Alert.alert(
            "Delete Log",
            "Are you sure?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await api.delete(`/habit_logs/${log_id}`);
                            Alert.alert("Deleted", "Log removed");
                            router.back();
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete log");
                        }
                    }
                }
            ]
        );
    };

    const onChangeDate = (event: any, selectedDate?: Date) => {
        const currentDate = selectedDate || date;
        setDate(currentDate);
        if (Platform.OS === 'android') setShowDatePicker(false);
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Edit Log</Text>

                <Text style={styles.label}>Amount</Text>
                <TextInput
                    style={styles.input}
                    keyboardType="numeric"
                    value={value}
                    onChangeText={setValue}
                />

                <Text style={styles.label}>Date</Text>
                <TouchableOpacity
                    style={styles.dateContainer}
                    onPress={() => setShowDatePicker(true)}
                >
                    <Text style={styles.dateText}>{date.toLocaleDateString()}</Text>
                    <Text style={{color: '#2e78b7', fontWeight: 'bold'}}>Change</Text>
                </TouchableOpacity>

                {Platform.OS === 'android' && showDatePicker && (
                    <DateTimePicker value={date} mode="date" display="default" onChange={onChangeDate} />
                )}
                {Platform.OS === 'ios' && (
                    <Modal transparent={true} animationType="slide" visible={showDatePicker} onRequestClose={() => setShowDatePicker(false)}>
                        <View style={styles.iosModalContainer}>
                            <View style={styles.iosModalContent}>
                                <View style={styles.iosModalHeader}>
                                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                                        <Text style={styles.iosModalDone}>Done</Text>
                                    </TouchableOpacity>
                                </View>
                                <DateTimePicker value={date} mode="date" display="spinner" onChange={onChangeDate} style={{ height: 200 }} />
                            </View>
                        </View>
                    </Modal>
                )}

                <View style={styles.buttonContainer}>
                    <Button title={submitting ? "Updating..." : "Update Log"} onPress={handleUpdate} disabled={submitting} />
                </View>

                <View style={styles.buttonContainer}>
                    <Button title="Delete Log" color="red" onPress={handleDelete} />
                </View>

                <Button title="Cancel" color="gray" onPress={() => router.back()} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20, justifyContent: 'center' },
    title: { fontSize: 28, fontWeight: "bold", textAlign: "center", marginBottom: 20, color: "#333" },
    label: { fontWeight: "600", marginBottom: 8, color: "#333", fontSize: 16 },
    input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 12, padding: 15, marginBottom: 25, fontSize: 18, backgroundColor: "#f9f9f9" },
    dateContainer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderColor: "#ccc", borderRadius: 12, padding: 15, marginBottom: 30, backgroundColor: "#f9f9f9" },
    dateText: { fontSize: 16, color: "#333" },
    buttonContainer: { marginBottom: 15 },

    iosModalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
    iosModalContent: { backgroundColor: 'white', paddingBottom: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
    iosModalHeader: { padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee', alignItems: 'flex-end', backgroundColor: '#f8f8f8', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
    iosModalDone: { color: '#007AFF', fontWeight: 'bold', fontSize: 16 }
});
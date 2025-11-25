import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    Button,
    Alert,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Modal
} from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import {useRouter, useLocalSearchParams, Stack} from "expo-router";
import api from "@/app/services/api";

export default function GroupAddLog() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [groupHabit, setGroupHabit] = useState<any>(null);
    const [loadingHabit, setLoadingHabit] = useState(true);

    const [value, setValue] = useState("");
    const [date, setDate] = useState(new Date());

    const [showDatePicker, setShowDatePicker] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const minDate = new Date();
    minDate.setDate(minDate.getDate() - 13);

    useEffect(() => {
        const fetchGroupDetails = async () => {
            try {
                const res = await api.get(`/groups/${id}`);
                setGroupHabit(res.data.habit);
            } catch (error) {
                console.log("Error loading group details", error);
                Alert.alert("Error", "Could not load group details");
            } finally {
                setLoadingHabit(false);
            }
        };
        if (id) fetchGroupDetails();
    }, [id]);

    const handleSubmit = async () => {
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
            await api.post("/group_habit_logs/", {
                group_id: id,
                value: numericValue,
                date: date.toISOString()
            });

            Alert.alert("Great Job!", "Group log added successfully!");

            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace(`/groups/${id}`);
            }

        } catch (error: any) {
            let message = "Failed to add log";
            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            }
            Alert.alert("Error", message);
        } finally {
            setSubmitting(false);
        }
    };

    const onChangeDate = (event: any, selectedDate?: Date) => {
        const currentDate = selectedDate || date;
        setDate(currentDate);
        if (Platform.OS === 'android') {
            setShowDatePicker(false);
        }
    };

    if (loadingHabit) {
        return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 40 }} />;
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <Stack.Screen options={{ title: "Add Log" }} />

            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Add Progress Log</Text>

                {groupHabit && (
                    <Text style={styles.subTitle}>
                        Habit: <Text style={{fontWeight: 'bold'}}>{groupHabit.name}</Text>
                    </Text>
                )}

                <Text style={styles.label}>
                    Amount ({groupHabit?.unit === 'time' ? 'Minutes' : 'Reps'})
                </Text>
                <TextInput
                    style={styles.input}
                    placeholder={groupHabit?.unit === 'time' ? "e.g. 30 minutes" : "e.g. 10 pushups"}
                    keyboardType="numeric"
                    value={value}
                    onChangeText={setValue}
                    autoFocus={true}
                />

                <Text style={styles.label}>Date</Text>
                <TouchableOpacity
                    style={styles.dateContainer}
                    onPress={() => setShowDatePicker(true)}
                >
                    <Text style={styles.dateText}>
                        {date.toLocaleDateString()}
                    </Text>
                    <Text style={{color: '#2e78b7', fontWeight: 'bold'}}>Change Date</Text>
                </TouchableOpacity>

                {Platform.OS === 'android' && showDatePicker && (
                    <DateTimePicker
                        value={date}
                        mode="date"
                        display="default"
                        onChange={onChangeDate}
                        maximumDate={new Date()}
                        minimumDate={minDate}
                    />
                )}

                {Platform.OS === 'ios' && (
                    <Modal
                        transparent={true}
                        animationType="slide"
                        visible={showDatePicker}
                        onRequestClose={() => setShowDatePicker(false)}
                    >
                        <View style={styles.iosModalContainer}>
                            <View style={styles.iosModalContent}>
                                <View style={styles.iosModalHeader}>
                                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                                        <Text style={styles.iosModalDone}>Done</Text>
                                    </TouchableOpacity>
                                </View>
                                <DateTimePicker
                                    value={date}
                                    mode="date"
                                    display="spinner"
                                    onChange={onChangeDate}
                                    maximumDate={new Date()}
                                    minimumDate={minDate}
                                    style={{ height: 200 }}
                                />
                            </View>
                        </View>
                    </Modal>
                )}

                <View style={styles.buttonContainer}>
                    <TouchableOpacity
                        style={[styles.submitBtn, submitting && styles.disabledBtn]}
                        onPress={handleSubmit}
                        disabled={submitting}
                    >
                        <Text style={styles.submitBtnText}>
                            {submitting ? "Saving..." : "Add Log"}
                        </Text>
                    </TouchableOpacity>
                </View>

                <Button title="Cancel" color="gray" onPress={() => router.back()} />

            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20, justifyContent: 'center' },
    title: { fontSize: 28, fontWeight: "bold", textAlign: "center", marginBottom: 10, color: "#333" },
    subTitle: { fontSize: 18, textAlign: "center", marginBottom: 30, color: "#666" },

    label: { fontWeight: "600", marginBottom: 8, color: "#333", fontSize: 16 },
    input: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 12,
        padding: 15,
        marginBottom: 25,
        fontSize: 18,
        backgroundColor: "#f9f9f9"
    },

    dateContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 12,
        padding: 15,
        marginBottom: 30,
        backgroundColor: "#f9f9f9"
    },
    dateText: { fontSize: 16, color: "#333" },

    buttonContainer: { marginBottom: 15 },
    submitBtn: {
        backgroundColor: "#2e78b7",
        padding: 15,
        borderRadius: 12,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    disabledBtn: { backgroundColor: "#8ab6d6" },
    submitBtnText: { color: "white", fontSize: 18, fontWeight: "bold" },

    iosModalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    iosModalContent: {
        backgroundColor: 'white',
        paddingBottom: 20,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
    },
    iosModalHeader: {
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        alignItems: 'flex-end',
        backgroundColor: '#f8f8f8',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
    },
    iosModalDone: {
        color: '#007AFF',
        fontWeight: 'bold',
        fontSize: 16,
    }
});
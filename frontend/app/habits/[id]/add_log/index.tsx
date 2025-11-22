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
    Modal // הוספנו את זה
} from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter, useLocalSearchParams } from "expo-router";
import api from "@/app/services/api";

export default function AddLog() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [habit, setHabit] = useState<any>(null);
    const [loadingHabit, setLoadingHabit] = useState(true);

    const [value, setValue] = useState("");
    const [date, setDate] = useState(new Date());

    // ניהול התצוגה של התאריכון
    const [showDatePicker, setShowDatePicker] = useState(false);

    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const fetchHabitDetails = async () => {
            try {
                const res = await api.get(`/habits/${id}`);
                setHabit(res.data);
            } catch (error) {
                console.log("Error loading habit details", error);
                Alert.alert("Error", "Could not load habit details");
            } finally {
                setLoadingHabit(false);
            }
        };
        if (id) fetchHabitDetails();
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
            await api.post("/habit_logs/", {
                habit_id: id,
                value: numericValue,
                date: date.toISOString()
            });

            Alert.alert("Great Job!", "Log added successfully!");

            if (router.canGoBack()) {
                router.back();
            } else {
                router.replace(`/habits/${id}`);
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

    // פונקציה לשינוי תאריך
    const onChangeDate = (event: any, selectedDate?: Date) => {
        const currentDate = selectedDate || date;
        setDate(currentDate);

        // באנדרואיד הפיקר נסגר אוטומטית אחרי בחירה
        if (Platform.OS === 'android') {
            setShowDatePicker(false);
        }
    };

    // פונקציה לסגירת הפיקר באייפון (כפתור Done)
    const closeIosDatePicker = () => {
        setShowDatePicker(false);
    }

    if (loadingHabit) {
        return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 40 }} />;
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Add Log</Text>

                {habit && (
                    <Text style={styles.subTitle}>
                        For: <Text style={{fontWeight: 'bold'}}>{habit.name}</Text>
                    </Text>
                )}

                <Text style={styles.label}>
                    Amount ({habit?.unit === 'time' ? 'Minutes' : 'Reps'})
                </Text>
                <TextInput
                    style={styles.input}
                    placeholder={habit?.unit === 'time' ? "e.g. 30 minutes" : "e.g. 10 pushups"}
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

                {/* === לוגיקה לתצוגת התאריכון === */}

                {/* עבור אנדרואיד: קומפוננטה רגילה (נפתחת כמודל טבעי) */}
                {Platform.OS === 'android' && showDatePicker && (
                    <DateTimePicker
                        testID="dateTimePicker"
                        value={date}
                        mode="date"
                        display="default"
                        onChange={onChangeDate}
                        maximumDate={new Date()}
                    />
                )}

                {/* עבור אייפון: עוטפים במודל כדי שזה יצוף מעל המסך */}
                {Platform.OS === 'ios' && (
                    <Modal
                        transparent={true}
                        animationType="slide"
                        visible={showDatePicker}
                        onRequestClose={() => setShowDatePicker(false)}
                    >
                        <View style={styles.iosModalContainer}>
                            <View style={styles.iosModalContent}>
                                {/* כפתור סגירה */}
                                <View style={styles.iosModalHeader}>
                                    <TouchableOpacity onPress={closeIosDatePicker}>
                                        <Text style={styles.iosModalDone}>Done</Text>
                                    </TouchableOpacity>
                                </View>

                                {/* התאריכון עצמו */}
                                <DateTimePicker
                                    testID="dateTimePicker"
                                    value={date}
                                    mode="date"
                                    display="spinner" // נראה כמו גלגלת מסורתית של אייפון
                                    onChange={onChangeDate}
                                    maximumDate={new Date()}
                                    style={{ height: 200 }} // גובה קבוע לגלגלת
                                />
                            </View>
                        </View>
                    </Modal>
                )}
                {/* =============================== */}

                <View style={styles.buttonContainer}>
                    <TouchableOpacity
                        style={[styles.submitBtn, submitting && styles.disabledBtn]}
                        onPress={handleSubmit}
                        disabled={submitting}
                    >
                        <Text style={styles.submitBtnText}>
                            {submitting ? "Saving..." : "Log Progress"}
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
    title: { fontSize: 32, fontWeight: "bold", textAlign: "center", marginBottom: 10, color: "#333" },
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
        backgroundColor: "#4CAF50",
        padding: 15,
        borderRadius: 12,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    disabledBtn: { backgroundColor: "#A5D6A7" },
    submitBtnText: { color: "white", fontSize: 18, fontWeight: "bold" },

    // === סגנונות חדשים ל-iOS Modal ===
    iosModalContainer: {
        flex: 1,
        justifyContent: 'flex-end', // מצמיד למטה
        backgroundColor: 'rgba(0,0,0,0.4)', // רקע חצי שקוף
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
        alignItems: 'flex-end', // כפתור ה-Done בצד ימין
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
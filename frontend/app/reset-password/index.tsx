import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import {useRouter, useLocalSearchParams, Stack} from "expo-router";
import api from "@/app/services/api";

export default function ResetPasswordScreen() {
    const params = useLocalSearchParams();
    const token = params.token as string;
    const router = useRouter();

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [finished, setFinished] = useState(false);

    // Validate token on mount
    React.useEffect(() => {
        if (!token) {
            Alert.alert("Error", "Invalid or missing reset link.", [
                { text: "Go to Login", onPress: () => router.replace("/login") }
            ]);
        }
    }, [token])

    const handleResetPassword = async () => {
        if (!newPassword || !confirmPassword) {
            Alert.alert("Error", "Please fill in all fields");
            return;
        }

        if (newPassword !== confirmPassword) {
            Alert.alert("Error", "Passwords do not match");
            return;
        }

        setLoading(true);

        try {
            await api.post("/auth/reset-password-json", {
                token: token,
                new_password: newPassword
            });

            Alert.alert("Success", "Password has been reset successfully!");
            router.replace("/login");

        } catch (error: any) {
            let message = "Something went wrong";

            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            } else if (error.message) {
                message = error.message;
            }

            Alert.alert("Error", message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1}}
            behavior={Platform.OS === "ios" ? "padding": "height"}
        >
            <Stack.Screen options={{ title: "Reset Password" }} />

            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Reset Password</Text>
                <TextInput
                    style={styles.input}
                    placeholder="New Password"
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                />
                <TextInput
                    style={styles.input}
                    placeholder="Confirm Password"
                    secureTextEntry
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                />
                <Button
                    title={loading ? "Resetting..." : "Reset Password"}
                    onPress={handleResetPassword}
                    disabled={loading}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, justifyContent: "center", padding: 20, backgroundColor: '#fff' },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 30, textAlign: "center" },
    input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, marginBottom: 20 },
});
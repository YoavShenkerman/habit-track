import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import { API_URL } from "@/constants/url";
import { useRouter, useLocalSearchParams } from "expo-router";

export default function ResetPasswordScreen() {
    const params = useLocalSearchParams();
    const token = params.token as string;
    const router = useRouter();

    const [newPassword, setNewPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const handleResetPassword = async () => {
        if (!newPassword) {
            Alert.alert("Error", "Please enter a new password");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/auth/reset-password-json`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, new_password: newPassword }),
            });

            const data = await response.json();

            if (!response.ok) throw new Error(data.detail || "Password reset failed");

            Alert.alert("Success", "Password has been reset successfully!");
            router.replace("/login");
        } catch (error: any) {
            Alert.alert("Error", error.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView style={{ flex: 1}}
                              behavior={Platform.OS == "ios" ? "padding": "height"}
        >
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Reset Password</Text>
                <TextInput
                    style={styles.input}
                    placeholder="New Password"
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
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
    container: { flexGrow: 1, justifyContent: "center", padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 30, textAlign: "center" },
    input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, marginBottom: 20 },
});

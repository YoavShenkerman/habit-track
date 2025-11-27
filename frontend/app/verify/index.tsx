import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet } from "react-native";
import {Stack} from "expo-router";
import api from "@/app/services/api";


export default function verify() {
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);

    const handleResendVerification = async () => {
        if (!email) {
            Alert.alert("Error", "Please enter your email");
            return;
        }

        setLoading(true);
        try {
            await api.post("/auth/resend-verification", {
                email: email
            });

            Alert.alert("Success", "Verification email sent!");
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: "Get Verified" }} />

            <Text style={styles.title}>Get Verified</Text>
            <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <Button title={loading ? "Sending..." : "Send Verification Email"} onPress={handleResendVerification} disabled={loading} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: "center", padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 30, textAlign: "center" },
    input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, marginBottom: 20 },
});

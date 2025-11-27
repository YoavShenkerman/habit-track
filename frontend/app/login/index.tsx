import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet, TouchableOpacity, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import {Stack, useRouter} from "expo-router";
import * as SecureStore from "expo-secure-store";
import api from "@/app/services/api";

export default function LoginScreen() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = async () => {
        // Basic validation
        if (!email || !password) {
            Alert.alert("Error", "Please enter email and password");
            return;
        }

        setLoading(true);
        try {
            const response = await api.post("/auth/login", {
                email,
                password
            });

            // Save the access token securely
            const { access_token } = response.data;
            await SecureStore.setItemAsync("access_token", access_token);

            if (router.canGoBack()) {
                router.dismissAll();
            }
            router.replace("/home");

        } catch (error: any) {
            let message = "Login failed";

            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            } else if (error.message) {
                message = error.message;
            }

            Alert.alert("Login Error", message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <Stack.Screen options={{ title: "Login" }} />
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Login</Text>

                <TextInput
                    style={styles.input}
                    placeholder="Email"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                />

                <View style={styles.passwordWrapper}>
                    <TextInput
                        style={styles.passwordInput}
                        placeholder="Password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity style={styles.passwordToggle} onPress={() => setShowPassword(!showPassword)}>
                        <Text style={{ color: "#2e78b7", fontWeight: "bold" }}>
                            {showPassword ? "Hide" : "Show"}
                        </Text>
                    </TouchableOpacity>
                </View>

                <Button title={loading ? "Logging in..." : "Login"} onPress={handleLogin} disabled={loading} />

                <TouchableOpacity onPress={() => router.push("/forgot-password")}>
                    <Text style={styles.link}>Forgot Password?</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => router.push("/register")}>
                    <Text style={styles.link}>Don't have an account? Register</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => router.push("/verify")}>
                    <Text style={styles.link}>Need to verify account? Press here</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, justifyContent: "center", padding: 20, backgroundColor: '#fff' },
    title: { fontSize: 32, fontWeight: "bold", marginBottom: 40, textAlign: "center" },
    input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, marginBottom: 20 },
    link: { color: "#2e78b7", marginTop: 15, textAlign: "center" },
    passwordWrapper: { position: "relative", marginBottom: 20 },
    passwordInput: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, paddingRight: 60  },
    passwordToggle: { position: "absolute", right: 12, top: "50%", transform: [{ translateY: -10 }]  },
});
import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet, TouchableOpacity, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import {Stack, useRouter} from "expo-router";
import api from "@/app/services/api";

export default function RegisterScreen() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleRegister = async () => {
        if (!name || !email || !password) {
            Alert.alert("Error", "Please fill all fields");
            return;
        }

        setLoading(true);
        try {
            await api.post("/auth/register", {
                name,
                email,
                password
            });

            Alert.alert("Success", "Account created! Please verify your email.");

            router.replace("/login");

        } catch (error: any) {
            let message = "Registration failed";

            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            } else if (error.message) {
                message = error.message;
            }

            Alert.alert("Registration Error", message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1}}
            behavior={Platform.OS === "ios" ? "padding": "height"}
        >
            <Stack.Screen options={{ title: "Register" }} />

            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Register</Text>

                <TextInput
                    style={styles.input}
                    placeholder="Name"
                    value={name}
                    onChangeText={setName}
                />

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

                <Button title={loading ? "Registering..." : "Register"} onPress={handleRegister} disabled={loading} />

                <TouchableOpacity onPress={() => router.push("/login")}>
                    <Text style={styles.link}>Already have an account? Login</Text>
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
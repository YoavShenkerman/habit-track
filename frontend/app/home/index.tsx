import React from "react";
import * as SecureStore from "expo-secure-store";
import { View, Text, Button, StyleSheet, Alert } from "react-native";
import { useRouter } from "expo-router";
import {API_URL} from "@/constants/url";

export default function HomeScreen() {
    const router = useRouter();

    const handleLogout = async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");

            if(token){
                const response = await fetch(`${API_URL}/auth/logout`, {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${token}`,
                    },
                });

                if (!response.ok) {
                    const data = await response.json();
                    Alert.alert("Logout Error", data.detail || "Logout failed");
                    return;
                }

                await SecureStore.deleteItemAsync("access_token");
            }
            Alert.alert("Success", "Logged out successfully");
            router.replace("../login");
        } catch (error: any) {
            Alert.alert("Logout Error", error.message || "An error occurred during logout");
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Welcome Home!</Text>
            <View style={styles.buttonContainer}>
                <Button title="My Habits" onPress={() => router.push("../habits")} />
            </View>
            <View style={styles.buttonContainer}>
                <Button title="My Groups" onPress={() => router.push("../groups")} />
            </View>
            <View style={styles.buttonContainer}>
                <Button title="Logout" onPress={handleLogout} color="#ff4d4d" />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 40 },
    buttonContainer: { width: "80%", marginVertical: 10 },
});

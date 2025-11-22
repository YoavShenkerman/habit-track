import React from "react";
import * as SecureStore from "expo-secure-store";
import { View, Text, Button, StyleSheet, Alert } from "react-native";
import { useRouter } from "expo-router";
import api from "@/app/services/api";

export default function HomeScreen() {
    const router = useRouter();

    const handleLogout = async () => {
        try {
            await api.post("/auth/logout");
        } catch (error) {
            console.log("Server logout failed, forcing local logout", error);
        } finally {
            await SecureStore.deleteItemAsync("access_token");
            Alert.alert("Success", "Logged out successfully");

            if (router.canGoBack()) {
                router.dismissAll();
            }
            router.replace("/login");
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Welcome Home!</Text>

            <View style={styles.buttonContainer}>
                <Button title="My Habits" onPress={() => router.push("/habits")} />
            </View>

            <View style={styles.buttonContainer}>
                <Button title="My Groups" onPress={() => router.push("/groups")} />
            </View>

            <View style={styles.buttonContainer}>
                <Button title="Logout" onPress={handleLogout} color="#ff4d4d" />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: '#fff' },
    title: { fontSize: 28, fontWeight: "bold", marginBottom: 40 },
    buttonContainer: { width: "80%", marginVertical: 10 },
});